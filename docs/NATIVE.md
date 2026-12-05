# Linux 无 Docker 部署

[返回 README](../README.md) · [English](NATIVE_EN.md)

在 Ubuntu 22.04 上可用 systemd 直接运行发布版信令服务。完成前 3 步即可连接客户端，两端无法直连时再配置 [Coturn 中继](#turn)。已有域名和 HTTPS 入口可接入 [Nginx](#nginx)。

发布页提供 Linux amd64 和 arm64 二进制，Windows x64 请参阅 [Windows 原生部署](WINDOWS.md)。较老系统如提示缺少 `GLIBC_*` 或 `GLIBCXX_*`，可使用兼容的 Linux 主机，或按[源码构建指南](DEPLOYMENT.md#build)在目标系统编译。

## 1. 安装同一版本的程序和网页文件

以下是**全新安装**步骤。在服务器上运行 `sudo -i`，后续命令在同一个 root Bash 会话中执行。先到[发布页](https://github.com/kunkundi/crossdesk-server/releases)选择版本。示例的两个下载地址共用同一个 `TAG`。源码包提供证书脚本和管理后台静态文件，整个过程无需编译。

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

## 2. 创建运行账户并配置证书

程序使用固定的证书、数据库和日志路径。`CROSSDESK_DATA_DIR` 和 `CROSSDESK_LOG_DIR` 仅用于 Compose 挂载目录。服务账户需要读取证书和私钥，并能写入数据库和日志目录。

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

下面两种证书方式选一种。已有部署请保留原证书和私钥。

**用 IP 连接。** 把示例 IP 换成客户端实际访问的服务器 IP。脚本在临时目录生成新证书，再将所需文件装入服务目录。将 `api.crossdesk.cn_root.crt` 分发到两端，按[客户端证书说明](DEPLOYMENT.md#clients)导入信任库。私钥留在服务器。

```bash
PUBLIC_IP=203.0.113.10
bash "$WORK/source/docker/generate_certs.sh" "$PUBLIC_IP" "$WORK/certs"
install -o root -g crossdesk -m 0640 "$WORK/certs/api.crossdesk.cn.key" "$CERT_DIR/"
install -m 0644 "$WORK/certs/"*.crt "$CERT_DIR/"
```

**用域名连接。** 使用已签发且包含该域名的证书。下面以 `desk.example.com` 的 Let's Encrypt 证书为例，替换为实际路径。续期后也要更新这两份副本。

```bash
install -m 0644 /etc/letsencrypt/live/desk.example.com/fullchain.pem "$CERT_DIR/api.crossdesk.cn_bundle.crt"
install -o root -g crossdesk -m 0640 /etc/letsencrypt/live/desk.example.com/privkey.pem "$CERT_DIR/api.crossdesk.cn.key"
```

## 3. 启动服务并连接客户端

如需管理后台，用 `editor /etc/crossdesk/server.env` 添加 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD`，每行写一项 `变量名=值`，使用自己的密码。留空时后台管理功能关闭。systemd 会从该文件读取配置。独立程序从命令行参数读取监听端口，下面使用默认的 `9090`。可在同一环境文件设置 `CROSSDESK_ADMIN_PORT=9100` 启用[独立管理端口](ADMIN.md#separate-port)。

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

正常输出为 `active`。首次启动时监听端口可能稍晚就绪，下面的检查会短暂重试。用 IP 证书时，下面的命令通过回环地址检查本机服务，同时按证书中的实际 IP 验证 TLS。成功后 `/stats` 返回含 `online_device_count` 的 JSON。

```bash
curl --fail --retry 5 --retry-connrefused --cacert "$CERT_DIR/api.crossdesk.cn_root.crt" \
  --connect-to "$PUBLIC_IP:9090:127.0.0.1:9090" "https://$PUBLIC_IP:9090/stats"
```

用受信任的域名证书时，改用 `curl --fail --retry 5 --retry-connrefused --resolve desk.example.com:9090:127.0.0.1 https://desk.example.com:9090/stats`。直接对外提供信令时，在防火墙和云安全组放行 **TCP 9090**，再从外部网络访问同一地址，去掉本机测试的 `--connect-to` 或 `--resolve` 参数。

在控制端和被控端打开 **设置 → 常规 → 自建服务配置**，分别填写主机名或 IP 和端口 `9090`，启用并保存。后台入口为 `https://你的主机:9090/admin`。若只完成到这一步，新安装的服务没有配置 STUN / TURN，能否远控取决于两端能否直连。

<a id="turn"></a>

## 4. 需要中继时安装 Coturn

以下示例在同一台全新服务器上安装 Ubuntu 的 Coturn，使用 CrossDesk 客户端支持的 `turn:` UDP / TCP。若已有 TURN 服务，直接在 `/etc/crossdesk/server.env` 设置 `COTURN_PUBLIC_HOST`、`COTURN_PORT` 和与该服务一致的 `COTURN_AUTH_SECRET`，重启 `crossdesk-server` 即可。多个节点见 [ICE 配置](DEPLOYMENT.md#ice)。

先用 `ip -br -4 address` 查看网卡地址。把 `PUBLIC_IP` 换成客户端可达的公网 IPv4，把 `LOCAL_IP` 换成 Coturn 能绑定的网卡 IPv4。公网 IP 直接配在网卡上时两者相同。下面的初始化命令只运行一次，会生成共享密钥并替换软件包的默认配置。升级时保留已配置的密钥。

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

在防火墙、云安全组和公网 NAT 上放行或映射到 Coturn 的 **3478/TCP 和 UDP**、**50000–60000/UDP**。NAT 需保留每个中继端口的端口号。请从两个不同网络建立远控会话。在使用 Web 控制端时，可在浏览器 WebRTC 诊断页查看所选 ICE 候选对，候选类型为 `relay` 才表示流量经过 TURN。若当前选中直连候选，可在无法 P2P 直连的网络组合下复测。

<a id="nginx"></a>

## 5. 通过 Nginx 使用域名和 443（可选）

将信令域名解析到 Nginx，先完成上文的**域名证书**配置。此例假定 Nginx 和 CrossDesk 在同一台主机，后端证书也包含该域名。安装 Nginx（`apt-get install -y nginx`），将下列配置保存为 `/etc/nginx/conf.d/crossdesk.conf`。把所有 `desk.example.com` 换成自己的域名。如后端使用私有 CA 签发的域名证书，`proxy_ssl_trusted_certificate` 改为该 CA 的 PEM 文件路径。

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

两端客户端填写该域名和端口 **443**。在防火墙上可将 9090 限制为本机访问，对外开放 443/TCP。上述代理转发 WSS 和 HTTPS，TURN 中继仍使用第 4 节的端口。服务端按 TCP 对端地址做部分限流，经反代的客户端会共享代理地址的额度。

## 日志、重启和升级

- 启动失败时，先看 `systemctl status crossdesk-server`、`journalctl -u crossdesk-server -n 50` 和 `/var/log/crossdesk/crossdesk-server_YYYY-MM-DD.log`。中继排查使用 `journalctl -u coturn -n 50`。改过环境文件后执行 `systemctl restart crossdesk-server`。
- 升级前先停止 `crossdesk-server`，备份 `/var/lib/crossdesk/`（含证书和整个数据库目录）、`/etc/crossdesk/`、Coturn 配置、旧二进制及后台静态文件。按第 1 节换成同一新 tag 的程序和静态文件，启动服务后重新验证 `/stats` 和一次客户端连接。回滚使用原版本及升级前备份。

**本地验证范围。** v1.1.44 的 arm64 发布包在全新 Ubuntu 22.04 虚拟机上以 systemd 服务运行。amd64 发布包使用 QEMU 用户态模拟和 Ubuntu 22.04 amd64 运行库验证。两种架构均通过 HTTPS 状态检查、Nginx WSS 登录和后台登录。在模拟公网 NAT 中，外侧客户端使用服务端签发的临时凭据，分别通过 UDP 和 TCP 接入 Coturn 并成功收发中继数据。
