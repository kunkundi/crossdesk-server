#!/usr/bin/env python3
"""Host-side worker for CrossDesk admin updates. Requires Python 3.8+."""
import argparse
import hashlib
import http.client
import json
import os
from pathlib import Path
import platform
import re
import secrets
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import zipfile

REPO = "kunkundi/crossdesk-server"
IMAGE = "crossdesk/crossdesk-server"
TAG = re.compile(r"v(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})")
MAX_PACKAGE = 128 * 1024 * 1024
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")


class DockerImageError(ValueError):
    def __init__(self, reason, message):
        super().__init__(message)
        self.reason = reason


def canonical_platform(value):
    return {"linux/arm64/v8": "linux/arm64", "linux/aarch64": "linux/arm64",
            "linux/amd64/v1": "linux/amd64", "linux/x86_64": "linux/amd64"}.get(value, value)


def docker_hub_image(tag, requested_platform):
    namespace, repository = IMAGE.split("/")
    url = f"https://hub.docker.com/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}"
    req = Request(url, headers={"Accept": "application/json", "User-Agent": "CrossDesk-Updater"})
    try:
        with urlopen(req, timeout=30) as response:
            data = json.loads(response.read(1024 * 1024))
    except HTTPError as exc:
        reason = "image_unavailable" if exc.code == 404 else "hub_unavailable"
        raise DockerImageError(reason, f"Docker Hub returned HTTP {exc.code} for {tag}") from exc
    except (URLError, OSError, http.client.HTTPException, ValueError) as exc:
        raise DockerImageError("hub_unavailable", f"Cannot read the Docker Hub tag {tag}") from exc
    if not isinstance(data, dict) or data.get("name") != tag or not isinstance(data.get("images"), list):
        raise DockerImageError("hub_unavailable", f"Invalid Docker Hub response for {tag}")
    digests = set()
    for entry in data["images"]:
        if not isinstance(entry, dict):
            continue
        descriptor = "/".join(filter(None, (entry.get("os"), entry.get("architecture"), entry.get("variant"))))
        if canonical_platform(descriptor) == requested_platform and DIGEST.fullmatch(entry.get("digest") or ""):
            digests.add(entry["digest"])
    if len(digests) != 1:
        raise DockerImageError("image_unavailable", f"Expected one {requested_platform} image for {tag}")
    return {"platform": requested_platform, "digest": digests.pop()}


def version(tag):
    match = TAG.fullmatch(tag)
    if not match:
        raise ValueError("Expected a stable vX.Y.Z release")
    return tuple(map(int, match.groups()))


def save_json(path, value):
    # Keep the temporary file on the same volume for atomic publication.
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value), encoding="utf8")
    # The Windows server can briefly have the previous status file open.
    for attempt in range(10):
        try:
            tmp.replace(path)
            return
        except PermissionError:
            if os.name != "nt" or attempt == 9:
                raise
            time.sleep(0.05)


def run(args, cwd=None, capture=False):
    result = subprocess.run(args, cwd=cwd, check=True, timeout=600,
                            stdout=subprocess.PIPE if capture else None)
    return result.stdout


def copy(src, dst):
    if src.is_symlink() or dst.is_symlink():
        raise ValueError("Unexpected symbolic link: " + str(src))
    if os.name != "nt":
        run(["cp", "-a", "--", src, dst])  # Preserve database ownership.
    elif src.is_dir():
        shutil.copytree(src, dst)
    else:
        shutil.copy2(src, dst)


def restore(src, dst):
    if dst.is_symlink():
        raise ValueError("Unexpected symbolic link: " + str(dst))
    if src.is_file():
        with tempfile.TemporaryDirectory(dir=dst.parent) as directory:
            new = Path(directory) / dst.name
            copy(src, new)
            new.replace(dst)
        return
    if dst.exists():
        shutil.rmtree(dst)
    copy(src, dst)


def release_info(ref="latest"):
    req = Request(f"https://api.github.com/repos/{REPO}/releases/{ref}",
                  headers={"Accept": "application/vnd.github+json", "User-Agent": "CrossDesk-Updater"})
    with urlopen(req, timeout=30) as response:
        release = json.loads(response.read(1024 * 1024))
    if release["draft"] or release["prerelease"]:
        raise ValueError("Expected a published stable release")
    version(release["tag_name"])
    return release


def asset_info(release, name):
    asset = next((a for a in release["assets"] if a["name"] == name), None)
    if not asset:
        raise ValueError("Missing release asset: " + name)
    digest = asset.get("digest") or ""
    if not DIGEST.fullmatch(digest) or not 0 < asset["size"] <= MAX_PACKAGE:
        raise ValueError("Missing or invalid release asset digest/size")
    return asset


def download(release, name, dest):
    asset = asset_info(release, name)
    url = f"https://github.com/{REPO}/releases/download/{release['tag_name']}/{name}"
    hashed = hashlib.sha256()
    with urlopen(url, timeout=60) as response, dest.open("xb") as output:
        size = 0
        for chunk in iter(lambda: response.read(256 * 1024), b""):
            size += len(chunk)
            if size > asset["size"]:
                raise ValueError("Oversize download")
            hashed.update(chunk)
            output.write(chunk)
    if size != asset["size"] or "sha256:" + hashed.hexdigest() != asset["digest"]:
        raise ValueError("Release asset verification failed")


def release_image(release, requested_platform):
    tag = release["tag_name"]
    if version(tag) < (1, 1, 47):
        return docker_hub_image(tag, requested_platform)

    name = "docker-image.json"
    try:
        if asset_info(release, name)["size"] > 16384:
            raise ValueError("Oversize image digest file")
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / name
            download(release, name, path)
            metadata = json.loads(path.read_bytes())
        if not isinstance(metadata, dict) or metadata.get("image") != IMAGE + ":" + tag:
            raise ValueError("Unexpected release image")
        platforms = metadata.get("platforms")
        if not isinstance(platforms, dict):
            raise ValueError("Missing release image platforms")
    except (OSError, http.client.HTTPException, ValueError) as exc:
        raise DockerImageError("release_image_unavailable", f"Cannot verify {name} for {tag}: {exc}") from exc
    digest = platforms.get(requested_platform)
    if not isinstance(digest, str) or not DIGEST.fullmatch(digest):
        raise DockerImageError("image_unavailable", f"Missing {requested_platform} digest for {tag}")
    return {"platform": requested_platform, "digest": digest}


def unpack(package, stage, binary):
    # Extract only deployable files. Never unpack package paths into a live tree.
    web = stage / "admin"
    web.mkdir()
    web.chmod(0o755)
    seen = set()
    size = 0
    with zipfile.ZipFile(package) as archive:
        for info in archive.infolist():
            name = info.filename.replace("\\", "/")
            if name != binary and not re.fullmatch(r"admin/[a-zA-Z0-9_-]+\.(html|css|js|png|svg|ico|woff2)", name):
                continue
            size += info.file_size
            if size > MAX_PACKAGE or name.lower() in seen:
                raise ValueError("Invalid archive contents")
            seen.add(name.lower())
            path = stage / name
            with archive.open(info) as source, path.open("xb") as dest:
                shutil.copyfileobj(source, dest)
            path.chmod(0o755 if name == binary else 0o644)
    if not {binary, "admin/index.html", "admin/admin.css", "admin/admin.js"}.issubset(seen):
        raise ValueError("Incomplete server package")


class Deployment:
    def __init__(self, args):
        self.mode = args.mode
        self.directory = args.deployment.resolve()
        self.task = args.task
        self.port = args.port or (9099 if self.mode == "compose" else 9090)
        self.tls_name = args.tls_name
        self.tls = ssl.create_default_context(cafile=str(args.ca_file) if args.ca_file else None)
        if args.ca_file:
            # Older CrossDesk private CAs omitted keyUsage. Still require a valid
            # chain to the explicitly supplied CA and a matching certificate name.
            self.tls.verify_flags &= ~ssl.VERIFY_X509_STRICT
        if self.mode == "windows":
            self.binary = self.directory / "crossdesk_server.exe"
            self.web = self.directory / "admin"
            self.db = self.directory / "db"
        elif self.mode == "systemd":
            self.binary = Path("/usr/local/bin/crossdesk_server")
            self.web = Path("/usr/share/crossdesk/admin")
            self.db = Path("/var/lib/crossdesk/db")
        else:
            self.env = self.directory / ".env"

    def running(self):
        # Verify the local signaling listener even if its certificate names a public IP.
        with socket.create_connection(("127.0.0.1", self.port), timeout=3) as raw:
            with self.tls.wrap_socket(raw, server_hostname=self.tls_name) as conn:
                conn.sendall(b"GET /stats HTTP/1.0\r\nHost: localhost\r\nConnection: close\r\n\r\n")
                with http.client.HTTPResponse(conn) as response:
                    response.begin()
                    if response.status != 200:
                        raise ValueError("Local stats endpoint unavailable")
                    return json.loads(response.read(65536))["server_version"]

    def wait_for(self, expected):
        for _ in range(30):
            try:
                if self.running() == expected:
                    return
            except (OSError, http.client.HTTPException, ValueError, KeyError):
                pass
            time.sleep(1)
        raise RuntimeError("Local signaling service did not report " + expected)

    def compose(self, *args, capture=False):
        return run(["docker", "compose", "--env-file", ".env", *args], self.directory, capture)

    def compose_config(self):
        config = json.loads(self.compose("config", "--format", "json", capture=True))
        return config["services"]["crossdesk-server"]

    def compose_platform(self, service):
        selected = service.get("platform")
        if not selected:
            # Compose resolves this default from both the shell and the project's .env.
            env = self.compose("config", "--environment", capture=True)
            default = re.search(rb"^DOCKER_DEFAULT_PLATFORM=([^\r\n]+)", env, re.MULTILINE)
            selected = default.group(1).decode() if default else None
        if not selected:
            selected = run(["docker", "version", "--format", "{{.Server.Os}}/{{.Server.Arch}}"],
                           capture=True).decode().strip()
        return canonical_platform(selected)

    def prepare(self, release, current, stage, image):
        target = release["tag_name"]
        if self.mode == "compose":
            service = self.compose_config()
            current_ref = service["image"]
            tagged_ref, separator, digest = current_ref.partition("@")
            if tagged_ref != IMAGE + ":" + current or (separator and not DIGEST.fullmatch(digest)):
                raise ValueError("Pin CROSSDESK_IMAGE to the running official release")
            volume = next(v for v in service["volumes"] if v["target"] == "/var/lib/crossdesk")
            if volume["type"] != "bind":
                raise ValueError("Expected a host data directory")
            container = self.compose("ps", "-q", "crossdesk-server", capture=True).decode().strip()
            live_ref, mounts = json.loads(run(["docker", "inspect", "--format",
                "[{{json .Config.Image}},{{json .Mounts}}]", container], capture=True))
            live = next((v for v in mounts if v["Destination"] == volume["target"]), {})
            if (live_ref != current_ref or live.get("Type") != "bind" or
                    live["Source"] != volume["source"] or
                    any(v["Destination"].startswith("/var/lib/crossdesk/db") for v in mounts)):
                raise ValueError("Running image or database mount differs from the deployment configuration")
            self.db = Path(volume["source"]) / "db"
            target_ref = f"{IMAGE}:{target}@{image['digest']}"
            line = b"CROSSDESK_IMAGE=" + current_ref.encode()
            old = self.env.read_bytes()
            new, count = re.subn(rb"(?m)^" + re.escape(line) + rb"(?=\r?$)",
                                 b"CROSSDESK_IMAGE=" + target_ref.encode(), old)
            if count != 1:
                raise ValueError("Expected one pinned CROSSDESK_IMAGE entry in .env")
            (stage / ".env").write_bytes(new)
            (stage / "previous.env").write_bytes(old)
            base = self.directory / "compose.yaml"
            new_digest = asset_info(release, "compose.yaml")["digest"]
            local_digest = "sha256:" + hashlib.sha256(base.read_bytes()).hexdigest()
            if local_digest != new_digest:
                previous = release_info("tags/" + current)
                old_digest = asset_info(previous, "compose.yaml")["digest"]
                if old_digest != new_digest:
                    if local_digest != old_digest:
                        raise ValueError("Move local changes to an override and use the target release compose.yaml")
                    (stage / "previous-compose.sha256").write_text(local_digest, encoding="ascii")
                    download(release, "compose.yaml", stage / "compose.yaml")
            run(["docker", "pull", "--platform", image["platform"], target_ref])
            return
        arch = {"x86_64": "amd64", "aarch64": "arm64", "arm64": "arm64"}
        suffix = "windows-x64" if self.mode == "windows" else "linux-" + arch[platform.machine().lower()]
        download(release, "crossdesk_server-" + suffix + ".zip", stage / "package.zip")
        unpack(stage / "package.zip", stage, self.binary.name)

    def stop(self):
        if self.mode == "compose":
            self.compose("stop", "crossdesk-server")
        elif self.mode == "systemd":
            run(["systemctl", "stop", "crossdesk-server.service"])
        else:
            run(["schtasks.exe", "/End", "/TN", self.task])
        # Windows Task Scheduler may acknowledge the stop before the process exits.
        for _ in range(40):
            try:
                with socket.create_connection(("127.0.0.1", self.port), timeout=1):
                    pass
            except ConnectionRefusedError:
                return
            time.sleep(0.25)
        raise RuntimeError("Signaling listener still active after stop")

    def start(self):
        if self.mode == "compose":
            self.compose("up", "-d", "--no-deps", "--no-build", "--pull", "never", "crossdesk-server")
        elif self.mode == "systemd":
            run(["systemctl", "start", "crossdesk-server.service"])
        else:
            run(["schtasks.exe", "/Run", "/TN", self.task])

    def files(self):
        if self.mode == "compose":
            return {".env": self.env, "compose.yaml": self.directory / "compose.yaml", "db": self.db}
        return {self.binary.name: self.binary, "admin": self.web, "db": self.db}

    def apply(self, stage, target, image):
        if self.mode == "compose":
            if self.env.read_bytes() != (stage / "previous.env").read_bytes():
                raise ValueError("Deployment configuration changed during download")
            edited = stage / "pinned.env"
            copy(self.env, edited)
            edited.write_bytes((stage / ".env").read_bytes())
            restore(edited, self.env)
            if (stage / "compose.yaml").exists():
                base = self.directory / "compose.yaml"
                expected = (stage / "previous-compose.sha256").read_text(encoding="ascii")
                if "sha256:" + hashlib.sha256(base.read_bytes()).hexdigest() != expected:
                    raise ValueError("Base Compose configuration changed during download")
                restore(stage / "compose.yaml", base)
            service = self.compose_config()
            if (service["image"] != f"{IMAGE}:{target}@{image['digest']}" or
                    self.compose_platform(service) != image["platform"]):
                raise ValueError("Compose overrides the verified image or platform")
            if not any(
                    v["target"] == "/var/lib/crossdesk" and v.get("type") == "bind"
                    and Path(v["source"]) / "db" == self.db for v in service["volumes"]):
                raise ValueError("Compose overrides the selected data directory")
        else:
            restore(stage / self.binary.name, self.binary)
            restore(stage / "admin", self.web)


class Worker:
    def __init__(self, deployment, state):
        self.deploy = deployment
        self.root = state
        self.control = state / "control"
        self.inbox = self.control / "requests"
        self.journal = state / "transaction.json"
        self.status = {}
        self.inbox.mkdir(parents=True, exist_ok=True)

    def publish(self, phase, current="", target="", image=None, reason=None):
        self.status = dict(phase=phase, current=current, target=target, ticket=secrets.token_hex(16))
        if image:
            self.status["image"] = image
        if reason:
            self.status["reason"] = reason
        save_json(self.control / "status.json", self.status)

    def recover(self, tx):
        if tx["instance"] != self.instance():
            raise ValueError("The outstanding transaction belongs to another deployment")
        old, target = tx["current"], tx["target"]
        self.publish("recovering", old, target)
        backup = self.root / tx["backup"]
        if tx["step"] == "verifying":
            try:
                healthy = self.deploy.running() == target
            except (OSError, http.client.HTTPException, ValueError, KeyError):
                healthy = False
            if healthy:
                self.publish("success", target, target)
                self.journal.unlink()
                return
        if tx["step"] in ("replacing", "verifying"):
            tx["preserve_db"] = tx["step"] == "verifying"
            tx["step"] = "rolling_back"
            save_json(self.journal, tx)
        if tx["step"] == "rolling_back":
            if self.deploy.mode == "compose":
                self.deploy.db = Path(tx["db"])
                # A rejected Compose change must not prevent stopping the project.
                restore(backup / "compose.yaml", self.deploy.directory / "compose.yaml")
                restore(backup / ".env", self.deploy.env)
            self.deploy.stop()
            # Keep any writes accepted while the new version was starting.
            if tx["preserve_db"] and not (backup / "post-update-db").exists():
                staged = backup / "post-update-db.partial"
                if staged.exists():
                    shutil.rmtree(staged)
                copy(self.deploy.db, staged)
                staged.rename(backup / "post-update-db")
            for name, path in self.deploy.files().items():
                if self.deploy.mode != "compose" or name == "db":
                    restore(backup / name, path)
            tx["step"] = "restored"
            save_json(self.journal, tx)
        self.deploy.start()
        self.deploy.wait_for(old)
        self.publish("rolled_back", old, target)
        self.journal.unlink()

    def instance(self):
        location = str(self.deploy.directory) if self.deploy.mode != "systemd" else "crossdesk-server.service"
        return [self.deploy.mode, location, self.deploy.port,
                self.deploy.task if self.deploy.mode == "windows" else ""]

    def install(self, current, target, release, image):
        with tempfile.TemporaryDirectory(dir=self.root) as folder:
            stage = Path(folder)
            self.deploy.prepare(release, current, stage, image)
            if self.deploy.running() != current:
                raise ValueError("Running version changed during download")
            for managed in self.deploy.files().values():
                if managed.resolve() in (self.root, *self.root.parents):
                    raise ValueError("Keep updater state outside the files being backed up")
            backup = self.root / ("backup-" + current + "-" + secrets.token_hex(6))
            backup.mkdir(mode=0o700)
            tx = dict(step="stopping", instance=self.instance(), current=current, target=target, backup=backup.name,
                      db=str(self.deploy.db))
            save_json(self.journal, tx)
            self.publish("installing", current, target)
            self.deploy.stop()
            for name, path in self.deploy.files().items():
                copy(path, backup / name)
            tx["step"] = "replacing"
            save_json(self.journal, tx)
            self.deploy.apply(stage, target, image)
            tx["step"] = "verifying"
            save_json(self.journal, tx)
            self.deploy.start()
            self.deploy.wait_for(target)
            self.publish("success", target, target)
            self.journal.unlink()

    def execute(self, action):
        current, target = self.status["current"], self.status["target"]
        confirmed_image = self.status.get("image")
        try:
            self.publish("checking" if action == "check" else "downloading", current, target)
            running = self.deploy.running()
            if not TAG.fullmatch(running):
                self.publish("unversioned", running)
                return
            release = release_info()
            tag = release["tag_name"]
            newer = version(tag) > version(running)
            if action == "install" and (not newer or running != current or tag != target):
                raise ValueError("Release or running version changed; check again")
            image = None
            if self.deploy.mode == "compose":
                current, target = running, tag
                selected = self.deploy.compose_platform(self.deploy.compose_config())
                image = release_image(release, selected)
                if action == "install" and image != confirmed_image:
                    raise DockerImageError("image_changed", "Release image digest or deployment platform changed")
            if action == "check":
                self.publish("available" if newer else "current", running, tag, image=image)
            else:
                self.install(current, target, release, image)
        except Exception as exc:
            print("Update failed:", exc, file=sys.stderr, flush=True)
            if self.journal.exists():
                self.resume()
            else:
                reason = exc.reason if isinstance(exc, DockerImageError) else None
                self.publish("failed", current, target, reason=reason)

    def resume(self):
        try:
            self.recover(json.loads(self.journal.read_text(encoding="utf8")))
        except Exception as exc:
            print("Recovery needs operator attention:", exc, file=sys.stderr, flush=True)
            self.publish("recovery_failed", self.status.get("current", ""), self.status.get("target", ""))

    def serve(self):
        status_file = self.control / "status.json"
        saved = json.loads(status_file.read_text(encoding="utf8")) if status_file.exists() else {}
        phase = saved.get("phase", "idle")
        if self.deploy.mode == "compose" and phase == "available" and not saved.get("image"):
            phase = "idle"  # Discard offers made before Docker Hub verification was enabled.
        if phase not in ("idle", "failed", "rolled_back", "success", "current", "available", "unversioned"):
            phase = "failed"
        if phase == saved.get("phase") and re.fullmatch("[0-9a-f]{32}", saved.get("ticket", "")):
            self.status = saved  # An acknowledged request may still be in the inbox.
        else:
            self.publish(phase, saved.get("current", ""), saved.get("target", ""))
        if self.journal.exists():
            self.resume()
        while True:
            ticket = self.status["ticket"]
            actions = ("install", "check") if self.status["phase"] == "available" else ("check",)
            for action in actions:
                marker = self.inbox / (ticket + "." + action)
                if marker.is_symlink() or not marker.is_dir():
                    continue
                if not self.journal.exists():
                    self.execute(action)
                # Retain the marker until the old ticket has been superseded.
                # Duplicate POSTs then see either the pending request or its result.
                try:
                    marker.rmdir()
                except OSError as exc:
                    print("Cannot remove consumed update marker:", exc, file=sys.stderr, flush=True)
                break
            time.sleep(0.5)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["compose", "systemd", "windows"])
    parser.add_argument("--deployment", type=Path, default=Path.cwd(), help="Compose or Windows install directory")
    parser.add_argument("--state-dir", required=True, type=Path, help="Private persistent updater directory")
    parser.add_argument("--tls-name", required=True, help="DNS name or IP on the signaling certificate")
    parser.add_argument("--ca-file", type=Path, help="Local root CA for self-signed deployments")
    parser.add_argument("--port", type=int, help="Local signaling port (Compose 9099, native 9090)")
    parser.add_argument("--task", default="CrossDesk Server", help="Windows scheduled task running the server exe")
    args = parser.parse_args()
    if (args.mode == "windows") != (os.name == "nt"):
        parser.error("Choose a deployment mode for this operating system")
    root = args.state_dir.resolve()
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (root / "worker.lock").open("a+b") as lock:
        if os.name == "nt":
            import msvcrt
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        worker = Worker(Deployment(args), root)
        def heartbeat():
            while True:
                (worker.control / "heartbeat").touch()
                time.sleep(5)
        threading.Thread(target=heartbeat, daemon=True).start()
        worker.serve()


if __name__ == "__main__":
    main()
