param(
    [string]$Binary = "$PSScriptRoot/../build/windows/x64/release/crossdesk_server.exe",
    [string]$Output = "$PSScriptRoot/../build/crossdesk_server-windows-x64.zip"
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$stage = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid()))
try {
    Copy-Item -LiteralPath $Binary -Destination "$stage/crossdesk_server.exe"
    Copy-Item -LiteralPath "$root/src/admin/web" -Destination "$stage/admin" -Recurse
    Copy-Item -LiteralPath "$root/docker/generate_certs.sh", "$root/LICENSE", "$PSScriptRoot/turnserver.conf.example",
        "$root/docs/WINDOWS.md", "$root/docs/WINDOWS_EN.md" -Destination $stage
    Compress-Archive -Path "$stage/*" -DestinationPath $Output -Force
    Get-Item -LiteralPath $Output
} finally {
    Remove-Item -LiteralPath $stage -Recurse -Force
}
