#!/usr/bin/env python3
"""Host-side worker for CrossDesk admin updates. Requires Python 3.8+."""
import argparse
import base64
import hashlib
import http.client
import json
import os
from pathlib import Path
import platform
import re
import secrets
import shutil
import signal
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import time
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import Request, urlopen
import zipfile

REPO = "kunkundi/crossdesk-server"
IMAGE = "crossdesk/crossdesk-server"
TAG = re.compile(r"v(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})")
MAX_PACKAGE = 128 * 1024 * 1024
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")
VERSION_CHECK_TIMEOUT_SECONDS = 5 * 60
STATS_SOCKET_TIMEOUT_SECONDS = 3


class DockerImageError(ValueError):
    def __init__(self, reason, message):
        super().__init__(message)
        self.reason = reason


def canonical_platform(value):
    return {"linux/arm64/v8": "linux/arm64", "linux/aarch64": "linux/arm64",
            "linux/amd64/v1": "linux/amd64", "linux/x86_64": "linux/amd64"}.get(value, value)


def registry_json(url, accept="application/json", token=None):
    req = Request(url, headers={"Accept": accept, "User-Agent": "CrossDesk-Updater"})
    if token:
        req.add_unredirected_header("Authorization", "Bearer " + token)
    with urlopen(req, timeout=15) as response:
        raw = response.read(1024 * 1024 + 1)
        if len(raw) > 1024 * 1024:
            raise ValueError("Oversize registry response")
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError("Invalid registry response")
        return data, response.headers


def registry_release(registry, platform):
    token = None
    if registry == "https://registry-1.docker.io":
        auth, _ = registry_json("https://auth.docker.io/token?service=registry.docker.io"
                                f"&scope=repository:{IMAGE}:pull")
        token = auth["token"]
    repo = f"{registry}/v2/{IMAGE}"
    page = repo + "/tags/list?n=1000"
    tag = None
    visited = set()
    while page not in visited:
        visited.add(page)
        data, headers = registry_json(page, token=token)
        tags = data.get("tags")
        if data.get("name") != IMAGE or not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
            raise ValueError("Invalid registry tag list")
        for candidate in tags:
            if TAG.fullmatch(candidate) and (tag is None or version(candidate) > version(tag)):
                tag = candidate
        if not headers.get("Link") and len(tags) < 1000:
            break
        if not tags:
            raise ValueError("Empty registry continuation page")
        page = repo + "/tags/list?n=1000&last=" + quote(tags[-1], safe="")
    else:
        raise ValueError("Registry tag pagination did not advance")
    if tag is None:
        raise DockerImageError("image_unavailable", f"No stable version in {IMAGE}")
    accept = "application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json"
    index, _ = registry_json(f"{repo}/manifests/{tag}", accept, token)
    if index.get("schemaVersion") != 2 or not isinstance(index.get("manifests"), list):
        raise ValueError(f"Invalid image index for {tag}")
    digests = set()
    for entry in index["manifests"]:
        if not isinstance(entry, dict):
            raise ValueError(f"Invalid manifest descriptor for {tag}")
        descriptor = entry.get("platform")
        if not isinstance(descriptor, dict):
            continue
        name = "/".join(str(descriptor.get(k)) for k in ("os", "architecture", "variant") if descriptor.get(k))
        if canonical_platform(name) == platform:
            digest = entry.get("digest")
            if not isinstance(digest, str) or not DIGEST.fullmatch(digest):
                raise ValueError(f"Invalid {platform} digest for {tag}")
            digests.add(digest)
    if len(digests) != 1:
        raise DockerImageError("image_unavailable", f"Expected one {platform} image for {tag}")
    return {"tag_name": tag}, {"platform": platform, "digest": digests.pop()}


def compose_release(platform):
    mirrors = json.loads(run(["docker", "info", "--format", "{{json .RegistryConfig.Mirrors}}"], capture=True)) or []
    registries = [url.rstrip("/") for url in mirrors if url.startswith("https://")]
    last_error = None
    for registry in dict.fromkeys([*registries, "https://registry-1.docker.io"]):
        try:
            return registry_release(registry, platform)
        except (OSError, http.client.HTTPException, KeyError, ValueError) as exc:
            if isinstance(exc, DockerImageError) or not isinstance(last_error, DockerImageError):
                last_error = exc
            print(f"Cannot query registry {registry}: {exc}", file=sys.stderr, flush=True)
    if isinstance(last_error, DockerImageError):
        raise last_error
    raise DockerImageError("hub_unavailable", "Cannot read stable images from the Docker registry") from last_error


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


def release_info():
    req = Request(f"https://api.github.com/repos/{REPO}/releases/latest",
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


def download_asset(request, asset, output):
    hashed = hashlib.sha256()
    with urlopen(request, timeout=60) as response:
        size = 0
        for chunk in iter(lambda: response.read(256 * 1024), b""):
            size += len(chunk)
            if size > asset["size"]:
                raise ValueError("Oversize download")
            hashed.update(chunk)
            output.write(chunk)
    if size != asset["size"] or "sha256:" + hashed.hexdigest() != asset["digest"]:
        raise ValueError("Release asset verification failed")


def download(release, name, dest):
    asset = asset_info(release, name)
    with dest.open("xb") as output:
        asset_id = asset.get("id")
        if type(asset_id) is int and asset_id > 0:
            url = f"https://api.github.com/repos/{REPO}/releases/assets/{asset_id}"
            req = Request(url, headers={"Accept": "application/octet-stream", "User-Agent": "CrossDesk-Updater"})
            try:
                download_asset(req, asset, output)
                return
            except (URLError, TimeoutError, ConnectionError, ssl.SSLError, http.client.HTTPException):
                # Retry the public download URL from byte zero after a transport failure.
                output.seek(0)
                output.truncate()
        url = f"https://github.com/{REPO}/releases/download/{release['tag_name']}/{name}"
        download_asset(url, asset, output)


def image_compose_file(ref):
    labels = json.loads(run(["docker", "image", "inspect", "--format", "{{json .Config.Labels}}", ref], capture=True))
    value = (labels or {}).get("cn.crossdesk.server.compose-base64")
    return base64.b64decode(value, validate=True) if value is not None else None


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
        self.cert_dir = args.cert_dir
        self.ca_file = args.ca_file
        self.tls = ssl.create_default_context(cafile=str(args.ca_file) if args.ca_file else None)
        if args.ca_file:
            # Older CrossDesk private CAs omitted keyUsage. Still require a valid
            # chain to the explicitly supplied CA and a matching certificate name.
            self.tls.verify_flags &= ~ssl.VERIFY_X509_STRICT
        self.child = None
        if self.mode in ("windows", "portable"):
            self.binary = self.directory / "crossdesk_server.exe"
            self.web = self.directory / "admin"
            self.db = self.directory / "db"
        elif self.mode == "systemd":
            self.binary = Path("/usr/local/bin/crossdesk_server")
            self.web = Path("/usr/share/crossdesk/admin")
            self.db = Path("/var/lib/crossdesk/db")
        else:
            self.env = self.directory / ".env"

    def running(self, timeout=STATS_SOCKET_TIMEOUT_SECONDS):
        # Verify the local signaling listener even if its certificate names a public IP.
        context = self.tls
        if self.cert_dir:
            # Trust the OS or the deployment CA and match the exact installed leaf.
            # Reload on every check so certificate renewal needs no worker restart.
            context = ssl.create_default_context(cafile=str(self.ca_file) if self.ca_file else None)
            ca = self.cert_dir / "api.crossdesk.cn_root.crt"
            if ca.is_file():
                context.load_verify_locations(cafile=str(ca))
                context.verify_flags &= ~getattr(ssl, "VERIFY_X509_STRICT", 0)
            pem = (self.cert_dir / "api.crossdesk.cn_bundle.crt").read_text(encoding="ascii")
            leaf, end, _ = pem.partition("-----END CERTIFICATE-----")
            expected = ssl.PEM_cert_to_DER_cert(leaf + end)
            context.check_hostname = False
        with socket.create_connection(("127.0.0.1", self.port), timeout=timeout) as raw:
            with context.wrap_socket(raw, server_hostname=self.tls_name) as conn:
                if self.cert_dir and not secrets.compare_digest(conn.getpeercert(binary_form=True), expected):
                    raise ValueError("Loopback listener certificate differs from the deployment certificate")
                conn.sendall(b"GET /stats HTTP/1.0\r\nHost: localhost\r\nConnection: close\r\n\r\n")
                with http.client.HTTPResponse(conn) as response:
                    response.begin()
                    if response.status != 200:
                        raise ValueError("Local stats endpoint unavailable")
                    return json.loads(response.read(65536))["server_version"]

    def wait_for(self, expected):
        deadline = time.monotonic() + VERSION_CHECK_TIMEOUT_SECONDS
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise RuntimeError(f"Local signaling service did not report {expected} within "
                                   f"{VERSION_CHECK_TIMEOUT_SECONDS} seconds")
            try:
                if self.running(timeout=min(STATS_SOCKET_TIMEOUT_SECONDS, remaining)) == expected:
                    return
            except (OSError, http.client.HTTPException, ValueError, KeyError):
                pass
            time.sleep(min(1, max(0, deadline - time.monotonic())))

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

    def stage_compose_file(self, stage, current, live_image, target_ref):
        target_base = image_compose_file(target_ref)
        if target_base is None:
            return  # Older images rely on the deployment's base file and overrides.
        base = (self.directory / "compose.yaml").read_bytes()
        if base == target_base:
            return
        previous_base = image_compose_file(live_image)
        # Released updaters starting at v1.1.46 used two known base files before images carried the label.
        if previous_base is not None:
            previous_digest = hashlib.sha256(previous_base).hexdigest()
        elif current in ("v1.1.46", "v1.1.47"):
            previous_digest = "5715b83bb996f8b85e9c178df3dbce9237cda8e59b97b63d67560ff6d1f317be"
        elif (1, 1, 48) <= version(current) <= (1, 1, 51):
            previous_digest = "7f43f607fa2b0dab7e37494edd54ad202fc6d574aaa74de4d42e5cc8e4c0ec85"
        else:
            previous_digest = None
        if previous_digest == hashlib.sha256(target_base).hexdigest():
            return
        if previous_digest != hashlib.sha256(base).hexdigest():
            raise ValueError("Move local changes to an override and use the target image's compose.yaml")
        (stage / "previous-compose.sha256").write_text("sha256:" + previous_digest, encoding="ascii")
        (stage / "compose.yaml").write_bytes(target_base)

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
            live_ref, mounts, live_image = json.loads(run(["docker", "inspect", "--format",
                "[{{json .Config.Image}},{{json .Mounts}},{{json .Image}}]", container], capture=True))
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
            run(["docker", "pull", "--platform", image["platform"], target_ref])
            self.stage_compose_file(stage, current, live_image, target_ref)
            return
        arch = {"x86_64": "amd64", "aarch64": "arm64", "arm64": "arm64"}
        suffix = "windows-x64" if os.name == "nt" else "linux-" + arch[platform.machine().lower()]
        download(release, "crossdesk_server-" + suffix + ".zip", stage / "package.zip")
        unpack(stage / "package.zip", stage, self.binary.name)

    def stop(self):
        if self.mode == "compose":
            self.compose("stop", "crossdesk-server")
        elif self.mode == "systemd":
            run(["systemctl", "stop", "crossdesk-server.service"])
        elif self.mode == "portable":
            self.stop_child()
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
        elif self.mode == "portable":
            if self.child is None or self.child.poll() is not None:
                with socket.socket() as probe:
                    probe.settimeout(1)
                    if probe.connect_ex(("127.0.0.1", self.port)) == 0:
                        raise RuntimeError("Stop the existing signaling process before starting this launcher")
                self.child = subprocess.Popen([str(self.binary), str(self.port)], cwd=self.directory,
                                              creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
        else:
            run(["schtasks.exe", "/Run", "/TN", self.task])

    def stop_child(self):
        if self.child is not None and self.child.poll() is None:
            try:
                self.child.send_signal(signal.CTRL_BREAK_EVENT)
                self.child.wait(timeout=20)
            except (OSError, subprocess.TimeoutExpired):
                self.child.terminate()
                self.child.wait(timeout=10)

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
            image = None
            if self.deploy.mode == "compose":
                selected = self.deploy.compose_platform(self.deploy.compose_config())
                release, image = compose_release(selected)
            else:
                release = release_info()
            tag = release["tag_name"]
            newer = version(tag) > version(running)
            if action == "install" and (not newer or running != current or tag != target):
                raise ValueError("Release or running version changed; check again")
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
        elif self.deploy.mode == "portable":
            self.deploy.start()
        while True:
            if self.deploy.mode == "portable" and self.deploy.child is not None:
                result = self.deploy.child.poll()
                if result is not None:
                    return result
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
    parser.add_argument("mode", choices=["compose", "systemd", "windows", "portable"])
    parser.add_argument("--deployment", type=Path, default=Path.cwd(), help="Compose or Windows install directory")
    parser.add_argument("--state-dir", required=True, type=Path, help="Private persistent updater directory")
    identity = parser.add_mutually_exclusive_group(required=True)
    identity.add_argument("--tls-name", help="DNS name or IP on the signaling certificate")
    identity.add_argument("--cert-dir", type=Path, help="Verify the loopback listener against this deployment's certificate")
    parser.add_argument("--ca-file", type=Path, help="Local root CA for self-signed deployments")
    parser.add_argument("--port", type=int, help="Local signaling port (Compose 9099, native 9090)")
    parser.add_argument("--task", default="CrossDesk Server", help="Windows scheduled task running the server exe")
    argv = sys.argv[1:]
    if os.name == "nt" and getattr(sys, "frozen", False):
        launcher = argparse.ArgumentParser(description="Start CrossDesk Server with dashboard updates enabled.")
        launcher.add_argument("port", type=int, nargs="?", default=9090, help="signaling port (default: 9090)")
        port = launcher.parse_args(argv).port
        directory = Path(sys.executable).resolve().parent
        argv = ["portable", "--deployment", str(directory), "--state-dir", str(directory / "updater-state"),
                "--cert-dir", str(directory / "certs"), "--port", str(port)]
    args = parser.parse_args(argv)
    if not 1 <= (args.port if args.port is not None else 9090) <= 65535:
        parser.error("Port must be between 1 and 65535")
    if (args.mode in ("windows", "portable")) != (os.name == "nt"):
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
        if args.mode == "portable":
            # Windows also closes the job if the launcher crashes or its scheduled task is ended.
            import win32api
            import win32job
            # pywin32 declares the name as a non-nullable string, so None raises TypeError; "" requests an unnamed job.
            job = win32job.CreateJobObject(None, "")
            info_class = win32job.JobObjectExtendedLimitInformation
            limits = win32job.QueryInformationJobObject(job, info_class)
            limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            win32job.SetInformationJobObject(job, info_class, limits)
            win32job.AssignProcessToJobObject(job, win32api.GetCurrentProcess())
            job.Detach()  # The OS must close this handle at process exit, after Python returns its exit code.
            os.environ["CROSSDESK_UPDATE_DIR"] = str(worker.control)
        def heartbeat():
            while True:
                (worker.control / "heartbeat").touch()
                time.sleep(5)
        threading.Thread(target=heartbeat, daemon=True).start()
        try:
            return worker.serve()
        except KeyboardInterrupt:
            if args.mode != "portable":
                raise
        finally:
            if args.mode == "portable":
                worker.deploy.stop_child()


if __name__ == "__main__":
    sys.exit(main())
