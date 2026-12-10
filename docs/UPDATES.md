# 在管理后台升级 CrossDesk Server

[后台管理指南](ADMIN.md) · [English](#english)

在「关于 → 版本升级」中点击「检查更新」，查看目标版本，输入管理员密码并确认安装。下载在服务运行期间进行。切换版本时信令会中断，浏览器重新连接后需要再次登录。新版启动后，升级程序默认在 5 分钟内通过本机 HTTPS `/stats` 重试版本校验。确认目标版本后立即完成升级，超时则进入恢复流程。回滚启动旧版后也使用 5 分钟的校验窗口。可以关闭浏览器，稍后重新登录查看结果。

Compose 部署从 Docker 镜像仓库选择版本号最高的稳定标签 `vX.Y.Z`。Linux 和 Windows 原生部署从项目 GitHub Releases 获取最新稳定版，校验发布包的 SHA-256，并安装同版本的程序和页面。Coturn 单独维护。

### 标准部署

| 发布包 | 完成证书或环境配置后的启动命令 | 升级程序 |
| --- | --- | --- |
| [Docker Compose](DEPLOYMENT.md) 的 `crossdesk-compose.zip` | `sudo python3 install-linux.py compose` | 在宿主机注册 systemd 服务，由 Docker 使用已有镜像仓库或加速器拉取镜像 |
| [Linux 原生](NATIVE.md) ZIP | `sudo python3 install-linux.py systemd --port 9090` | 注册信令和升级两个 systemd 服务 |
| [Windows x64](WINDOWS.md) ZIP | `.\Start-CrossDesk.exe 9090` | 启动器使用内置运行时管理信令进程和升级，计划任务也可直接使用此入口 |

Linux 安装器使用实际数据目录里的证书核实本机信令端口。Windows 的备份和事务记录位于安装目录的 `updater-state`。在后台启用管理员登录后即可检查和确认升级。

### 已有部署

已启用升级服务的实例继续使用原服务。较早 Release（包括 `v1.1.47`）使用下方的手动配置。已有标准路径的 Linux 原生服务可用新包的安装器接入，端口填写现有信令端口；已有 Compose 项目需保留原来的 `.env`、数据挂载和覆盖文件，并按下文为旧基础配置加入 `compose.update.yaml`。Windows 从旧启动方式迁移时先停止原信令和旧升级任务，再在同一安装目录使用新包的启动器，保留原证书、数据库、端口和账户。

Compose 宿主机升级程序依次查询 Docker Engine 配置的 HTTPS 镜像加速器和 Docker Hub 的官方仓库 `crossdesk/crossdesk-server`。检查更新时只读取标签和多平台镜像清单。安装前重新核对版本、平台和 SHA-256，再由 Docker 按摘要拉取镜像，并将 `.env` 中的 `CROSSDESK_IMAGE` 固定为 `仓库:版本@sha256:摘要`。所用加速器需要支持匿名读取 Registry V2 标签和清单；版本和摘要以该仓库返回的信息为准。

## Linux 宿主机

需要 Python 3.8 或更高版本。以下命令以 root 执行。从所安装版本的 Release 下载 `crossdesk-update.py`，并将它放在仅宿主机管理员可修改的位置。

使用 `v1.1.47` 时，请下载该 Release 补发的 `crossdesk-update-release.py`，在下方安装命令中以它作为源文件。更新已安装的升级程序后，执行 `systemctl restart crossdesk-updater`。

```sh
install -D -m 0755 crossdesk-update.py /usr/local/libexec/crossdesk-update.py
install -d -m 0711 /var/lib/crossdesk-updater
install -d -m 0755 /var/lib/crossdesk-updater/control
```

**Docker Compose** 使用如下配置。

1. 将同一 Release 的 `compose.update.yaml` 放在部署目录的 `compose.yaml` 旁，在该目录的 `.env` 中设置 `COMPOSE_FILE=compose.yaml:compose.update.yaml`。若已有覆盖文件，将升级文件追加到现有文件列表。保留与运行容器一致的单行 `CROSSDESK_IMAGE` 配置，支持已有的固定版本 tag 和升级程序写入的带摘要版本。
2. 执行 `install -d -m 0700 /var/lib/crossdesk-updater/control/requests`。进入部署目录执行 `docker compose config -q && docker compose up -d --no-build crossdesk-server`。容器读取升级状态并写入请求目录，宿主机执行 Docker 操作。
3. 使用下面的 systemd 单元。将 `/opt/crossdesk` 换成包含该项目 `.env` 和 `compose.yaml` 的实际目录。服务需要访问该项目所用的本地 Docker Engine。升级会保留部署覆盖文件。带有基础配置的目标镜像从 `cn.crossdesk.server.compose-base64` 标签提供官方 `compose.yaml`，升级程序在上游配置变化时更新原版文件。旧镜像没有这个标签，升级时使用宿主机现有配置。若基础文件也有本地修改，将自定义项移入覆盖文件，并使用目标版本的官方基础文件后重试。

**Linux 原生 systemd** 使用[原生部署指南](NATIVE.md)的路径和 `crossdesk-server.service`。执行以下命令，在 `/etc/crossdesk/server.env` 中设置 `CROSSDESK_UPDATE_DIR=/var/lib/crossdesk-updater/control`，然后重启信令服务。

```sh
install -d -o root -g crossdesk -m 0770 /var/lib/crossdesk-updater/control/requests
systemctl restart crossdesk-server
```

将以下单元保存为 `/etc/systemd/system/crossdesk-updater.service`。示例是 Compose 部署。**原生部署**将 `compose --deployment /opt/crossdesk` 换成 `systemd`，将端口改成实际信令端口（原生默认 9090）。两种部署都需将 `203.0.113.10` 换成证书中的域名或 IP。使用受系统信任的公有 CA 时移除 `--ca-file`，自签部署填写本地根证书路径。

```ini
[Unit]
Description=CrossDesk admin update worker
After=network-online.target

[Service]
ExecStart=/usr/bin/python3 /usr/local/libexec/crossdesk-update.py compose --deployment /opt/crossdesk --state-dir /var/lib/crossdesk-updater --tls-name 203.0.113.10 --port 9099 --ca-file /var/lib/crossdesk/certs/api.crossdesk.cn_root.crt
Restart=on-failure
RestartSec=5
UMask=0022

[Install]
WantedBy=multi-user.target
```

```sh
systemctl daemon-reload
systemctl enable --now crossdesk-updater
systemctl status crossdesk-updater
```

## Windows 原生部署

安装 Python 3.8+，使用[Windows 部署指南](WINDOWS.md)的安装目录。将信令程序设置为名为 `CrossDesk Server` 的计划任务，操作直接启动安装目录的 `crossdesk_server.exe`，参数为信令端口，起始目录为安装目录。使用已有的同名任务时沿用其账号及配置。其他任务名称通过 `--task` 指定。从原先的交互式进程切换时先正常停止原进程，避免争用端口。

1. 在信令任务的持久环境中设置 `CROSSDESK_UPDATE_DIR=C:\ProgramData\CrossDeskUpdater\control`，保留已有的管理员账号及其他服务变量。确认任务重新启动后能访问后台。
2. 将同一 Release 的 `crossdesk-update.py` 放在 `C:\ProgramData\CrossDeskUpdater`。用 NTFS 权限将该目录（含备份）限制为部署账号及系统管理员可访问，以与信令任务相同的部署账号运行升级程序。该账号需要读写安装目录并能停止、启动该信令任务。
3. 在该账号的 PowerShell 中运行以下命令，先验证页面能够检查版本。按实际情况替换证书名、端口、安装目录和 CA 路径。

```powershell
python.exe C:\ProgramData\CrossDeskUpdater\crossdesk-update.py windows --deployment C:\CrossDeskServer --state-dir C:\ProgramData\CrossDeskUpdater --task "CrossDesk Server" --tls-name 203.0.113.10 --port 9090 --ca-file C:\CrossDeskServer\certs\api.crossdesk.cn_root.crt
```

常驻时先结束前台升级程序，再创建单独的“系统启动时”升级任务。操作指向部署账号安装的 `python.exe` 完整路径，参数从上例的脚本路径开始。为两个任务设置“无论用户是否登录都要运行”，关闭任务的运行时长限制。可将升级任务的输出重定向到受限目录以便排查。

## 备份和恢复

- 每次切换前在信令停止后备份整个 `db` 目录。原生部署还备份二进制和 `admin`，Compose 备份 `.env` 和 `compose.yaml`。证书、日志和中继不参与替换。请为升级包和数据库副本预留空间。
- 下载或校验失败会保留当前运行版本。切换或启动失败时，升级程序自动恢复原配置、程序和数据库并核对旧版本。新版本已尝试启动时，备份目录下的 `post-update-db` 保存回退前的数据库。升级程序异常退出后，下次启动会读取 `transaction.json` 继续恢复。
- 私有备份位于 `--state-dir` 下的 `backup-*`。按运维策略清理已确认成功且无需追溯的旧备份。Linux 可用 `journalctl -u crossdesk-updater` 查看具体错误。若页面提示需人工恢复，或信令无法启动，先检查宿主机日志和备份、修复磁盘或权限问题，再重启升级程序。人工恢复时先停止升级程序与信令服务，再用同一备份恢复配置／程序和数据库，核对原版本后归档该事务记录。

<a id="english"></a>

## Host updater setup

Install a release that includes the update API and its matching admin assets first. In **About → Server update**, check the latest stable release, enter the administrator password and confirm the restart. Sign in again after the service returns to see the verified result.

After the new server starts, the updater retries the local HTTPS `/stats` version check for up to 5 minutes by default. It completes the update as soon as the expected version responds and enters recovery if the check times out. The same 5-minute window applies after starting the old version during rollback.

With the bundled installers, prepare the deployment configuration and run `sudo python3 install-linux.py compose` for [Compose](DEPLOYMENT_EN.md) or `sudo python3 install-linux.py systemd --port 9090` for [native Linux](NATIVE_EN.md). Both install and enable the host updater. On [Windows](WINDOWS_EN.md), run `Start-CrossDesk.exe 9090` in the extracted directory. The launcher includes its runtime, supervises signaling and stores recovery data in `updater-state`. Use the same launcher for scheduled startup. Stop any old signaling process and updater task before migrating.

The Compose worker queries the Docker Engine's configured HTTPS mirrors in order, then Docker Hub for the official `crossdesk/crossdesk-server` repository. Checks read only tags and the multi-platform manifest for the highest stable `vX.Y.Z` tag. Before installation the worker verifies the version, platform and SHA-256 again. Docker pulls the confirmed manifest and the worker pins `CROSSDESK_IMAGE` as `repository:tag@sha256:digest`. Mirrors must support anonymous Registry V2 tag and manifest reads. The selected registry supplies both the version and digest. Native Linux and Windows deployments use GitHub Releases.

For `v1.1.47`, download the supplemental `crossdesk-update-release.py` asset and install it at the worker path shown above. Restart the worker after replacing it.

For older packages or a custom installation, use Python 3.8+ and the matching updater asset. Keep one worker per instance. The example unit above uses the documented deployment paths. Set `--tls-name` to a name or IP on the signaling certificate, `--port` to the signaling port, and `--ca-file` to the private CA if applicable. The worker verifies the local HTTPS endpoint over loopback.

- **Compose** — add the release’s `compose.update.yaml` to the project’s `COMPOSE_FILE` in `.env`, pin the running official image tag, create the host control directories as shown above and recreate the signaling service. Run the worker in `compose` mode with the project directory. The worker reads the official base file from the target image’s `cn.crossdesk.server.compose-base64` label. Older target images use the existing deployment configuration. Keep local Compose changes in override files. If the base changed both locally and upstream, move customizations into an override and use the target release’s base file before retrying.
- **Linux systemd** — use the paths in the [native deployment guide](NATIVE_EN.md), grant the `crossdesk` group write access to the requests directory and set `CROSSDESK_UPDATE_DIR=/var/lib/crossdesk-updater/control` in the signaling environment. Run the example unit with mode `systemd` and the native signaling port.
- **Windows** — schedule the signaling executable directly, set `CROSSDESK_UPDATE_DIR` to the control directory in the task's persistent environment, and run the Windows command above under the same deployment account. Use a separate startup task for the Python worker and restrict the state directory to the deployment account and administrators.

The worker backs up the stopped database and prior deployment files under `--state-dir/backup-*`, verifies the new running version and restores the backup if activation fails. A restarted worker recovers the outstanding transaction. Keep backups private, provide sufficient disk space and manage retention on the host. If automatic recovery fails, inspect the worker logs and the saved transaction on the host before retrying.
