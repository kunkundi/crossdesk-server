# Windows x64 无 Docker 部署

[English](WINDOWS_EN.md)

Windows 包含 WSS 信令、HTTPS 状态接口和管理后台。两端可以直连时运行 `Start-CrossDesk.exe`。需要中继时，可以在同一台 Windows 主机上运行原生 Coturn，也可以使用已有的 TURN 节点。

本次在 Windows 11 x64 上验证。旧版 Windows Server 的最低兼容版本仍需在对应系统上确认。

## 1. 解压并准备证书

使用带有 `crossdesk_server-windows-x64.zip` 的 Release、对应 Windows CI 构件，或按本文末尾从源码打包。在 PowerShell 中进入 ZIP 所在目录，以下示例使用一个**新的空目录**。先限制目录访问权限，服务器私钥、数据库和中继配置都会存放在这里。示例授权当前运行账户、SYSTEM 和本机管理员。

```powershell
$dir = 'C:\CrossDeskServer'
New-Item -ItemType Directory -Path $dir -ErrorAction Stop | Out-Null
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls $dir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'
if ($LASTEXITCODE) { throw 'Failed to set directory permissions' }
Expand-Archive -LiteralPath .\crossdesk_server-windows-x64.zip -DestinationPath $dir
Set-Location $dir
```

选择一种证书方式。

- **域名。** 创建 `certs` 子目录，把匹配信令域名的 PEM 证书链和无口令 PEM 私钥分别放到 `certs\api.crossdesk.cn_bundle.crt` 和 `certs\api.crossdesk.cn.key`。文件名固定，域名可以自选。
- **IP。** 把下面的 IP 换成两端实际访问的服务器地址。在装有 Git for Windows 的主机上运行随包提供的脚本。也可以在另一台机器上用 Bash 和 OpenSSL 生成后，将三个文件放到服务器的 `certs` 目录。正常运行服务只需要解压包和证书。

```powershell
$serverIP = '203.0.113.10'
if (Test-Path .\certs) { throw 'Keep existing certificates or use a new directory' }
& "$env:ProgramFiles\Git\bin\bash.exe" ./generate_certs.sh $serverIP certs
if ($LASTEXITCODE) { throw 'Certificate generation failed' }
```

使用自签证书时，只将 `api.crossdesk.cn_root.crt` 分发给客户端，在两端运行账户的信任库中导入。例如 Windows 当前用户可运行 `certutil -user -addstore Root .\api.crossdesk.cn_root.crt`。以系统服务身份连接的客户端需在管理员终端导入本机信任库（省略 `-user`）。

## 2. 启动并验证信令

发布包内的启动器使用当前账户和环境变量运行信令与升级程序。保留安装目录中的 `Start-CrossDesk.exe` 和 `updater-runtime`。配置管理员账号后，可在后台「关于 → 版本升级」检查并确认安装。

要启用后台，启动前在相同 PowerShell 窗口设置以下变量，启动后访问 `https://你的主机:9090/admin`。服务直接读取进程环境变量。如需[独立管理端口](ADMIN.md#separate-port)，可在启动前额外设置 `$env:CROSSDESK_ADMIN_PORT = '9100'`，默认仅监听回环地址。

```powershell
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = ([PSCredential]::new('admin', (Read-Host 'Admin password' -AsSecureString))).GetNetworkCredential().Password
```

```powershell
.\Start-CrossDesk.exe 9090
```

默认端口为 TCP 9090。程序总是在 exe 所在目录读取 `certs\` 和 `admin\`，并创建 `db\crossdesk-server.db` 和 `logs\`。保留这个窗口，用 Ctrl+C 正常停止。在另一个 PowerShell 窗口检查服务。以下 IP 证书示例使用 curl 的地址映射在本机验证 TLS，换成自己的证书 IP。生成的私有 CA 未提供吊销服务，示例允许 Schannel 在吊销信息不可用时继续，同时仍校验证书链和地址。

```powershell
Set-Location C:\CrossDeskServer
$serverIP = '203.0.113.10'
curl.exe --fail --retry 5 --retry-connrefused --ssl-revoke-best-effort --cacert .\certs\api.crossdesk.cn_root.crt --connect-to "${serverIP}:9090:127.0.0.1:9090" "https://${serverIP}:9090/stats"
```

使用受信任的域名证书时，可直接打开 `https://你的域名:9090/stats`。成功时返回包含 `online_device_count` 的 JSON。为需要访问的客户端放通 Windows 防火墙和云安全组的 TCP 9090。在控制端、被控端的 **设置 → 常规 → 自建服务配置** 中填写相同主机及端口，启用并保存。

已有 Nginx 时，可以把支持 WebSocket Upgrade 的 HTTPS 上游指向此服务，客户端填写代理的域名和端口。TCP 443 可承载 WSS 和后台，中继端口见下一节。

## 3. 两端无法直连时启用 Coturn

示例使用 Coturn **4.19.2** 的官方 Windows x64 包。在[该版本的 MSVC 构建](https://github.com/coturn/coturn/actions/runs/43912376384)中下载 `coturn_msvc-v143-x64-OFF`，解开其中的 `coturn_windows_msvc.zip` 到 `C:\CrossDeskServer\coturn`，保留 `bin` 内的 DLL。如构件过期，可参考[该 tag 的构建命令](https://github.com/coturn/coturn/blob/4.19.2/.github/workflows/msvc.yml)编译。已有独立 Coturn 时只需配置下面的信令环境变量。

首次部署，在受限的安装目录中生成共享密钥和 Coturn 配置。把 `$publicIP` 改成客户端可达的公网 IPv4，把 `$localIP` 改成本机网卡 IPv4。公网 IP 直接配在网卡上时，两者相同。

```powershell
Set-Location C:\CrossDeskServer
$publicIP = '203.0.113.10'
$localIP = '192.168.1.10'
if (Test-Path .\turnserver.conf) { throw 'Keep the existing TURN configuration and secret' }
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$secret = [BitConverter]::ToString($bytes).Replace('-', '')
$template = Get-Content .\turnserver.conf.example -Raw
$template.Replace('PUBLIC_IP', $publicIP).Replace('LOCAL_IP', $localIP).Replace('SHARED_SECRET', $secret) | Set-Content .\turnserver.conf -Encoding ascii
.\coturn\bin\turnserver.exe -c turnserver.conf
```

已有部署请将新版 `turnserver.conf.example` 中的 `no-tcp-relay`、`no-multicast-peers` 和 `denied-peer-ip` 规则合并到现用的 `turnserver.conf`，核查允许列表后重启 Coturn。若仍在使用旧版静态账号，先撤销该账号，按模板配置共享密钥，再重启 Coturn 和信令服务。重启会中断中继会话。

客户端仍可使用 TURN/TCP。`external-ip` 映射会自动放行本机网卡地址，请通过防火墙阻止中继访问该地址上的其他 UDP 服务。

保留 Coturn 窗口。在**信令服务**的 PowerShell 窗口按 Ctrl+C 停止原进程，在安装目录设置变量再启动。两个进程使用同一个共享密钥。客户机会从信令服务取得临时凭据。

```powershell
$env:COTURN_PUBLIC_HOST = '203.0.113.10'
$env:COTURN_PORT = '3478'
$env:COTURN_AUTH_SECRET = ((Select-String '^static-auth-secret=(.+)$' .\turnserver.conf).Matches[0].Groups[1].Value)
.\Start-CrossDesk.exe 9090
```

防火墙、安全组和 NAT 需允许 **3478/TCP、3478/UDP 和 50000–60000/UDP** 到达 Coturn，NAT 需保留中继端口号。在无法直连的两个网络间建立远控，WebRTC 所选候选对中出现 `relay` 可确认中继生效。

若 Coturn 日志出现绑定错误 10013 或无法分配中继端口，可用 `netsh interface ipv4 show excludedportrange protocol=udp` 检查 Windows 保留的端口。为 `min-port` 到 `max-port` 选择足够的可用端口，并同步调整防火墙和 NAT。

## 常驻、升级与源码构建

- 需要开机启动时，可在 Windows 任务计划程序中用专用账户创建“系统启动时”任务，选择“无论用户是否登录都要运行”，关闭任务的运行时长限制。程序填 `Start-CrossDesk.exe`，参数是端口，起始目录填安装目录。使用中继时为 Coturn 配置单独的任务，起始目录设为配置所在目录，参数用 `-c turnserver.conf`。Coturn 4.19.2 在测试中未识别带盘符的绝对配置路径，会回退到默认配置。为运行账户配置所需的持久环境变量，或用仅该账户和管理员可读的启动脚本设置变量。交互式 PowerShell 的 `$env:` 设置仅在该进程及其子进程中有效。
- 升级前停止实例，备份整个 `db\`、`certs\` 和中继配置，再替换 exe 和同版本的 `admin\`。检查 `logs\`、`/stats` 和一次客户端连接。
- 源码构建使用 Visual Studio 2022 C++ 工具链、Windows SDK、Git、Xmake 3.1.1。在仓库根目录的 PowerShell 运行以下命令。生成的压缩包位于 `build\crossdesk_server-windows-x64.zip`。

```powershell
xmake f -p windows -a x64 -m release --runtimes=MT -y
xmake b -y crossdesk_server
python -m pip install pyinstaller==6.16.0 pywin32==311
.\windows\package.ps1
```
