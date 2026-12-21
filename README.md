# CrossDesk Server

为 [CrossDesk](https://github.com/kunkundi/crossdesk) 提供设备注册、在线状态、远程会话信令与临时 TURN 凭据，内置 Web 管理后台。信令使用 WSS，设备资料、在线状态与活动会话使用 SQLite 持久化。

[English](README_EN.md) · [下载发布包](https://github.com/kunkundi/crossdesk-server/releases) · [Docker 镜像](https://hub.docker.com/r/crossdesk/crossdesk-server/tags) · [客户端](https://github.com/kunkundi/crossdesk) · [Web 客户端](https://github.com/kunkundi/crossdesk-web-client)

[![Build](https://github.com/kunkundi/crossdesk-server/actions/workflows/build.yml/badge.svg)](https://github.com/kunkundi/crossdesk-server/actions/workflows/build.yml)
[![Release](https://img.shields.io/github/v/release/kunkundi/crossdesk-server)](https://github.com/kunkundi/crossdesk-server/releases)
[![Docker Pulls](https://img.shields.io/docker/pulls/crossdesk/crossdesk-server)](https://hub.docker.com/r/crossdesk/crossdesk-server)
[![License: LGPL v3](https://img.shields.io/badge/license-LGPL--3.0-blue)](LICENSE)

[用 AI 部署](#ai-deployment) · [选择部署方式](#deployment) · [Docker Compose 快速部署](#运行服务) · [连接客户端](#clients) · [管理后台与升级](#admin) · [状态接口](#stats) · [维护与排查](#operations) · [源码构建](#build)

<a id="ai-deployment"></a>

## 用 AI 部署

如果 AI 能读取本仓库，直接复制下面的提示词，替换方括号里的内容。否则，请把 [AI 部署手册](docs/AI_DEPLOYMENT.md) 作为附件或用 Raw 链接一起发给 AI。密码和私钥留在服务器上。

> 请按 `docs/AI_DEPLOYMENT.md` 在 [服务器名称或 SSH 别名] 部署 CrossDesk Server，客户端使用 [公网 IP 或域名] 连接。先检查已有服务和数据。全新安装优先用官方稳定版 Docker Compose，默认关闭管理后台。只问缺少且无法自动确认的信息。完成后给我客户端设置、证书信任步骤和各项验证结果，标明未验证的部分。

## 组件与能力

| 组件 | 职责 |
| --- | --- |
| CrossDesk Server | WSS 信令、设备身份与密码验证、在线状态、会话协调、临时 TURN 凭据 |
| Coturn | 在客户端无法直连时中继媒体与数据，可作为系统服务或独立容器运行 |
| SQLite | 保存设备记录、在线状态及活动会话信息 |
| Web 管理后台 | 在线与日活指标、客户端与会话管理，设备数据查询 / 导出 / 清理 |

客户端优先尝试 P2P 直连，必要时通过 TURN 中继。Compose 会一并启动 Coturn，原生部署可使用已有的 TURN 节点。

**远程开机**使用现有 WSS 服务。请先更新服务端，再更新桌面客户端。由目标局域网内的在线客户端发送唤醒包，无需新增监听端口或迁移数据库。代理须使用设备密钥登录。移动主控端可使用常驻设备 ID 登录，服务端和代理都要用代理授权的配对公钥校验唤醒签名。代理登记的授权仅保存在内存中，连接断开或租期到期后失效。

<a id="deployment"></a>
<a id="不用-docker-部署"></a>

## 选择部署方式

程序、后台页面和配置文件应取自同一版本。自 `v1.1.48` 起，使用下表中的官方安装包部署时会同时启用升级程序。已有 `v1.1.47` 部署可单独启用后台升级。[下载 v1.1.48](https://github.com/kunkundi/crossdesk-server/releases/tag/v1.1.48) · [已有部署启用升级](#admin)

| 环境 | 默认信令端口 | v1.1.48 官方安装包 | v1.1.47 |
| --- | --- | --- | --- |
| Docker Compose · Linux amd64 / arm64 | 9099/TCP | 解压 `crossdesk-compose.zip`。[启动步骤](#运行服务) | 下载 `compose.yaml` 和 `env.example`。[v1.1.47 指南](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/DEPLOYMENT.md) |
| Linux 原生 · amd64 / arm64 | 9090/TCP | 解压对应架构的 ZIP，准备服务账户和证书后运行 `sudo python3 install-linux.py systemd`。[Linux 指南](docs/NATIVE.md) | 安装对应架构的程序与后台页面，配置 systemd。[v1.1.47 指南](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/NATIVE.md) |
| Windows 原生 · x64 | 9090/TCP | 解压完整 ZIP，准备证书后运行 `.\Start-CrossDesk.exe 9090`。[Windows 指南](docs/WINDOWS.md) | 解压 Windows ZIP，准备证书后运行 `.\crossdesk_server.exe 9090`。[v1.1.47 指南](https://github.com/kunkundi/crossdesk-server/blob/v1.1.47/docs/WINDOWS.md) |

<a id="运行服务"></a>

## 使用 Docker Compose 快速部署

在装有 Docker Engine 和 Compose 插件的 Linux 宿主机上，将下载的文件放入独立的部署目录。使用整包安装器时还需 systemd 和 Python 3.8+，该目录应仅允许受信任的宿主机管理员写入。首次部署时，在该目录创建配置并生成两个密钥。

```sh
cp env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

启动前编辑 `.env`。已有部署沿用现有配置和密钥。

| 配置项 | 填写内容 |
| --- | --- |
| `CROSSDESK_IMAGE` | 保留发布配置中的固定版本标签。从源码部署时，将仓库示例中的 `latest` 改为目标版本。[源码配置示例](.env.example) |
| `EXTERNAL_IP`、`INTERNAL_IP` | 分别填写客户端可达的公网 IP 和 Coturn 可以绑定的本机 IP。 |
| `COTURN_AUTH_SECRET`、`COTURN_STATELESS_NONCE_SECRET` | 将上面生成的两个不同密钥分别填入。 |
| `ADMIN_USERNAME`、`ADMIN_PASSWORD` | 需要管理后台时同时设置，首次启动后即可登录。 |

按配置同时放通防火墙与云安全组：

| 默认端口 | 协议 | 服务 |
| --- | --- | --- |
| `9099` | TCP | WSS 信令、HTTPS 状态接口及后台 |
| `3478` | TCP / UDP | STUN / TURN |
| `50000`–`60000` | UDP | TURN 中继 |

**使用 v1.1.48 Compose 整包**，在解压目录执行以下命令。安装器会启动 Compose 服务，并将宿主机升级程序设为开机启动。

```sh
sudo python3 install-linux.py compose
```

**使用 v1.1.47 独立配置文件**，在部署目录执行以下命令。

```sh
sudo docker compose config -q
sudo docker compose pull
sudo docker compose up -d --no-build
```

启动后运行 `sudo docker compose ps` 查看容器状态。首次部署会创建数据库，并在缺少证书时生成 IP 证书。完成客户端证书信任后，用 HTTPS 状态接口和一次实际远控连接验证部署。[连接客户端](#clients) · [检查服务状态](#stats)

[完整部署指南](docs/DEPLOYMENT.md) · [自定义 ICE / TURN 节点](docs/DEPLOYMENT.md#ice)

<a id="clients"></a>
<a id="证书与客户端连接"></a>

## 证书与客户端

Compose 自动生成的证书适用于 `EXTERNAL_IP`。将本次部署的 `${CROSSDESK_DATA_DIR}/certs/api.crossdesk.cn_root.crt` 导入各客户端信任库。使用域名时需提供匹配的证书链和私钥。修改 `.env` 中的 IP 后，Compose 会继续使用已有证书。

桌面端打开 **设置 → 常规 → 自建服务配置**，填写主机和信令端口，确认返回后勾选启用并**保存**；两端必须使用同一服务器，TURN 地址由服务端下发。Web 的 WSS 地址与浏览器证书信任见 [Web 部署指南](https://github.com/kunkundi/crossdesk-web-client/blob/HEAD/docs/DEPLOYMENT.md#configuration)。

[证书文件、各系统信任命令与客户端配置](docs/DEPLOYMENT.md#clients)

### 远程电源转发

服务端在双方完成电源协议版本协商后自动转发 ID 电源请求，无需额外配置。局域网直连和唤醒代理独立工作。

双方需在同一服务完成设备签名登录。服务端校验目标的固定连接密码，首次操作时向主控返回已登录目标的公钥。主控自动签署绑定目标公钥的指令，服务端验签后转发，不把密码转发给目标。被控端须在本机开启远程关机和重启，并遵守已有的可信设备限制。服务端不排队等待离线设备，不提供后台批量广播。撤销被控端授权无法收回已提交给操作系统的请求。

<a id="admin"></a>

## 后台管理

配置管理员账号后，打开 `https://你的服务器:信令端口/admin`。默认端口为 Compose 的 `9099` 或原生部署的 `9090`。已运行的 Compose 实例修改账号后，执行 `sudo docker compose up -d --no-deps --no-build crossdesk-server` 使其生效。也可为后台配置独立监听端口。[独立管理端口](docs/ADMIN.md#separate-port)

升级程序就绪后，在 **关于 → 版本升级** 检查更新，输入管理员密码并确认安装。程序会备份数据库，切换版本时会短暂中断信令连接。使用 `v1.1.47` 部署且尚未启用此功能时，按指南使用该版本补发的 `crossdesk-update-release.py`。[v1.1.47 发布页](https://github.com/kunkundi/crossdesk-server/releases/tag/v1.1.47) · [升级配置与恢复](docs/UPDATES.md)

| 页面 | 用途 |
| --- | --- |
| 运行概览 | 电脑、移动端、Web 和 CLI 在线数，控制端日活，筛选客户端及断开活动会话 |
| [连接质量](docs/ADMIN.md#连接质量) | 按 PC、移动端和 Web 查看整体直连率、初始直连率、中继转直连率和线路上报率 |
| 服务器资源 | CPU、内存、网络流量和信令连接容量 |
| 数据管理 | 精确查询设备、导出 JSON 摘要、复核管理员密码后清理数据 |
| 风控管理 | 查看和管理密码认证限制 |
| 公告管理 | 编辑、发布和重新发布客户端公告 |
| 设置 | 刷新偏好、接入限额、认证队列、ICE/TURN 和后台会话 |
| 关于 | 查看运行版本、检查并安装更新、查看许可证和项目链接 |

统计口径、恢复逻辑、登录限制和数据操作范围见 [后台管理指南](docs/ADMIN.md)。断开远控会话不会让设备本身离线。

<a id="stats"></a>

## 检查服务状态

以下示例使用 Compose 的默认端口和数据目录。请按实际部署替换 IP、端口和根证书路径。

```sh
curl --fail --cacert /var/lib/crossdesk/certs/api.crossdesk.cn_root.crt \
  https://203.0.113.10:9099/stats
```

`/stats` 与 `/api/stats` 无需管理登录，提供汇总数据，不返回设备明细；[字段说明](docs/DEPLOYMENT.md#stats)。还需实际连接客户端，验证媒体与中继链路。

<a id="operations"></a>

## 日常维护

- Linux 默认数据与日志目录分别为 `/var/lib/crossdesk` 和 `/var/log/crossdesk`。Windows 的数据库与日志分别在安装目录的 `db` 和 `logs` 下。Compose 应用日志写入挂载目录。
- 升级前备份 `.env`、`compose.yaml`、证书与数据库。密码验证成功后会升级旧摘要，旧服务端无法验证升级后的记录，回滚需使用升级前备份。
- 按部署规模核对留存与容量。默认日志保留 185 天、离线设备 180 天后清理、信令连接上限 8,192；这些是配置默认值，不是吞吐保证。

[日志与升级](docs/OPERATIONS.md) · [认证、恢复、容量、留存与备份](docs/OPERATIONS.md#operations)

<a id="build"></a>

## 从源码构建

使用 Git、C++17 编译器与 Xmake；发布基线为 Ubuntu 22.04、amd64 / arm64。[构建指南](docs/DEPLOYMENT.md#build) 包含依赖安装、现有回归测试及镜像打包步骤；Dockerfile 用于打包已编译的二进制。

## 反馈与许可

[提交问题](https://github.com/kunkundi/crossdesk-server/issues)时请附上服务端 tag、两端客户端版本、部署方式及脱敏日志。CrossDesk Server 使用 [LGPL-3.0](LICENSE) 许可。
