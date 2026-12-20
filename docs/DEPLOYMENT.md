# 部署与构建指南

[返回项目首页](../README.md) · [AI 部署手册](AI_DEPLOYMENT.md) · [English](DEPLOYMENT_EN.md)

[Windows x64](WINDOWS.md) · [Linux 无 Docker 部署](NATIVE.md) · [Docker Compose 部署](#运行服务) · [ICE 节点](#ice) · [证书与客户端](#clients) · [状态接口](#stats) · [源码构建](#build)

## 运行服务

### 1. 准备部署配置

在已安装 **Docker Engine 和 Compose 插件**的 Linux 服务器上操作，先确认 `docker compose version` 可用。Compose 使用主机网络；`INTERNAL_IP` 必须是宿主机实际可绑定的地址。

准备带 systemd、Python 3.8+、Docker Engine 和 Compose 的 Linux amd64／arm64 宿主机。从[发布页](https://github.com/kunkundi/crossdesk-server/releases)下载 `crossdesk-compose.zip`，解压到仅受信任的宿主机管理员可写的部署目录。全新安装时执行以下命令。

```bash
cp env.example .env
```

Release 附件中的 `env.example` 已固定对应镜像 tag。源码仓库中的文件名是 [`.env.example`](../.env.example)，其镜像值为 `latest`；使用它时请自行选择固定发布 tag。后续 Compose 命令都在配置目录执行。

### 2. 编辑 `.env`

用文本编辑器填写以下配置，替换所有示例地址。云服务器存在公网 NAT 时，公网和内网 IP 通常不同；公网 IP 直接配置在网卡上时，两项可以相同。

| 配置 | 用途 / 默认值 |
| --- | --- |
| `CROSSDESK_IMAGE` | 使用与部署文件配套的固定发布 tag |
| `EXTERNAL_IP` | 公网 IP，用于默认 TURN 地址与自动证书生成 |
| `INTERNAL_IP` | Coturn 监听和中继使用的本机网卡 IP |
| `CROSSDESK_SERVER_PORT` | WSS / HTTPS 共用端口，Compose 默认 `9099` |
| `CROSSDESK_SERVER_BIND` | 可选，信令监听地址，留空默认 `0.0.0.0`；同机反代可设为 `127.0.0.1` |
| `CROSSDESK_TRUSTED_PROXIES` | 可选，逗号分隔的可信反代 IP / CIDR（如 `127.0.0.1,::1`），留空忽略 `X-Forwarded-For` |
| `COTURN_PORT` | STUN / TURN 端口，默认 `3478` |
| `MIN_PORT` / `MAX_PORT` | TURN 媒体端口范围，默认 `50000`–`60000` |
| `COTURN_AUTH_SECRET` | 信令服务与 Coturn 共享的签名密钥，不填入客户端 |
| `COTURN_STATELESS_NONCE_SECRET` | 独立的 nonce 密钥，生成后持久保存 |
| `CROSSDESK_DATA_DIR` | 数据与证书的宿主机目录，默认 `/var/lib/crossdesk` |
| `CROSSDESK_LOG_DIR` | 业务日志的宿主机目录，默认 `/var/log/crossdesk` |

可选用[独立管理端口](ADMIN.md#separate-port)，默认仅监听回环地址，无需对公网放行。

分别运行两次下面的命令，将两个不同的输出填入上述两个密钥字段：

```bash
openssl rand -hex 32
openssl rand -hex 32
```

可选项 `COTURN_PUBLIC_HOST` 用于向客户端公布独立的 TURN 域名 / IP，留空时使用 `EXTERNAL_IP`。`COTURN_CREDENTIAL_TTL_SECONDS` 默认 `3600` 秒，范围为 `60`–`86400`；`COTURN_LOG_LEVEL` 默认 `warning`，`COTURN_MEMORY_LIMIT` 默认 `512m`。完整参数见 [环境变量示例](../.env.example)。

信令服务为原生客户端签发临时 TURN 凭据。Web 会话仅由被控桌面端申请中继。共享密钥仅保存在信令服务和 Coturn 上。

### 3. 放通端口并启动

防火墙及云安全组需要允许：

| 端口 | 协议 | 用途 |
| --- | --- | --- |
| `CROSSDESK_SERVER_PORT`，默认 `9099` | TCP | WSS、状态接口与管理后台 |
| `COTURN_PORT`，默认 `3478` | TCP / UDP | STUN / TURN |
| `MIN_PORT`–`MAX_PORT`，默认 `50000`–`60000` | UDP | TURN 中继媒体 |

保存 `.env` 后执行：

```bash
sudo python3 install-linux.py compose
```

这条命令启动 Compose 服务，并将宿主机升级程序设为开机启动。登录管理后台后，在「关于 → 版本升级」中检查版本并确认安装。

使用与镜像同版本的 `compose.yaml`。Compose 先运行一次性任务 `crossdesk-init`，准备数据和日志目录、生成或复用证书，并检查证书与私钥是否匹配。任务成功退出后，`crossdesk_server` 和 `crossdesk_coturn` 才会启动。信令服务首次运行时创建数据库。运行期间无需 Docker 定时检查证书文件。

运行 `sudo docker compose ps -a` 查看状态。`crossdesk-init` 显示 `Exited (0)` 表示成功。若初始化失败，运行 `sudo docker compose logs crossdesk-init` 查看原因，修复后重新执行 `sudo docker compose up -d --no-build`。通过下文的状态接口和实际客户端连接验证服务。

本文连接示例均使用 Compose 默认端口 **9099**；如果修改了端口，后续 URL 和客户端配置也要一起修改。直接运行二进制且不传端口参数时，程序默认使用 **9090**。

<a id="reverse-proxy"></a>

### 反向代理（Nginx / Caddy）

若通过同机或内网的 Nginx / Caddy 统一对外提供 443 端口（含自动证书续期），可在 `.env`（或原生部署的环境变量）中设置：

```dotenv
CROSSDESK_SERVER_BIND=127.0.0.1
CROSSDESK_TRUSTED_PROXIES=127.0.0.1,::1
```

- **默认安全**：`CROSSDESK_TRUSTED_PROXIES` 留空时忽略一切转发头，始终使用 TCP 对端 IP。配置后，仅当真实 TCP 对端命中白名单时才按从右向左顺序解析 `X-Forwarded-For`（不读取 `X-Real-IP`，启动期拒绝 `/0` 全网通配与非法项），对主信令端口与独立管理端口同时生效。
- **反代配置要点**：上游地址建议明确使用 `https://127.0.0.1:9099`（避免 `localhost` 优先解析到 `::1`），并由反代覆盖或追加 `X-Forwarded-For`（如 Nginx 的 `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`、Caddy 默认行为），同时开启 WebSocket 升级转发。
- **升级器与边缘防护**：使用宿主机升级程序时，`CROSSDESK_SERVER_BIND` 请保持默认 `0.0.0.0` 或设为 `127.0.0.1`。命中可信代理的连接豁免 TCP 握手层单 IP 失败率封禁（应用层认证限流与风控仍按真实客户端 IP 生效），建议在 Nginx / Caddy 边缘保留基础连接或请求速率限制。

### TURN 中继目的地址

默认配置拒绝向三个 IPv4 私网段（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`）、链路本地网段 `169.254.0.0/16` 和阿里云实例元数据地址 `100.100.100.200` 转发流量。局域网客户端仍可连接 TURN 服务并使用公网对端。

如果确需通过 TURN 访问某台内网设备，在部署目录的 `compose.yaml` 中，向 `services.coturn.command` 添加一项，例如 `--allowed-peer-ip=192.168.50.20`。请替换为实际设备地址并保留五条拒绝规则。单个地址的允许规则优先于对应网段的拒绝规则。运行 `sudo docker compose config -q` 校验配置，再运行 `sudo docker compose up -d --no-deps coturn` 应用。重建会中断该实例上已有的中继会话。

使用 `--external-ip=EXTERNAL_IP/INTERNAL_IP` 映射时，Coturn 会自动放行映射中的 `INTERNAL_IP`。如果该地址还承载 SSH、Web 等服务，可用宿主机防火墙限制 Coturn 发往此地址的流量，仅放行目的端口在 `MIN_PORT` 到 `MAX_PORT` 范围内且确由 Coturn 使用的中继连接及其回包。

<a id="ice"></a>

### 会话 ICE 节点

默认根据 `COTURN_PUBLIC_HOST`（为空时用 `EXTERNAL_IP`）和 `COTURN_PORT` 下发 STUN、UDP / TCP TURN 节点。需要自定义完整列表时，在 `.env` 设置 `CROSSDESK_ICE_SERVERS`；它会**替代默认列表**，不是追加。示例：

```dotenv
CROSSDESK_ICE_SERVERS='[{"urls":["stun:203.0.113.10:3478"]},{"urls":["turn:203.0.113.10:3478?transport=udp","turn:203.0.113.10:3478?transport=tcp"]}]'
```

将示例 IP 换成实际地址。TURN 条目未提供 `shared_secret` 时使用 `COTURN_AUTH_SECRET`；单独指定的密钥必须与对应 TURN 服务一致，只保存在服务端。变量未设置或留空时使用默认列表；显式 `[]` 表示不下发 STUN / TURN，仅允许本地候选。

当前解析器支持 `stun:` 和 `turn:`，TURN 可选择 UDP / TCP，STUN URL 不接受 `transport` 参数；原生 ICE 路径暂不支持 `turns:`。配置最多 16 个条目、合计 32 个 URL，STUN / TURN 各最多 8 个不同节点；非法配置会阻止启动。校验规则见 [配置签发实现](../src/ice_server_config_issuer.cpp)。

上报 `ice_config_version: 1` 的客户端接收带有效期的会话配置，替代本地 ICE 列表。原生端保留旧版 TURN 凭据兼容路径。备用节点也在这里配置。修改 `.env` 后重新创建信令容器，改地址不会迁移已建立的媒体路径。

Web 控制端（`web-*`）登录和刷新时均无法领取 TURN 凭据。会话配置仅下发 STUN 地址，混合组保留其中的 STUN 项。被控桌面端仍接收完整配置。浏览器需要通过 UDP 访问被控端的中继地址和端口，即使被控端使用 TURN/TCP 也是如此。

<a id="clients"></a>

## 证书与客户端连接

### 信任自己的服务器证书

默认文件位于 `${CROSSDESK_DATA_DIR}/certs/`：

| 文件 | 用途 |
| --- | --- |
| `api.crossdesk.cn_root.crt` | 分发到客户端的根证书 |
| `api.crossdesk.cn_bundle.crt` | 服务端证书链 |
| `api.crossdesk.cn.key` | 服务端私钥，保留在服务器 |

这些是程序约定的**文件名**，不要求服务器使用 `api.crossdesk.cn` 域名。[自动生成脚本](../docker/generate_certs.sh) 只将 `EXTERNAL_IP` 写入证书的 IP 地址范围；客户端应使用该 IP。使用自定义域名时，需提供包含该域名的有效证书链和私钥，分别放到 `bundle.crt` 和 `.key` 对应的上述路径。

[初始化脚本](../docker/init.sh) 仅在上述三个文件均不存在时生成证书。已有证书链和私钥必须完整、非空且匹配，否则初始化会停止并保留原文件。升级镜像或修改 `.env` 中的 IP 后仍会复用已有证书。使用受系统信任的 CA 证书时可省略本地根证书。

将自己部署的 `api.crossdesk.cn_root.crt` 复制到客户端后，按平台导入系统信任库：

```powershell
# Windows：管理员 PowerShell，替换为实际文件路径
certutil -addstore "Root" "C:\path\to\api.crossdesk.cn_root.crt"
```

```bash
# Ubuntu / Debian
sudo cp /path/to/api.crossdesk.cn_root.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates
```

```bash
# macOS
sudo security add-trusted-cert -d -r trustRoot \
  -k /Library/Keychains/System.keychain /path/to/api.crossdesk.cn_root.crt
```

在 iPhone 或 iPad 上手动安装根证书描述文件后，打开 **设置 → 通用 → 关于本机 → 证书信任设置**，为该根证书启用完全信任。

<a id="certificate-rotation"></a>

### 更换旧版自动生成的证书

旧版脚本签发的服务器证书有效期为 3650 天，即使设备已信任根证书，iOS 仍会拒绝连接。可用 `openssl x509 -in api.crossdesk.cn_bundle.crt -noout -dates` 查看服务器证书的起止日期。新版脚本签发的服务器证书有效期为 825 天，请在到期前换证。

1. 在服务器上用新版脚本运行 `bash docker/generate_certs.sh <EXTERNAL_IP> <新建空目录的绝对路径>`，将两个参数替换为实际值。脚本每次生成一套新证书。
2. 将新目录中的 `api.crossdesk.cn_root.crt` 分发给所有客户端并启用信任，切换前保留对旧根证书的信任。
3. 在部署目录运行 `sudo docker compose down`。将 `${CROSSDESK_DATA_DIR}/certs` 移到备份位置，把新目录放到原来的 `certs` 路径，然后运行 `sudo docker compose up -d --no-build`。
4. 使用配置的 IP 重新连接。确认客户端均可连接后移除旧根证书的信任。如需回退，停止服务、恢复备份的证书目录，再启动服务。

### 配置控制端与被控端

1. 在桌面端打开 **设置 → 常规 → 自建服务配置**。
2. 填写服务器 IP / 域名及信令端口 `9099`，确认后返回。地址不带协议、路径或端口；当前版本由服务端下发 TURN 地址，无需单独填写 TURN 端口。
3. 勾选 **自建服务配置**，点击设置窗口的 **保存**。控制端与被控端使用同一套服务。
4. 信任证书后重新连接客户端，等待连接服务器成功，使用被控端当前显示的 ID 和密码连接。

桌面端使用**系统信任库**，此弹窗没有证书文件选择器。切换服务器后重新核对设备 ID；当前桌面端自动启用 SRTP，可与浏览器互通。

- **Web：** 在主脚本加载前设置 `window.CROSSDESK_CONFIG.signalingUrl`，详见 [Web 部署指南](https://github.com/kunkundi/crossdesk-web-client/blob/HEAD/docs/DEPLOYMENT.md#configuration)。浏览器同样需要信任 WSS 证书，会话 ICE 节点由服务端下发。
- **原生移动端：** 在应用的服务器设置中填写同一信令主机与端口。证书处理受平台影响，建议使用系统受信任 CA 签发的证书，尤其是 Android；具体见 [iOS](https://github.com/kunkundi/crossdesk/tree/HEAD/apps/ios) 和 [Android](https://github.com/kunkundi/crossdesk/tree/HEAD/apps/android) 应用说明。

<a id="stats"></a>

## 服务状态接口

`GET /stats` 和 `GET /api/stats` 与 WSS 共用 HTTPS 端口，**无需管理登录**，返回汇总统计并允许跨域读取。可在服务器上使用以下命令检查；替换示例 IP，若调整了数据目录也需修改根证书路径：

```bash
curl --fail --cacert /var/lib/crossdesk/certs/api.crossdesk.cn_root.crt \
  https://203.0.113.10:9099/stats
```

使用受信任 CA 的域名证书时：

```bash
curl --fail https://your-domain.example.com:9099/stats
```

| 字段 | 含义 |
| --- | --- |
| `online_device_count` | 当前在线原生设备总数（电脑 + 移动端），排除 `web-*` 与 `C-*` |
| `online_pc_client_count` | 当前在线电脑客户端数，未上报平台的原生设备也计入此项 |
| `online_mobile_client_count` | 当前在线 iOS / Android 客户端数，按已上报平台识别，排除 `web-*` 与 `C-*` |
| `online_web_client_count` | 当前在线 `web-*` 客户端数 |
| `online_cli_client_count` | 在线 `cli-*` 控制端数量 |
| `active_connection_count` | 活动远控连接数，按 host 与各 guest 的连接分别计数 |
| `online_duration_seconds` | 当前在线设备的本次在线时长合计 |

服务端不再统计或返回累计在线、累计控制、累计被控时长。旧数据库中的对应列保留但停止读写，新数据库不创建这些列；本次在线与远控时长继续提供。

时长单位为秒。管理后台的明细接口使用 `/api/admin/*`，需要管理登录；公共状态接口不会返回设备明细。

<a id="build"></a>

## 从源码构建

CI 在 **Ubuntu 22.04、amd64 / arm64** 上构建。安装 Git、C++17 编译工具链和 [Xmake](https://xmake.io/guide/quick-start.html)；第三方 C++ 依赖由 Xmake 下载。下面的 Linux 依赖命令与 CI 基线一致：

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates git curl unzip build-essential

git clone https://github.com/kunkundi/crossdesk-server.git
cd crossdesk-server
xmake f -c -m release -y
xmake b -vy crossdesk_server
```

首次构建前需确保 `xmake --version` 可用。其他系统的源码配置见 [xmake.lua](../xmake.lua)，Windows x64 的构建、打包和运行步骤见 [Windows 部署指南](WINDOWS.md)。切换 Debug 使用 `xmake f -m debug`；`xmake r -d crossdesk_server` 表示使用调试器运行。

认证队列回归与旧协议 WSS 集成测试（需要 Python 3、`websockets>=15` 和 `openssl` 命令）：

```bash
xmake b credential_queue_test credential_server_fixture
xmake r credential_queue_test
# 按当前平台、架构和构建模式替换 fixture 路径。
python3 tests/credential_server_integration.py \
  --fixture build/linux/x86_64/release/credential_server_fixture --clients 2100
```

测试在临时目录创建独立证书与数据库，验证来源等待超过 15 秒、断线释放名额、队列到期，以及集中登录、停服和重启后的再次登录。所有登录都执行真实 Argon2id 校验，模拟客户端不重试登录；TCP/TLS 握手并发限制为 64，避免本机 listen 队列先溢出。集中登录用例提高回环 IP 的来源额度，来源限额另有独立用例；结果不代表默认配置允许同一 IP 下 2100 台设备同时接纳，也不代表生产机器性能。

### 构建自己的运行镜像

Dockerfile **只打包已编译的 Linux 二进制**。先在与目标镜像架构相同的 Ubuntu 22.04 环境完成 Release 编译，再在仓库根目录执行：

```bash
# amd64；arm64 将 x86_64 替换为 arm64
install -Dm755 build/linux/x86_64/release/crossdesk_server dist/crossdesk_server
sudo docker build -f docker/dockerfile -t crossdesk-server:local .
```

在仓库根目录将 `.env.example` 复制为 `.env`，按部署章节填写配置，并将 `CROSSDESK_IMAGE` 设为 `crossdesk-server:local`。然后执行：

```bash
sudo docker compose config -q
sudo docker compose pull coturn
sudo docker compose up -d --no-build
```

直接运行二进制时，需要先准备 [main.cpp](../src/main.cpp) 规定的 `/var/lib/crossdesk/certs`、数据库和日志路径；`CROSSDESK_DATA_DIR` / `CROSSDESK_LOG_DIR` 是 Compose 的宿主机挂载设置，不是二进制的路径覆盖参数。二进制不会自动生成证书。

### CI 测试镜像

默认分支成功构建后发布多架构 `crossdesk/crossdesk-server:test`，该 tag 随后续构建变化。测试环境可在 `.env` 中设置 `CROSSDESK_IMAGE=crossdesk/crossdesk-server:test`，再执行部署章节的拉取与启动命令。正式部署使用固定发布 tag。发布产物与镜像流程见 [CI 工作流](../.github/workflows/build.yml)。
