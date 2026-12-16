# CrossDesk Server AI 部署手册

[给用户的提示词](../README.md#ai-deployment) · [English](AI_DEPLOYMENT_EN.md) · [官方发布页](https://github.com/kunkundi/crossdesk-server/releases)

**给执行部署的 AI**　先确认目标主机和现状，再选择一条部署路径。默认任务是安装信令服务与 Coturn，交付两端客户端可用的连接配置。没有目标主机执行权限时，给出适配该主机的命令，标记为「未执行」。

## 1. 确认目标和部署方式

只在用户指定的主机上执行。先从当前连接、主机和已授权的云配置获取信息，一次问清仍缺少的必要项。不要把本地开发机当成部署目标。不要让用户在聊天里提供密码、私钥或 TURN 密钥。

| 需要确认 | 判断与默认值 |
| --- | --- |
| 目标和范围 | 核对主机名、系统、架构、管理员权限及允许修改的网络规则。未授权的云安全组或路由器操作列为待办。 |
| 客户端地址 | `PUBLIC_IP` 是客户端可达的 IPv4，`LOCAL_IP` 是 Coturn 可以绑定的网卡 IPv4。公网 IP 直接在网卡上时两者可相同。NAT 后需核实入站映射，不能从出口 IP 推断。 |
| 证书 | 默认按 IP 自动签发。使用域名时，另记 `DOMAIN`，核对解析、证书链和私钥在服务器上的路径。域名部署仍需为 Coturn 确认两个 IP。 |
| 版本和后台 | 用户指定版本时沿用该版本，否则选官方稳定 Release。全新安装默认关闭管理后台。 |

检查已安装的服务、容器、计划任务、证书和数据库目录。**发现已有实例或上次安装残留时，跳到[已有部署与恢复](#existing)**。全新安装按下表选择。原生部署需单独配置 TURN，完成对应指南后直接进入[验收](#verify)。

| 环境 | 发布包与入口 | 默认信令端口 |
| --- | --- | --- |
| Linux amd64 / arm64，systemd、Docker Engine 和 Compose 插件 | `crossdesk-compose.zip`，执行下文第 2–4 步 | 9099/TCP |
| Linux amd64 / arm64，不使用 Docker | 按[原生指南](NATIVE.md)选择 `crossdesk_server-linux-amd64.zip` 或 `crossdesk_server-linux-arm64.zip`，准备服务账户、证书和 `/etc/crossdesk/server.env` 后执行 `python3 install-linux.py systemd --port 9090` | 9090/TCP |
| Windows x64 | 按 [Windows 指南](WINDOWS.md)完整解压 `crossdesk_server-windows-x64.zip`，在 `certs` 目录准备证书后执行 `.\Start-CrossDesk.exe 9090`，保留启动器进程 | 9090/TCP |

本手册使用含安装器的官方整包（自 `v1.1.48` 起）。更早版本按对应标签下的指南操作。单独收到本文件时，将 `https://raw.githubusercontent.com/kunkundi/crossdesk-server/<TAG>/docs/<FILE>` 中的占位符换为发布标签和关联文档名（如 `NATIVE.md`），读取同版本指南。

## 2. Linux Compose 预检

在目标服务器的独立 root Bash 会话中操作，后续命令沿用同一会话。先做只读检查。不要开启命令跟踪、输出完整环境变量或显示渲染后的 Compose 配置。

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

确认 Python ≥ 3.8、systemd 可用、Docker 指向本机且可访问，所需工具齐全。检查同名容器、服务、现有路径和端口占用。缺依赖时按系统和用户授权补齐。遇到冲突先查明归属，不停止其他业务。使用干净的会话，避免继承 `COMPOSE_FILE` 或与 `.env` 同名的环境变量。

Compose 使用宿主机网络。在宿主机防火墙、云安全组和 NAT 上逐一核对下表。按客户端需要的来源范围放行，保留 SSH 等原有规则。改端口时同步更新配置、映射和验收命令。

| 默认入站端口 | 配置 | 用途 |
| --- | --- | --- |
| 9099/TCP | `CROSSDESK_SERVER_PORT` | WSS 信令、HTTPS 状态接口 |
| 3478/TCP 和 UDP | `COTURN_PORT` | STUN / TURN |
| 50000–60000/UDP | `MIN_PORT` 至 `MAX_PORT` | TURN 中继，NAT 需逐端口同号映射 |

## 3. 下载并配置全新实例

将已核实的地址赋给 Bash 变量 `PUBLIC_IP`、`LOCAL_IP`，不要照抄示例 IP。仅使用域名时设置 `DOMAIN`。仅指定版本时设置 `TAG`（格式为 `vX.Y.Z`）。以下命令选定一次 Release，核对附件 SHA-256 和镜像标签。任一步失败都应先排查，禁止用 `latest` 镜像或其他版本的配置补缺。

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

使用发布包内的 `env.example`。以下命令只创建新文件，生成两个独立密钥，不回显密钥。不要对已有 `.env` 重跑，也不要用 `source .env` 加载配置。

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

在首次启动前处理适用的选项。

- **IP 证书**　保持 `/var/lib/crossdesk/certs/` 为空或不存在。启动时自动为 `EXTERNAL_IP` 签发证书。
- **域名证书**　先将包含该域名的 PEM 证书链和匹配的无口令 PEM 私钥分别安装为 `/var/lib/crossdesk/certs/api.crossdesk.cn_bundle.crt` 和 `/var/lib/crossdesk/certs/api.crossdesk.cn.key`，私钥权限设为 `0600`。记录证书续期后的替换和重启方式。
- **管理后台**　仅在用户要求时通过服务器上的密钥管理工具或受限编辑器同时设置 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD`。建议设置 `CROSSDESK_ADMIN_PORT=9100`、`CROSSDESK_ADMIN_BIND=127.0.0.1`，通过受限通道访问，勿对公网放行 9100。留空管理端口会与信令共用入口。见[独立管理端口](ADMIN.md#separate-port)。
- **自定义 TURN**　默认保持 `COTURN_PUBLIC_HOST` 和 `CROSSDESK_ICE_SERVERS` 为空。需要其他节点时见 [ICE 配置](DEPLOYMENT.md#ice)，显式 `[]` 会关闭 STUN / TURN 下发。

## 4. 启动并检查服务

```bash
docker compose --env-file .env config -q
docker compose --env-file .env config --services
python3 install-linux.py compose
docker compose ps -a --format 'table {{.Service}}\t{{.State}}\t{{.ExitCode}}'
systemctl is-active crossdesk-updater.service
systemctl is-enabled crossdesk-updater.service
```

安装器会拉取缺少的镜像、启动服务并注册宿主机升级程序。确认 `crossdesk-server` 和 `coturn` 持续运行，升级程序为 `active` 且 `enabled`。若服务列表包含 `crossdesk-init`，它应以退出码 0 结束。旧包没有此任务时按其自身配置检查。核实信令 TCP 和 Coturn TCP/UDP 监听，中继端口按会话分配。

<a id="verify"></a>

## 5. 分项验收

**本机 HTTPS**　在包含 `.env` 的部署目录执行以下检查。保留真实证书名称，将连接定向到回环地址，避免依赖 NAT 回流。域名分支使用系统受信任的 CA，私有 CA 需显式指定对应根证书。原生部署使用平台指南中的等效命令。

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

要求 TLS 验证成功、HTTP 200、JSON 中 `server_version` 与所选标签一致，且 `online_device_count` 是非负整数。不要用 `-k` 绕过证书检查。完成下列检查后直接进入第 7 步，遇到故障再查第 6 步。

| 验收项 | 通过条件 |
| --- | --- |
| 外部网络 | 从客户端所在网络请求同一个 `/stats`，去掉 `--connect-to`，按需使用客户端上的根证书路径。检查相同的状态码和版本。 |
| 证书与远控 | 自签模式仅分发 `api.crossdesk.cn_root.crt`，通过可信渠道核对 SHA-256 指纹后按[平台步骤](DEPLOYMENT.md#clients)导入信任库。两端在「设置 → 常规 → 自建服务配置」填写同一主机（不带协议、端口和路径），单独填写信令端口，启用并保存。用授权的两台设备建立会话，确认画面和输入正常。 |
| TURN 中继 | 在无法直连的网络组合下建立会话，检查所选 ICE 候选对中有 `relay` 或对应的中继流量记录。仅直连成功时标为「未验证」。 |
| 管理后台 | 启用后验证 HTTPS `/admin` 登录。使用独立端口时，信令端口的 `/admin` 应返回 404，`/stats` 仍返回 200。 |

<a id="existing"></a>

## 6. 已有部署与恢复

- **已有实例**　先核对原项目目录、版本、端口、挂载、覆盖文件和服务归属。用户仅要求部署且服务正常时，复用实例并执行验收。需要升级或迁移时，确认允许中断的时间，按[备份与迁移](OPERATIONS.md#备份与迁移)保存配置、证书和完整数据库，再按[升级指南](UPDATES.md)操作。回退使用原版本及升级前备份。
- **安装中断**　保留已有文件和密钥，从失败处继续。发现 `/var/lib/crossdesk-updater/transaction.json` 时先处理未完成的升级或恢复，勿删除事务文件。不要清空数据目录或重签证书来重试。
- **启动失败**　有初始化任务时查看 `docker compose logs --tail=50 crossdesk-init`。信令和 Coturn 查看 `/var/log/crossdesk/crossdesk-server_*.log` 和 `/var/log/crossdesk/coturn/turn_*.log`，升级程序查看 `journalctl -u crossdesk-updater -n 50 --no-pager`。只摘录脱敏错误。修复后先校验配置，再用 `docker compose up -d --no-build` 应用配置，若安装器未完成则补跑安装器并重新验收。
- **本机通过、外部失败**　核对 DNS、证书名称、信任链和入站映射。修改 IP 不会更新原证书，参考[换证步骤](DEPLOYMENT.md#certificate-rotation)。能登录但无法远控时检查 Coturn 绑定地址、公布地址、双协议端口及中继 UDP 范围。

## 7. 交付给用户

用用户的语言报告实际结果。缺少外部网络或测试设备时，给出具体的下一条验证命令或客户端操作。不要把未测试的项目标为通过。

```text
目标主机 / 部署方式 / 实际版本
客户端主机 / 信令端口 / 证书信任步骤及根证书指纹（如需）
后台状态及访问方式 / 安装目录 / 数据与日志目录
服务与升级程序 / 本机 HTTPS / 外网 HTTPS / 实际远控 / TURN / 后台登录
逐项标记 通过、失败、未验证或不适用，附简短证据
已变更的网络规则 / 未完成项、原因及下一步 / 备份位置（如有）
```
