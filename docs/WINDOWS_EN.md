# Deploy on Windows x64 without Docker

[中文](WINDOWS.md)

The Windows package provides WSS signaling, HTTPS stats and the admin dashboard. For direct peer connections, run `Start-CrossDesk.exe`. When clients need a relay, run native Coturn on the same Windows host or use an existing TURN endpoint.

Tested on Windows 11 x64. Compatibility with older Windows Server releases requires testing on the specific version.

## 1. Extract the package and install certificates

Use `crossdesk_server-windows-x64.zip` from a release that includes it, download the corresponding Windows CI artifact, or build it with the commands at the end of this guide. Open PowerShell in the directory containing the ZIP. Start with a **new, empty directory**. Restrict access before installing the private key, database and relay configuration. The example grants access to the current account, SYSTEM and local administrators.

```powershell
$dir = 'C:\CrossDeskServer'
New-Item -ItemType Directory -Path $dir -ErrorAction Stop | Out-Null
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls $dir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'
if ($LASTEXITCODE) { throw 'Failed to set directory permissions' }
Expand-Archive -LiteralPath .\crossdesk_server-windows-x64.zip -DestinationPath $dir
Set-Location $dir
```

Choose one certificate option.

- **Hostname.** Create a `certs` subdirectory. Install a PEM certificate chain covering the hostname as `certs\api.crossdesk.cn_bundle.crt` and its unencrypted PEM private key as `certs\api.crossdesk.cn.key`. These filenames are fixed.
- **IP address.** Replace the example IP below with the address clients will use. Run the bundled generator on a machine with Git for Windows. You can also generate the three files with Bash and OpenSSL on another machine and copy them into the server's `certs` directory. The server itself only needs the extracted package and certificates.

```powershell
$serverIP = '203.0.113.10'
if (Test-Path .\certs) { throw 'Keep existing certificates or use a new directory' }
& "$env:ProgramFiles\Git\bin\bash.exe" ./generate_certs.sh $serverIP certs
if ($LASTEXITCODE) { throw 'Certificate generation failed' }
```

Distribute only `api.crossdesk.cn_root.crt` to clients when using the generated CA. Install it in the trust store used by each client. On Windows, `certutil -user -addstore Root .\api.crossdesk.cn_root.crt` installs it for the current user. For clients running as a system service, use an administrator shell and omit `-user` to install it in the machine store.

## 2. Start and verify signaling

The bundled launcher starts signaling and the update worker under the current account and inherits its environment. Use **About → Server update** after configuring administrator credentials. Keep `Start-CrossDesk.exe` and `updater-runtime` in the installation directory.

To enable the dashboard, set both variables below in the same PowerShell window before starting the server, then visit `https://your-host:9090/admin`. The process reads its environment directly. To use a [separate admin port](ADMIN_EN.md#separate-port), also set `$env:CROSSDESK_ADMIN_PORT = '9100'` before startup. It binds to loopback by default.

```powershell
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = ([PSCredential]::new('admin', (Read-Host 'Admin password' -AsSecureString))).GetNetworkCredential().Password
```

```powershell
.\Start-CrossDesk.exe 9090
```

The default port is TCP 9090. The process reads `certs\` and `admin\` next to the executable and creates `db\crossdesk-server.db` and `logs\` there. Keep the console open. Press Ctrl+C for an orderly shutdown. Check from another PowerShell window. The following IP-certificate example connects over loopback and verifies TLS using the IP specified in the certificate. The generated private CA has no revocation service. The example lets Schannel continue when revocation information is unavailable and still verifies the chain and IP.

```powershell
Set-Location C:\CrossDeskServer
$serverIP = '203.0.113.10'
curl.exe --fail --retry 5 --retry-connrefused --ssl-revoke-best-effort --cacert .\certs\api.crossdesk.cn_root.crt --connect-to "${serverIP}:9090:127.0.0.1:9090" "https://${serverIP}:9090/stats"
```

For a publicly trusted hostname, open `https://your-hostname:9090/stats`. The JSON response includes `online_device_count`. Allow the signaling port through Windows Firewall and the cloud security group for the required client networks. On both clients, open **Settings → General → Self-Hosted Config**, enter the same host and port, enable the setting and save.

An existing Nginx endpoint can forward HTTPS and WebSocket Upgrade requests to the server. Set both clients to the proxy hostname and port. TCP 443 can serve WSS and the dashboard. Relay traffic uses the separate ports below.

## 3. Add Coturn for relayed connections

This example uses the official Coturn **4.19.2** x64 Windows build. Download the `coturn_msvc-v143-x64-OFF` artifact from the [tag's MSVC build](https://github.com/coturn/coturn/actions/runs/43912376384). Extract the enclosed `coturn_windows_msvc.zip` into `C:\CrossDeskServer\coturn`, keeping the DLLs in `bin`. If the artifact expires, use the [build commands for that tag](https://github.com/coturn/coturn/blob/4.19.2/.github/workflows/msvc.yml). If you already operate Coturn, skip local installation and set the signaling environment below.

For a new deployment, create a shared secret and a Coturn configuration in the restricted installation directory. Set `$publicIP` to the publicly reachable IPv4 address and `$localIP` to an IPv4 address on the server's network interface. The addresses coincide when the public IP is assigned directly to that interface.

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

For an existing installation, merge the `no-tcp-relay`, `no-multicast-peers` and `denied-peer-ip` rules from the updated `turnserver.conf.example` into the active `turnserver.conf`. Review any allow rules and restart Coturn. If you still use a legacy static account, revoke it, configure a shared secret using the template and restart both Coturn and signaling. Restarting Coturn interrupts active relay sessions.

Clients can still use TURN over TCP. The `external-ip` mapping automatically allows the local interface address. Use the firewall to prevent relayed traffic from reaching other UDP services on that address.

Leave Coturn running. In the **signaling server** window, press Ctrl+C to stop the original process. Set the variables below from the installation directory and restart. Both services use the same secret. Clients receive temporary credentials from the signaling server.

```powershell
$env:COTURN_PUBLIC_HOST = '203.0.113.10'
$env:COTURN_PORT = '3478'
$env:COTURN_AUTH_SECRET = ((Select-String '^static-auth-secret=(.+)$' .\turnserver.conf).Matches[0].Groups[1].Value)
.\Start-CrossDesk.exe 9090
```

Allow **3478/TCP, 3478/UDP and 50000–60000/UDP** to reach Coturn through the firewall, cloud security group and any NAT. Preserve each relay port number when mapping it. Connect clients on networks where direct connections are unavailable. A `relay` candidate in the selected WebRTC pair confirms that the session used TURN.

If Coturn reports bind error 10013 or cannot allocate relay ports, run `netsh interface ipv4 show excludedportrange protocol=udp` to inspect Windows port exclusions. Choose a relay range with enough available ports and update the firewall and NAT mappings to match.

## Unattended startup, upgrades and building from source

- For unattended startup, create an “At startup” task in Windows Task Scheduler under a dedicated account. Select “Run whether user is logged on or not” and disable the task's maximum runtime. Use `Start-CrossDesk.exe` as the program, the port as the argument and the installation directory as the working directory. Create a separate task for Coturn when needed and use the configuration directory as its working directory with arguments `-c turnserver.conf`. In testing, Coturn 4.19.2 fell back to its defaults when given a drive-letter configuration path. Set the required persistent environment variables for the run account, or load them in a startup script readable only by that account and administrators. Interactive PowerShell environment variables only apply to that shell and its children.
- Before upgrading, stop the instances and back up `db\`, `certs\` and the relay configuration. Replace the executable and matching `admin\` files, then check `logs\`, `/stats` and a client connection.
- For a source build, install the Visual Studio 2022 C++ toolchain, Windows SDK, Git and Xmake 3.1.1. Run the commands below from the repository root in PowerShell. The ZIP is written to `build\crossdesk_server-windows-x64.zip`.

```powershell
xmake f -p windows -a x64 -m release --runtimes=MT -y
xmake b -y crossdesk_server
python -m pip install pyinstaller==6.16.0 pywin32==311
.\windows\package.ps1
```
