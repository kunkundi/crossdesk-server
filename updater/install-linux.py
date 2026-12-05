#!/usr/bin/env python3
"""Deploy a CrossDesk release and its host updater on a systemd host."""
import argparse
import grp
import http.client
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace

BUNDLE = Path(__file__).resolve().parent
STATE = Path("/var/lib/crossdesk-updater")
UNITS = Path("/etc/systemd/system")
WORKER = Path("/usr/local/libexec/crossdesk-update.py")


def run(*args):
    subprocess.run(args, check=True)


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def install(path, data, mode):
    if path.is_file() and path.read_bytes() == data and path.stat().st_mode & 0o777 == mode:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            os.fchmod(f.fileno(), mode)
            os.replace(tmp, path)
        finally:
            if tmp.exists():
                tmp.unlink()
    return True


def unit_arg(value):
    value = str(value)
    if any(ord(c) < 32 for c in value):
        raise ValueError("Invalid character in systemd argument")
    return '"' + value.replace('\\', '\\\\').replace('"', '\\"').replace('%', '%%').replace('$', '$$') + '"'


def compose_settings(directory):
    config = json.loads(output("docker", "compose", "--env-file", ".env", "config", "--format", "json"))
    service = config["services"]["crossdesk-server"]
    if not re.fullmatch(r"crossdesk/crossdesk-server:v\d+\.\d+\.\d+(?:@sha256:[0-9a-f]{64})?", service["image"]):
        raise ValueError("Pin CROSSDESK_IMAGE in .env to the installed official release")
    # The worker edits this exact line to pin the platform digest on upgrade.
    if (directory / ".env").read_text().splitlines().count("CROSSDESK_IMAGE=" + service["image"]) != 1:
        raise ValueError("Expected one matching CROSSDESK_IMAGE line in .env")
    mounts = {m["target"]: m for m in service["volumes"]}
    control = "/run/crossdesk-update"
    for suffix, readonly in [("", True), ("/requests", False)]:
        m = mounts.get(control + suffix, {})
        if (service["environment"].get("CROSSDESK_UPDATE_DIR") != control or m.get("type") != "bind"
                or m.get("source") != str(STATE / "control") + suffix or bool(m.get("read_only")) != readonly):
            raise ValueError("Use the release compose.yaml or add compose.update.yaml to the existing COMPOSE_FILE")
    data = mounts["/var/lib/crossdesk"]
    if data["type"] != "bind":
        raise ValueError("Expected a persistent host data directory")
    container = output("docker", "compose", "--env-file", ".env", "ps", "--all", "--quiet", "crossdesk-server")
    if container:
        live = json.loads(output("docker", "inspect", "--format", "[{{json .Config.Image}},{{json .Mounts}}]", container))
        live_data = next((m for m in live[1] if m["Destination"] == "/var/lib/crossdesk"), {})
        if live[0] != service["image"] or live_data.get("Source") != data["source"]:
            raise ValueError("The existing container image or data mount differs from the Compose configuration")
    return int(service["environment"]["CROSSDESK_SERVER_PORT"]), Path(data["source"]) / "certs", bool(container)


def matching_worker(unit, mode, directory, port):
    pid = output("systemctl", "show", unit.name, "--property=MainPID", "--value")
    if not pid.isdigit() or pid == "0":
        return False
    argv = list(map(os.fsdecode, Path("/proc", pid, "cmdline").read_bytes().split(b"\0")))
    if len(argv) < 3 or argv[1:3] != [str(WORKER), mode]:
        return False
    options = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
    options.add_argument("--deployment", type=Path)
    options.add_argument("--state-dir", type=Path)
    options.add_argument("--port", type=int, default=9099 if mode == "compose" else 9090)
    selected, _ = options.parse_known_args(argv[3:])
    return (selected.state_dir == STATE and selected.port == port and
            (mode == "systemd" or selected.deployment == directory))


def native_service(port):
    name = "crossdesk-server.service"
    existing = output("systemctl", "show", name, "--property=LoadState", "--value") != "not-found"
    if not existing:
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise ValueError(f"Stop the unmanaged listener on port {port} before installing the signaling service")
        if not (BUNDLE / "crossdesk_server").is_file() or not (BUNDLE / "admin/index.html").is_file():
            raise ValueError("Extract the full native Linux release package before installation")
        binary = Path("/usr/local/bin/crossdesk_server")
        content = (BUNDLE / "crossdesk_server").read_bytes()
        web = Path("/usr/share/crossdesk/admin")
        if binary.exists() and binary.read_bytes() != content:
            raise ValueError("An existing unmanaged binary differs from this release; migrate it before installation")
        if web.exists() and any(not (web / p.name).is_file() or (web / p.name).read_bytes() != p.read_bytes()
                                for p in (BUNDLE / "admin").iterdir()):
            raise ValueError("Existing unmanaged dashboard differs from this release")
        if not web.exists():
            run("install", "-d", "-m", "0755", web.parent)
            with tempfile.TemporaryDirectory(dir=web.parent) as folder:
                staged = Path(folder) / "admin"
                shutil.copytree(BUNDLE / "admin", staged)
                for p in staged.iterdir():
                    p.chmod(0o644)
                staged.chmod(0o755)
                staged.rename(web)
        install(binary, content, 0o755)
        install(UNITS / name, f"""[Unit]
Description=CrossDesk signaling server
After=network.target

[Service]
User=crossdesk
Group=crossdesk
EnvironmentFile=/etc/crossdesk/server.env
ExecStart=/usr/local/bin/crossdesk_server {port}
Restart=on-failure
RestartSec=3
LimitNOFILE=32768
UMask=0027

[Install]
WantedBy=multi-user.target
""".encode(), 0o644)
    install(UNITS / (name + ".d/50-crossdesk-update.conf"),
            b"[Service]\nEnvironment=CROSSDESK_UPDATE_DIR=/var/lib/crossdesk-updater/control\n", 0o644)


def verify(args, directory, certs, port):
    deployment = runpy.run_path(str(BUNDLE / "crossdesk-update.py"))["Deployment"](SimpleNamespace(
        mode=args.mode, deployment=directory, port=port, task=None, tls_name=None, ca_file=None, cert_dir=certs))
    heartbeat = STATE / "control/heartbeat"
    deadline = time.monotonic() + 120
    error = "Waiting for the worker heartbeat"
    while time.monotonic() < deadline:
        try:
            if heartbeat.exists() and time.time() - heartbeat.stat().st_mtime < 30:
                version = deployment.running()
                if args.mode == "systemd":
                    pid = output("systemctl", "show", "crossdesk-server.service", "--property=MainPID", "--value")
                    environment = Path("/proc", pid, "environ").read_bytes().split(b"\0")
                    if b"CROSSDESK_UPDATE_DIR=/var/lib/crossdesk-updater/control" not in environment:
                        raise ValueError("The signaling service environment overrides CROSSDESK_UPDATE_DIR")
                print(f"CrossDesk {version} is running on port {port}; host updater is ready.")
                return
        except (OSError, ValueError, KeyError, http.client.HTTPException) as exc:
            error = str(exc)
        time.sleep(1)
    raise ValueError(f"Cannot verify the local signaling service and updater: {error}")


def deploy(args):
    directory = args.deployment.resolve()
    os.chdir(directory)
    native = args.mode == "systemd"
    gid = grp.getgrnam("crossdesk").gr_gid if native else 0
    if native:
        port, certs = args.port or 9090, Path("/var/lib/crossdesk/certs")
        unit_name = "crossdesk-server.service"
        if output("systemctl", "show", unit_name, "--property=LoadState", "--value") != "not-found":
            command = output("systemctl", "show", unit_name, "--property=ExecStart", "--value")
            match = re.search(r"argv\[\]=/usr/local/bin/crossdesk_server(?: ([0-9]+))? ;", command)
            if not match:
                raise ValueError("Existing service uses a custom start command; configure its updater explicitly")
            port = int(match.group(1) or 9090)
            if args.port is not None and args.port != port:
                raise ValueError(f"Existing signaling service is configured for port {port}")
        if not (certs / "api.crossdesk.cn_bundle.crt").is_file():
            raise ValueError("Configure the native signaling certificate before deployment")
    else:
        port, certs, existing_container = compose_settings(directory)
    if not 1 <= port <= 65535:
        raise ValueError("Invalid signaling port")

    worker_args = ["/usr/bin/python3", WORKER, args.mode, "--state-dir", STATE, "--port", port, "--cert-dir", certs]
    if not native:
        worker_args += ["--deployment", directory]
    instance = "# CrossDesk deployment: " + unit_arg("systemd" if native else directory)
    unit = UNITS / "crossdesk-updater.service"
    reuse = False
    if output("systemctl", "show", unit.name, "--property=LoadState", "--value") != "not-found":
        if not unit.is_file() or instance not in unit.read_text().splitlines():
            reuse = matching_worker(unit, args.mode, directory, port)
            if not reuse:
                raise ValueError("An existing updater could not be matched to this instance; check its deployment and service first")
    if (STATE / "transaction.json").exists():
        raise ValueError("Finish the pending update or recovery before deployment")
    worker_data = (BUNDLE / "crossdesk-update.py").read_bytes()
    for path, mode in [(STATE, 0o711), (STATE / "control", 0o755), (STATE / "control/requests", 0o770 if native else 0o700)]:
        run("install", "-d", "-o", "root", "-g", str(gid if path.name == "requests" else 0), "-m", format(mode, "o"), path)
    if native:
        native_service(port)
    changed = not reuse and install(WORKER, worker_data, 0o755)
    after = "network-online.target" + ("" if native else " docker.service")
    changed_unit = not reuse and install(unit, f"""{instance}
[Unit]
Description=CrossDesk admin update worker
After={after}

[Service]
ExecStart={' '.join(unit_arg(a) for a in worker_args)}
Restart=on-failure
RestartSec=5
UMask=0022

[Install]
WantedBy=multi-user.target
""".encode(), 0o644)
    run("systemctl", "daemon-reload")
    if native:
        service = "crossdesk-server.service"
        pid = output("systemctl", "show", service, "--property=MainPID", "--value")
        if pid != "0":
            env = Path("/proc", pid, "environ").read_bytes().split(b"\0")
            if b"CROSSDESK_UPDATE_DIR=/var/lib/crossdesk-updater/control" not in env:
                run("systemctl", "restart", service)
        run("systemctl", "enable", "--now", service)
    else:
        compose = ["docker", "compose", "--env-file", ".env"]
        run(*compose, "pull", "--policy", "missing", *(["crossdesk-server"] if existing_container else []))
        run(*compose, "up", "-d", "--no-build", *(["--no-deps", "crossdesk-server"] if existing_container else []))
    active = subprocess.run(["systemctl", "is-active", "--quiet", unit.name]).returncode == 0
    run("systemctl", "enable", "--now", unit.name)
    if active and (changed or changed_unit):
        run("systemctl", "restart", unit.name)
    run("systemctl", "is-active", unit.name)
    verify(args, directory, certs, port)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("compose", "systemd"))
    parser.add_argument("--deployment", type=Path, default=Path.cwd())
    parser.add_argument("--port", type=int, help="Native signaling port (default: 9090)")
    args = parser.parse_args()
    if sys.platform != "linux" or os.geteuid() != 0:
        parser.error("Run on the Linux systemd host as root")
    if args.port is not None and (args.mode != "systemd" or not 1 <= args.port <= 65535):
        parser.error("--port is a native signaling port in the range 1–65535")
    try:
        deploy(args)
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
