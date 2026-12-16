# CrossDesk Server AI deployment guide

[Prompt for users](../README_EN.md#ai-deployment) · [中文](AI_DEPLOYMENT.md) · [Official releases](https://github.com/kunkundi/crossdesk-server/releases)

**For the AI assistant** — Identify the target host and its current state before choosing a deployment path. The default goal is to install signaling and Coturn and give the user working settings for both clients. If you cannot run commands on the target, provide commands tailored to the host and mark them as unexecuted.

## 1. Identify the target and choose a deployment path

Work only on the host the user selected. Use the current connection, host details and authorized cloud settings to fill in the table. Ask for any remaining required information together. Do not assume the development machine is the target. Keep passwords, private keys and TURN secrets out of chat.

| Input | How to decide |
| --- | --- |
| Target and scope | Verify the hostname, OS, architecture, administrator access and permission to change network rules. List any cloud security group or router changes outside your access as pending. |
| Client address | `PUBLIC_IP` is the IPv4 address clients can reach. `LOCAL_IP` is the interface IPv4 address Coturn can bind. These can match when the public IP is on the interface. Behind NAT, verify the inbound mapping independently of the outbound IP. |
| Certificate | Use automatic IP certificates by default. For a domain, record `DOMAIN`, check DNS and locate the certificate chain and key on the server. Coturn still needs both IP addresses. |
| Release and dashboard | Use the requested release or the official stable release. Leave the dashboard disabled on fresh installs unless requested. |

Check for services, containers, scheduled tasks, certificates and database directories. **If you find an existing or partial install, go to [existing deployments and recovery](#existing).** For fresh installs, choose one row. Native installs need a separate TURN setup. Follow the linked platform guide and proceed directly to [verification](#verify).

| Platform | Package and entry point | Default signaling port |
| --- | --- | --- |
| Linux amd64 / arm64 with systemd, Docker Engine and the Compose plugin | Use `crossdesk-compose.zip` and follow steps 2–4 below. | 9099/TCP |
| Linux amd64 / arm64 without Docker | Follow the [native guide](NATIVE_EN.md) with `crossdesk_server-linux-amd64.zip` or `crossdesk_server-linux-arm64.zip`. Prepare the service account, certificates and `/etc/crossdesk/server.env` before running `python3 install-linux.py systemd --port 9090`. | 9090/TCP |
| Windows x64 | Follow the [Windows guide](WINDOWS_EN.md). Extract the entire `crossdesk_server-windows-x64.zip`, prepare the certificates in `certs`, run `.\Start-CrossDesk.exe 9090` and keep the launcher running. | 9090/TCP |

This guide uses official packages with installers, available since `v1.1.48`. For earlier releases, use the instructions at the matching tag. If you received only this file, read related guides at `https://raw.githubusercontent.com/kunkundi/crossdesk-server/<TAG>/docs/<FILE>`. Substitute the release tag and the linked filename, such as `NATIVE_EN.md`.

## 2. Check the Linux Compose host

Use one dedicated root Bash session on the target for all steps. Start with read-only checks. Keep command tracing off and avoid printing the full environment or rendered Compose configuration.

```bash
set +x
hostname
uname -sm
python3 --version
command -v curl unzip sha256sum openssl ip ss
systemctl show -p LoadState crossdesk-server.service crossdesk-updater.service
docker info --format '{{.OSType}}/{{.Architecture}}'
docker compose version
docker ps -a --filter name=crossdesk --format '{{.Names}} {{.Image}} {{.Status}}'
ip -br -4 address
ss -lntu
for path in /opt/crossdesk /etc/crossdesk /var/lib/crossdesk /var/log/crossdesk /var/lib/crossdesk-updater; do
  if [[ -e "$path" || -L "$path" ]]; then printf 'Check existing path: %s\n' "$path"; fi
done
```

Confirm Python 3.8+, systemd, a working local Docker Engine and all listed tools. Check for matching containers, services, paths and port conflicts. Install missing dependencies within the user's authorization. Identify conflicts before proceeding and leave unrelated services running. Use a clean session without inherited `COMPOSE_FILE` or variables that override values in `.env`.

Compose uses host networking. Check each port at the host firewall, cloud security group and NAT gateway. Allow the sources clients need and preserve existing rules, including SSH. Keep configuration, port mappings and verification commands in sync when changing ports.

| Default inbound port | Setting | Purpose |
| --- | --- | --- |
| 9099/TCP | `CROSSDESK_SERVER_PORT` | WSS signaling and HTTPS status |
| 3478/TCP and UDP | `COTURN_PORT` | STUN / TURN |
| 50000–60000/UDP | `MIN_PORT` through `MAX_PORT` | TURN relay. Preserve each port number across NAT. |

## 3. Download and configure a fresh instance

Set the Bash variables `PUBLIC_IP` and `LOCAL_IP` to the verified addresses. Avoid sample addresses. Set `DOMAIN` only for a domain certificate and `TAG` only for a requested version in `vX.Y.Z` format. The commands below select one release, verify its ZIP against the published SHA-256 and check the image tag. Investigate any failure before continuing. Never substitute the `latest` image or files from a different version.

```bash
set -euo pipefail
umask 077
: "${PUBLIC_IP:?}" "${LOCAL_IP:?}"
release=$(python3 - "${TAG:-}" <<'PY'
import json, re, sys, urllib.request
requested = sys.argv[1]
stable = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")
if requested and not stable.fullmatch(requested):
    raise SystemExit("Invalid tag")
url = "https://api.github.com/repos/kunkundi/crossdesk-server/releases/"
with urllib.request.urlopen(url + ("tags/" + requested if requested else "latest"), timeout=30) as r:
    info = json.load(r)
tag = info["tag_name"]
if info["draft"] or info["prerelease"] or not stable.fullmatch(tag):
    raise SystemExit("Expected a stable release")
asset = next((a for a in info["assets"] if a["name"] == "crossdesk-compose.zip"), None)
if not asset:
    raise SystemExit("Missing crossdesk-compose.zip")
digest = asset.get("digest") or ""
if (requested and tag != requested) or not re.fullmatch(r"sha256:[a-f0-9]{64}", digest):
    raise SystemExit("Check release tag and SHA-256")
print(tag, digest[7:])
PY
)
read -r TAG SHA256 <<< "$release"
mkdir -m 0700 /opt/crossdesk
cd /opt/crossdesk
curl -fsSL --retry 3 -o crossdesk-compose.zip \
  "https://github.com/kunkundi/crossdesk-server/releases/download/$TAG/crossdesk-compose.zip"
printf '%s  crossdesk-compose.zip\n' "$SHA256" | sha256sum -c -
unzip -q crossdesk-compose.zip
grep -Fxq "CROSSDESK_IMAGE=crossdesk/crossdesk-server:$TAG" env.example
```

Use the package's `env.example`. The following block creates a new file with two independent secrets without printing them. Skip this block if `.env` exists. Never run `source .env`.

```bash
python3 - "$PUBLIC_IP" "$LOCAL_IP" <<'PY'
import ipaddress, pathlib, re, secrets, sys
values = {
    "EXTERNAL_IP": str(ipaddress.IPv4Address(sys.argv[1])),
    "INTERNAL_IP": str(ipaddress.IPv4Address(sys.argv[2])),
    "COTURN_AUTH_SECRET": secrets.token_hex(32),
    "COTURN_STATELESS_NONCE_SECRET": secrets.token_hex(32),
}
config = pathlib.Path("env.example").read_text()
for key, value in values.items():
    config, count = re.subn("^" + key + "=.*$", key + "=" + value, config, flags=re.M)
    if count != 1:
        raise SystemExit("Check env.example: " + key)
with open(".env", "x") as f:
    f.write(config)
PY
chmod 0600 .env
```

Apply the relevant options before starting the service.

- **IP certificate** — Leave `/var/lib/crossdesk/certs/` empty or absent. Startup generates a certificate for `EXTERNAL_IP`.
- **Domain certificate** — Install the PEM chain covering the domain at `/var/lib/crossdesk/certs/api.crossdesk.cn_bundle.crt` and the matching unencrypted PEM key at `/var/lib/crossdesk/certs/api.crossdesk.cn.key`. Set the key mode to `0600`. Document how to replace the files and restart after renewal.
- **Dashboard** — Only when requested, set both `ADMIN_USERNAME` and `ADMIN_PASSWORD` using a secret manager or restricted editor on the server. Prefer `CROSSDESK_ADMIN_PORT=9100` and `CROSSDESK_ADMIN_BIND=127.0.0.1` with a private access channel. Keep 9100 closed to the public. An empty admin port shares the signaling listener. See [separate admin port](ADMIN_EN.md#separate-port).
- **Custom TURN** — Leave `COTURN_PUBLIC_HOST` and `CROSSDESK_ICE_SERVERS` empty for the defaults. See [ICE configuration](DEPLOYMENT_EN.md#ice) for other nodes. An explicit `[]` disables STUN / TURN distribution.

## 4. Start and inspect the services

```bash
docker compose --env-file .env config -q
docker compose --env-file .env config --services
python3 install-linux.py compose
docker compose ps -a --format 'table {{.Service}}\t{{.State}}\t{{.ExitCode}}'
systemctl is-active crossdesk-updater.service
systemctl is-enabled crossdesk-updater.service
```

The installer pulls missing images, starts the services and registers the host updater. Check that `crossdesk-server` and `coturn` stay running and the updater is both `active` and `enabled`. If the service list includes `crossdesk-init`, expect it to exit with code 0. Older packages may omit it. Verify the signaling TCP and Coturn TCP/UDP listeners. Relay ports are allocated per session.

<a id="verify"></a>

## 5. Verify each layer

**Local HTTPS** — Run this check in the deployment directory containing `.env`. Connecting to loopback while retaining the certificate name avoids relying on NAT loopback. The domain case uses the system CA store. Supply the appropriate root explicitly for a private CA. For native deployments, use the equivalent commands from the platform guide.

```bash
host=${DOMAIN:-$PUBLIC_IP}
port=$(sed -n 's/^CROSSDESK_SERVER_PORT=//p' .env)
tls=()
if [[ -z ${DOMAIN:-} ]]; then
  root=/var/lib/crossdesk/certs/api.crossdesk.cn_root.crt
  openssl x509 -in "$root" -noout -fingerprint -sha256
  tls=(--cacert "$root")
fi
curl -fsS --noproxy '*' --max-time 10 "${tls[@]}" \
  --connect-to "$host:$port:127.0.0.1:$port" \
  -w '\nHTTP %{http_code}\n' "https://$host:$port/stats"
```

Require successful TLS validation, HTTP 200 and a JSON response with `server_version` matching the selected tag and a nonnegative integer `online_device_count`. Never bypass verification with `-k`. After the checks below, proceed to step 7. Use step 6 for troubleshooting.

| Check | Pass criteria |
| --- | --- |
| External network | Request the same `/stats` URL from the client network. Remove `--connect-to` and use the client's path to the root certificate if needed. Verify the same HTTP status and version. |
| Certificate trust and remote control | For generated certificates, distribute only `api.crossdesk.cn_root.crt`. Verify its SHA-256 fingerprint over a trusted channel before [importing it](DEPLOYMENT_EN.md#clients). On both clients, open **Settings → General → Self-Hosted Config**. Enter the same host without a scheme, port or path. Enter the signaling port separately. Enable and save. Establish a session between two authorized devices and verify video and input. |
| TURN relay | On networks that prevent direct connections, confirm that the selected ICE pair includes a `relay` candidate or verify matching relay traffic records. Mark TURN as unverified if only direct connections succeeded. |
| Dashboard | If enabled, verify login over HTTPS at `/admin`. With a dedicated admin port, the signaling port should return 404 for `/admin` and 200 for `/stats`. |

<a id="existing"></a>

## 6. Existing deployments and recovery

- **Existing instance** — Identify the project directory, version, ports, mounts, overrides and service ownership. Reuse and verify a healthy instance when deployment is the only request. For an upgrade or migration, confirm the downtime window, [back up](OPERATIONS_EN.md#backups-and-migration) the configuration, certificates and entire database, then follow the [update guide](UPDATES.md#english). Restore the prior version with its pre-upgrade backup if rolling back.
- **Interrupted installation** — Keep existing files and secrets. Resume at the failed step. If `/var/lib/crossdesk-updater/transaction.json` exists, resolve the pending update or recovery first. Preserve the transaction file, data directory and certificates.
- **Startup failure** — If applicable, check `docker compose logs --tail=50 crossdesk-init`. Inspect `/var/log/crossdesk/crossdesk-server_*.log` and `/var/log/crossdesk/coturn/turn_*.log`. For the updater, use `journalctl -u crossdesk-updater -n 50 --no-pager`. Share only redacted errors. After fixing the cause, validate the configuration and apply it with `docker compose up -d --no-build`. Rerun the installer if it did not finish and repeat verification.
- **Local success, external failure** — Check DNS, certificate names, trust and inbound mappings. An IP change preserves the existing certificate. See [certificate rotation](DEPLOYMENT_EN.md#certificate-rotation). If login succeeds but remote control fails, check Coturn's bind and advertised addresses, both transport protocols and the UDP relay range.

## 7. Report to the user

Respond in the user's language. For any check blocked by missing external access or devices, give the exact next command or client action. Report only observed results.

```text
Target host / method / running version
Client host / signaling port / trust steps and root fingerprint if needed
Dashboard status and access / installation, data and log paths
Services and updater / local HTTPS / external HTTPS / remote control / TURN / dashboard login
For each check, record passed, failed, unverified or not applicable with brief evidence
Network rule changes / outstanding work, reasons and next steps / backup location if any
```
