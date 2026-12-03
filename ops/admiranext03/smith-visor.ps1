# smith-visor.ps1 · terminal de SOLO LECTURA con la CLI de Smith (sesion tmux smith-win95 del MacBookPro16).
# La lanza encargo-smith.ps1 dentro de Windows Terminal. Clave restringida (solo ver / encargo / estado). Sin claves en pantalla.
$d = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\smith'
$host.UI.RawUI.WindowTitle = 'Smith - CLI (solo lectura) - AdmiraNeXT03'
$env:TERM = 'xterm-256color'
$o = @('-t', '-i', (Join-Path $d 'id_ed25519'), '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'StrictHostKeyChecking=accept-new', '-o', ('UserKnownHostsFile=' + (Join-Path $d 'known_hosts')), '-o', 'LogLevel=ERROR', '-o', 'ServerAliveInterval=15')
while ($true) {
  & ssh @o csilvasantin@macbook-pro-16 ver
  Write-Host ''
  Write-Host 'Smith · CLI: enlace caido, reintentando en 3 s...' -ForegroundColor Yellow
  Start-Sleep -Seconds 3
}
