# CrossDesk Server

CrossDesk Server provides device registration, presence, remote-session signaling, and temporary TURN credentials for [CrossDesk](https://github.com/kunkundi/crossdesk). It uses WSS for signaling, stores device records and active sessions in SQLite, and includes a web admin dashboard.

[中文](README.md) · [Release files](https://github.com/kunkundi/crossdesk-server/releases) · [Docker images](https://hub.docker.com/r/crossdesk/crossdesk-server/tags) · [Desktop client](https://github.com/kunkundi/crossdesk) · [Web client](https://github.com/kunkundi/crossdesk-web-client)

[![Build](https://github.com/kunkundi/crossdesk-server/actions/workflows/build.yml/badge.svg)](https://github.com/kunkundi/crossdesk-server/actions/workflows/build.yml)
[![Release](https://img.shields.io/github/v/release/kunkundi/crossdesk-server)](https://github.com/kunkundi/crossdesk-server/releases)
[![Docker Pulls](https://img.shields.io/docker/pulls/crossdesk/crossdesk-server)](https://hub.docker.com/r/crossdesk/crossdesk-server)
[![License: LGPL v3](https://img.shields.io/badge/license-LGPL--3.0-blue)](LICENSE)

[Deploy with AI](#ai-deployment) · [Deployment options](#deployment) · [Docker Compose quick start](#run-services) · [Client setup](#clients) · [Admin dashboard and updates](#admin) · [Status API](#stats) · [Maintenance](#operations) · [Build](#build)

<a id="ai-deployment"></a>

## Deploy with AI

If your AI assistant can read this repository, copy the prompt below and replace the bracketed values. Otherwise, include the [AI deployment guide](docs/AI_DEPLOYMENT_EN.md) as a file or a raw link. Keep passwords and private keys on the server.

> Follow `docs/AI_DEPLOYMENT_EN.md` to deploy CrossDesk Server on [server name or SSH alias]. Clients will connect to [public IP or domain]. Check for existing services and data first. For a fresh install, prefer the official stable Docker Compose release and leave the dashboard disabled. Ask only for information you cannot determine. Give me the client settings, certificate trust steps and verification results, including anything you could not test.

## Components and capabilities

| Component | Responsibility |
| --- | --- |
| CrossDesk Server | WSS signaling, device identities and password verification, presence, session coordination, and temporary TURN credentials |
| Coturn | Relays media and data when clients cannot connect directly. Runs as a system service or a separate container. |
| SQLite | Stores device records, presence, and active session information |
| Web admin dashboard | Online/daily activity metrics, client/session management, device-data queries, export, and cleanup |

Clients try a direct P2P connection first and use TURN when a relay is needed. Compose starts Coturn alongside signaling. Native deployments can use an existing TURN server.

**Wake on LAN** uses the existing WSS service. Upgrade the server before the desktop clients. An online client on the target subnet sends wake packets. No extra listener or database migration is required. Relays must sign in with device keys. Mobile controllers can use their persistent ID login. Both server and relay verify the request against the pairing key approved by the relay. Relay grants are held in memory and expire on disconnect or lease expiry.

<a id="deployment"></a>
<a id="deploy-without-docker"></a>

## Choose a deployment method

Use the binaries, dashboard files and configuration from the same release. Starting with `v1.1.48`, the official packages enable the updater during deployment. On an existing `v1.1.47` deployment, enable dashboard updates separately. [Download v1.1.48](https://github.com/kunkundi/crossdesk-server/releases/tag/v1.1.48) · [Enable updates on an existing deployment](#admin)

| Environment | Default signaling port | v1.1.48 official package | v1.1.47 |
| --- | --- | --- | --- |
| Docker Compose on Linux amd64 / arm64 | 9099/TCP | Extract `crossdesk-compose.zip`. [Startup steps](#run-services) | Download `compose.yaml` and `env.example`. [v1.1.47 guide](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/DEPLOYMENT_EN.md) |
| Native Linux amd64 / arm64 | 9090/TCP | Extract the ZIP for your architecture, prepare the service account and certificates, then run `sudo python3 install-linux.py systemd`. [Linux guide](docs/NATIVE_EN.md) | Install the matching binary and dashboard files and configure systemd. [v1.1.47 guide](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/NATIVE_EN.md) |
| Native Windows x64 | 9090/TCP | Extract the full ZIP, prepare the certificates, then run `.\Start-CrossDesk.exe 9090`. [Windows guide](docs/WINDOWS_EN.md) | Extract the Windows ZIP, prepare the certificates, then run `.\crossdesk_server.exe 9090`. [v1.1.47 guide](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/WINDOWS_EN.md) |

<a id="run-services"></a>

## Quick deployment with Docker Compose

On a Linux host with Docker Engine and the Compose plugin, place the downloaded files in a dedicated deployment directory. The bundled installer also requires systemd and Python 3.8+. Only trusted host administrators should have write access to that directory. For a fresh installation, create the configuration and generate two secrets there.

```sh
cp env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Edit `.env` before the first start. For an existing deployment, keep its configuration and secrets.

| Setting | Value |
| --- | --- |
| `CROSSDESK_IMAGE` | Keep the fixed image tag from the release. If you copied the repository's example to `.env`, replace `latest` with your target tag there. [Repository example](.env.example) |
| `EXTERNAL_IP`, `INTERNAL_IP` | Set these to the public IP reachable by clients and the local IP Coturn can bind, respectively. |
| `COTURN_AUTH_SECRET`, `COTURN_STATELESS_NONCE_SECRET` | Use a different generated secret for each setting. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Set both to enable the admin dashboard. |

Open the configured ports in both the firewall and cloud security group:

| Default port | Protocol | Service |
| --- | --- | --- |
| `9099` | TCP | WSS signaling, HTTPS stats, and admin |
| `3478` | TCP / UDP | STUN / TURN |
| `50000`–`60000` | UDP | TURN relay |

**For the v1.1.48 Compose ZIP**, run the following command in the extracted directory. The installer starts the Compose services and enables the host updater at boot.

```sh
sudo python3 install-linux.py compose
```

**For the standalone v1.1.47 Compose files**, run these commands in the deployment directory.

```sh
sudo docker compose config -q
sudo docker compose pull
sudo docker compose up -d --no-build
```

Run `sudo docker compose ps` to check container status. The first start creates the database and generates an IP certificate if one is missing. After setting up client trust, verify the HTTPS status endpoint and open a remote session. [Connect clients](#clients) · [Check service health](#stats)

[Full deployment guide](docs/DEPLOYMENT_EN.md) · [Custom ICE / TURN endpoints](docs/DEPLOYMENT_EN.md#ice)

<a id="clients"></a>

## Certificates and clients

Compose generates a certificate for `EXTERNAL_IP`. Import your deployment's root certificate from `${CROSSDESK_DATA_DIR}/certs/api.crossdesk.cn_root.crt` into each client's trust store. For a custom domain, supply a matching certificate chain and key. Compose reuses existing certificates when the IP in `.env` changes.

In the desktop client, open **Settings → General → Self-Hosted Config**, enter the host and signaling port, confirm, enable the checkbox, and **Save**. Both peers must use the same server. TURN endpoints are supplied by the server. For Web, configure the WSS endpoint and browser certificate trust using the [Web guide](https://github.com/kunkundi/crossdesk-web-client/blob/HEAD/docs/DEPLOYMENT_EN.md#configuration).

[Certificate files, trust commands, and platform setup](docs/DEPLOYMENT_EN.md#clients)

### Remote power routing

The server automatically routes ID power requests when both endpoints negotiate a supported protocol version. No server configuration is required. LAN connections and wake relays operate independently.

Both devices must sign in with device keys on the same service. The server verifies the target’s permanent connection password. On first use it returns the signed-in target’s public key to the controller. The controller signs a command bound to that key. The server checks the signature and forwards the command without the password. The target must enable remote shutdown and restart locally. Any existing trusted-device restriction still applies. The server has no offline queue or administrative broadcast. Revoking permission on the target cannot undo a request already submitted to the OS.

<a id="admin"></a>

## Admin dashboard

After setting admin credentials, open `https://your-server:signaling-port/admin`. The default port is `9099` for Compose or `9090` for native deployments. If you change the credentials in a running Compose deployment, apply them with `sudo docker compose up -d --no-deps --no-build crossdesk-server`. You can also configure a separate dashboard listener. [Separate admin port](docs/ADMIN_EN.md#separate-port)

Once the updater is running, open **About → Server update**, check for a release, then enter the administrator password to confirm installation. The updater backs up the database. Signaling connections are briefly interrupted during the switch. To enable updates on an existing `v1.1.47` deployment, use that release's supplemental `crossdesk-update-release.py` and follow the setup steps. [v1.1.47 release](https://github.com/kunkundi/crossdesk-server/releases/tag/v1.1.47) · [Updater setup and recovery](docs/UPDATES.md#english)

| Page | Purpose |
| --- | --- |
| Overview | Online desktop, mobile, Web and CLI clients, daily active controllers, client filters, and active session disconnection |
| [Connection quality](docs/ADMIN_EN.md#connection-quality) | Overall and initial direct rates, relay-to-direct rates, and route reporting rates for PC, mobile and Web controllers |
| Server resources | CPU, memory, network traffic, and signaling connection capacity |
| Data management | Exact-device queries, JSON summary export, and cleanup with password confirmation |
| Risk controls | Review and manage password authentication restrictions |
| Announcements | Edit, publish, and republish client announcements |
| Settings | Refresh preferences, connection limits, authentication queue, ICE/TURN, and admin sessions |
| About | Running version, update checks and installation, license, and project links |

See the [admin guide](docs/ADMIN_EN.md) for metric definitions, recovery behavior, authentication limits, and data-operation scope. Disconnecting a session leaves its devices online.

<a id="stats"></a>

## Check service health

This example uses the default Compose port and data directory. Substitute the IP, port and root certificate for your deployment.

```sh
curl --fail --cacert /var/lib/crossdesk/certs/api.crossdesk.cn_root.crt \
  https://203.0.113.10:9099/stats
```

`/stats` and `/api/stats` expose aggregate counts without admin authentication; they do not return device details. See [field definitions](docs/DEPLOYMENT_EN.md#stats). Test a client session to verify media and relay connectivity.

<a id="operations"></a>

## Maintenance

- On Linux the default data and log directories are `/var/lib/crossdesk` and `/var/log/crossdesk`. Windows stores the database and logs in `db` and `logs` under the installation directory. Compose writes application logs to the mounted log directory.
- Before upgrades, back up `.env`, `compose.yaml`, certificates, and the database. Password hashes are upgraded after successful verification; an older server cannot read upgraded hashes, so rollback requires a pre-upgrade backup.
- Review retention and capacity for your deployment. Defaults include 185-day logs, 180-day offline-device cleanup, and 8,192 signaling connections; these are configuration defaults, not a throughput guarantee.

[Logs and upgrades](docs/OPERATIONS_EN.md) · [Authentication, recovery, capacity, retention, and backups](docs/OPERATIONS_EN.md#operations)

<a id="build"></a>

## Build from source

Use Git, a C++17 compiler, and Xmake. The release baseline is Ubuntu 22.04 on amd64 / arm64. The [build guide](docs/DEPLOYMENT_EN.md#build) includes dependency setup, existing regression tests, and image packaging; the Dockerfile packages an already compiled binary.

## Feedback and license

[Report issues](https://github.com/kunkundi/crossdesk-server/issues) with the server tag, both client versions, deployment method, and sanitized logs. CrossDesk Server uses [LGPL-3.0](LICENSE).
