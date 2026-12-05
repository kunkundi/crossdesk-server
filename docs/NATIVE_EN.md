# Deploy on Linux without Docker

[Back to README](../README_EN.md) · [中文](NATIVE.md)

Run the released signaling server directly on Ubuntu 22.04 with systemd. Complete the first three steps to connect clients. Add [Coturn](#turn) when peers cannot connect directly. To reuse an existing HTTPS endpoint, follow the [Nginx setup](#nginx).

The release provides Linux amd64 and arm64 binaries. Windows x64 has a separate [native deployment guide](WINDOWS_EN.md). If an older Linux distribution reports a missing `GLIBC_*` or `GLIBCXX_*` version, use a compatible Linux host or follow the [source build guide](DEPLOYMENT_EN.md#build) on the target system.

## 1. Install matching server and dashboard files

These commands are for a **fresh installation**. Run `sudo -i` on the server and run the following commands in the same root Bash session. Choose a tag from the [release page](https://github.com/kunkundi/crossdesk-server/releases). The binary and source archive use the same `TAG`. The archive supplies the certificate helper and dashboard files. No compiler is required.

```bash
set -e
apt-get update
apt-get install -y ca-certificates curl openssl libsqlite3-0 libstdc++6
TAG=v1.1.44
ARCH=$(dpkg --print-architecture)
case "$ARCH" in amd64|arm64) ;; *) echo "Unsupported architecture: $ARCH"; exit 1 ;; esac
WORK=$(mktemp -d)
cd "$WORK"
curl -fL --retry 3 -o crossdesk_server \
  "https://github.com/kunkundi/crossdesk-server/releases/download/$TAG/crossdesk_server-linux-$ARCH"
curl -fL --retry 3 -o source.tgz \
  "https://codeload.github.com/kunkundi/crossdesk-server/tar.gz/refs/tags/$TAG"
mkdir source
tar xzf source.tgz -C source --strip-components=1
install -m 0755 crossdesk_server /usr/local/bin/crossdesk_server
install -d -m 0755 /usr/share/crossdesk/admin
install -m 0644 source/src/admin/web/* /usr/share/crossdesk/admin/
```

## 2. Create the service account and install certificates

The executable uses fixed certificate, database and log paths. `CROSSDESK_DATA_DIR` and `CROSSDESK_LOG_DIR` configure Compose mounts only. The service account needs read access to the certificate chain and key, and write access to the database and log directories.

```bash
getent passwd crossdesk >/dev/null || useradd --system --user-group \
  --home-dir /var/lib/crossdesk --no-create-home --shell /usr/sbin/nologin crossdesk
install -d -m 0755 /var/lib/crossdesk
CERT_DIR=/var/lib/crossdesk/certs
install -d -o root -g crossdesk -m 0750 "$CERT_DIR"
install -d -o crossdesk -g crossdesk -m 0750 /var/lib/crossdesk/db /var/log/crossdesk
install -d -m 0700 /etc/crossdesk
touch /etc/crossdesk/server.env
chmod 0600 /etc/crossdesk/server.env
```

Choose one certificate option below. Keep the existing certificates and key when upgrading.

**Connect by IP.** Set the IP to the address that clients will use. The helper generates new certificates in the temporary directory. Distribute `api.crossdesk.cn_root.crt` to both clients and follow the [trust instructions](DEPLOYMENT_EN.md#clients). Keep the private key on the server.

```bash
PUBLIC_IP=203.0.113.10
bash "$WORK/source/docker/generate_certs.sh" "$PUBLIC_IP" "$WORK/certs"
install -o root -g crossdesk -m 0640 "$WORK/certs/api.crossdesk.cn.key" "$CERT_DIR/"
install -m 0644 "$WORK/certs/"*.crt "$CERT_DIR/"
```

**Connect by domain.** Use a certificate issued for your signaling hostname. Replace the example Let's Encrypt paths for `desk.example.com` with your own. Refresh these copies when the certificate is renewed.

```bash
install -m 0644 /etc/letsencrypt/live/desk.example.com/fullchain.pem "$CERT_DIR/api.crossdesk.cn_bundle.crt"
install -o root -g crossdesk -m 0640 /etc/letsencrypt/live/desk.example.com/privkey.pem "$CERT_DIR/api.crossdesk.cn.key"
```

## 3. Start signaling and connect clients

To enable the admin dashboard, open `editor /etc/crossdesk/server.env` and set both `ADMIN_USERNAME` and `ADMIN_PASSWORD`, using one `NAME=value` per line and your own password. Leave these unset to keep administration disabled. systemd reads the environment file. The standalone executable takes its port as a command-line argument. This service uses the default port, `9090`.

You can set `CROSSDESK_ADMIN_PORT=9100` in the same environment file to enable a [separate admin listener](ADMIN_EN.md#separate-port).

```bash
cat >/etc/systemd/system/crossdesk-server.service <<'EOF'
[Unit]
Description=CrossDesk signaling server
After=network.target

[Service]
User=crossdesk
Group=crossdesk
EnvironmentFile=/etc/crossdesk/server.env
ExecStart=/usr/local/bin/crossdesk_server 9090
Restart=on-failure
RestartSec=3
LimitNOFILE=32768
UMask=0027

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now crossdesk-server
systemctl is-active crossdesk-server
```

The expected output is `active`. The check below retries briefly while the listener starts. For an IP certificate, the following check connects over loopback and verifies TLS against the actual IP on the certificate. A successful `/stats` response contains the JSON field `online_device_count`.

```bash
curl --fail --retry 5 --retry-connrefused --cacert "$CERT_DIR/api.crossdesk.cn_root.crt" \
  --connect-to "$PUBLIC_IP:9090:127.0.0.1:9090" "https://$PUBLIC_IP:9090/stats"
```

For a publicly trusted domain certificate use `curl --fail --retry 5 --retry-connrefused --resolve desk.example.com:9090:127.0.0.1 https://desk.example.com:9090/stats`. For direct public signaling, allow **TCP 9090** in the host firewall and cloud security group. Repeat the request from an external network without the local `--connect-to` or `--resolve` override.

On the controller and host, open **Settings → General → Self-Hosted Config**, enter the hostname or IP and port `9090`, enable the setting and save. The dashboard URL is `https://your-host:9090/admin`. A fresh installation at this stage has no STUN or TURN endpoints configured. Remote control requires the two peers to be able to connect directly.

<a id="turn"></a>

## 4. Install Coturn for relayed connections

This example installs Ubuntu's Coturn package on the same fresh host and enables the `turn:` UDP and TCP transports supported by the clients. To reuse an existing TURN service, set `COTURN_PUBLIC_HOST`, `COTURN_PORT` and its matching `COTURN_AUTH_SECRET` in `/etc/crossdesk/server.env`, then restart `crossdesk-server`. See [ICE configuration](DEPLOYMENT_EN.md#ice) for multiple endpoints.

Run `ip -br -4 address` to identify a local address. Set `PUBLIC_IP` to the publicly reachable IPv4 address and `LOCAL_IP` to the IPv4 address Coturn can bind. These values are the same if the public IP is assigned to the interface. Run the following initialization once. It creates a shared secret and replaces the package's default configuration. Preserve the configured secret on upgrades.

```bash
apt-get install -y coturn
PUBLIC_IP=203.0.113.10
LOCAL_IP=192.168.1.10
TURN_SECRET=$(openssl rand -hex 32)
cat >>/etc/crossdesk/server.env <<EOF
COTURN_PUBLIC_HOST=$PUBLIC_IP
COTURN_PORT=3478
COTURN_AUTH_SECRET=$TURN_SECRET
EOF
cp -p /etc/turnserver.conf /etc/crossdesk/turnserver.conf.original
install -o root -g turnserver -m 0640 /dev/null /etc/turnserver.conf
cat >/etc/turnserver.conf <<EOF
listening-ip=$LOCAL_IP
relay-ip=$LOCAL_IP
external-ip=$PUBLIC_IP/$LOCAL_IP
listening-port=3478
min-port=50000
max-port=60000
realm=crossdesk
fingerprint
use-auth-secret
static-auth-secret=$TURN_SECRET
no-tls
no-dtls
no-cli
no-multicast-peers
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=100.100.100.200
syslog
EOF
unset TURN_SECRET
systemctl enable coturn
systemctl restart coturn crossdesk-server
systemctl is-active coturn crossdesk-server
```

Allow **3478/TCP and UDP** and **50000–60000/UDP** to reach Coturn through the firewall, cloud security group and any public NAT. NAT must preserve each relay port number. Connect two clients on different networks. With a Web controller, inspect the selected ICE candidate pair on the browser's WebRTC diagnostics page. A `relay` candidate in that pair confirms TURN carried the session traffic. If a direct pair was selected, repeat on networks where P2P is unavailable.

<a id="nginx"></a>

## 5. Optionally serve signaling through Nginx on 443

Point the signaling hostname at Nginx and complete the **domain certificate** setup above. This example assumes Nginx runs on the same host as CrossDesk and the backend certificate also covers the hostname. Install Nginx with `apt-get install -y nginx` and save the following as `/etc/nginx/conf.d/crossdesk.conf`. Replace every `desk.example.com` with your hostname. For a backend domain certificate signed by a private CA, point `proxy_ssl_trusted_certificate` at the CA's PEM file.

```nginx
map $http_upgrade $crossdesk_connection {
    default upgrade;
    ''      close;
}

server {
    listen 443 ssl;
    server_name desk.example.com;
    ssl_certificate     /etc/letsencrypt/live/desk.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/desk.example.com/privkey.pem;

    location / {
        proxy_pass https://127.0.0.1:9090;
        proxy_ssl_server_name on;
        proxy_ssl_name desk.example.com;
        proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
        proxy_ssl_verify on;
        proxy_ssl_verify_depth 3;

        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $crossdesk_connection;
        proxy_read_timeout 1h;
    }
}
```

```bash
nginx -t && systemctl reload nginx
curl --fail --retry 5 --retry-connrefused https://desk.example.com/stats
```

Set both clients to the hostname and port **443**. Allow inbound 443/TCP. The firewall can restrict 9090 to local traffic. This proxy carries WSS and HTTPS. TURN relay traffic still uses the ports in step 4. The server applies some limits by TCP peer address, so clients behind the proxy share its source quota.

## Logs, restarts and upgrades

- If startup fails, check `systemctl status crossdesk-server`, `journalctl -u crossdesk-server -n 50` and `/var/log/crossdesk/crossdesk-server_YYYY-MM-DD.log`. Check Coturn with `journalctl -u coturn -n 50`. Restart signaling with `systemctl restart crossdesk-server` after changing the environment file.
- Before upgrading, stop `crossdesk-server` and back up `/var/lib/crossdesk/` (including certificates and the entire database directory), `/etc/crossdesk/`, the Coturn configuration, the old executable and dashboard files. Repeat step 1 with the new tag, start the service, then verify `/stats` and a client connection. Use the old version and pre-upgrade backup for rollback.

**Local verification.** The v1.1.44 arm64 release ran as a systemd service on a fresh Ubuntu 22.04 VM. The amd64 release ran under QEMU user-mode emulation with Ubuntu 22.04 amd64 libraries. Both passed HTTPS stats, WSS login through Nginx and admin login checks. From outside a simulated public NAT, a client used server-issued credentials to exchange relayed data through Coturn over both UDP and TCP connections.
