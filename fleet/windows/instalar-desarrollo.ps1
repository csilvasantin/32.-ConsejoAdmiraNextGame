# Instala modo desarrollo (t1318u) en C:\ProgramData\AdmiraNeXT con copia de seguridad. -Deshacer restaura las copias.
param([switch]$Deshacer)
$d = 'C:\ProgramData\AdmiraNeXT'; $b = Join-Path $d 'backup'; $src = $PSScriptRoot
$f = 'admiranext-modo.ps1', 'modo-arranque.ps1', 'modo-trabajo-vigilar-player.ps1'
New-Item -ItemType Directory -Force $b | Out-Null
foreach ($n in $f) {
  $bk = Join-Path $b ($n + '.bak-20261211-desarrollo')
  if ($Deshacer) { if (Test-Path $bk) { Copy-Item $bk (Join-Path $d $n) -Force; "restaurado $n" } ; continue }
  if (-not (Test-Path $bk)) { Copy-Item (Join-Path $d $n) $bk -Force }
  Copy-Item (Join-Path $src $n) (Join-Path $d $n) -Force
  "$n $((Get-FileHash (Join-Path $d $n)).Hash.Substring(0,12))"
}
