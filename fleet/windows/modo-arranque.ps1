# Aplica el ultimo modo (kiosko o trabajo) al iniciar sesion.
# Por defecto, trabajo. Espera a monitores y ventanas (Carlos t494u).
# Nunca imprime secretos ni oculta el cursor.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$log = 'C:\Users\Public\admiranext-modo.log'
function W($s){ try { Add-Content $log ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $s) -Encoding UTF8 } catch {} }
W ('arranque user=' + $env:USERNAME + ' pc=' + $env:COMPUTERNAME)
$pc = ''
if ($env:COMPUTERNAME -match 'ADMIRANEXT0?([1-5])$') { $pc = '0' + $Matches[1] }
if (-not $pc) { W 'pc desconocido: no se aplica modo'; exit 0 }
# Espera a que el escritorio exista (explorer en la sesion).
for ($i = 0; $i -lt 40 -and -not (Get-Process explorer -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Seconds 1 }
Start-Sleep -Seconds 8
$modo = 'trabajo'
$cfg = 'C:\ProgramData\AdmiraNeXT\modo.json'
try {
  if (Test-Path $cfg) {
    $j = Get-Content $cfg -Raw | ConvertFrom-Json
    if ($j.ultimo -in 'kiosko','trabajo','desarrollo') { $modo = [string]$j.ultimo }
  }
} catch {}
$ps1 = 'C:\ProgramData\AdmiraNeXT\admiranext-modo.ps1'
if (-not (Test-Path $ps1)) { W 'falta admiranext-modo.ps1'; exit 1 }
W ("aplica modo=$modo pc=$pc")
& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $ps1 -Modo $modo -Pc $pc -EsperaArranque
W ("fin exit=$LASTEXITCODE")
if ($modo -eq 'trabajo') {   # desarrollo (t1318u) no lanza este vigilante: nunca toca admira.exe
  $vig = 'C:\ProgramData\AdmiraNeXT\modo-trabajo-vigilar-player.ps1'
  if (Test-Path $vig) {
    Start-Process -FilePath 'C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe' -WindowStyle Hidden -ArgumentList @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$vig) | Out-Null
    W 'vigila player 3 min'
  }
}
