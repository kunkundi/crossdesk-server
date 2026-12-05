param(
    [string]$Binary = "$PSScriptRoot/../build/windows/x64/release/crossdesk_server.exe",
    [string]$Output = "$PSScriptRoot/../build/crossdesk_server-windows-x64.zip"
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$stage = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid()))
try {
    $launcherBuild = Join-Path $stage 'launcher-build'
    python -c 'import win32api, win32job'
    if ($LASTEXITCODE) { throw 'Install pywin32 with the Python used for packaging' }
    python -m PyInstaller --noconfirm --onedir --name Start-CrossDesk --contents-directory updater-runtime `
        --distpath "$launcherBuild/dist" --workpath "$launcherBuild/work" --specpath "$launcherBuild" `
        "$root/updater/crossdesk-update.py"
    if ($LASTEXITCODE) { throw 'Unable to build the bundled update launcher' }
    Copy-Item -Path "$launcherBuild/dist/Start-CrossDesk/*" -Destination $stage -Recurse
    Remove-Item -LiteralPath $launcherBuild -Recurse -Force
    Copy-Item -LiteralPath $Binary -Destination "$stage/crossdesk_server.exe"
    Copy-Item -LiteralPath "$root/src/admin/web" -Destination "$stage/admin" -Recurse
    Copy-Item -LiteralPath "$root/updater/crossdesk-update.py", "$root/docker/generate_certs.sh", "$root/LICENSE", "$PSScriptRoot/turnserver.conf.example",
        "$root/docs/WINDOWS.md", "$root/docs/WINDOWS_EN.md" -Destination $stage
    Compress-Archive -Path "$stage/*" -DestinationPath $Output -Force
    Get-Item -LiteralPath $Output
} finally {
    Remove-Item -LiteralPath $stage -Recurse -Force
}
