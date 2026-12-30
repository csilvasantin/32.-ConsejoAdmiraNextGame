# Quita la ocultacion del cursor del preload de Admira Signage y del CSS del player clasico.
# El archivo asar se modifica conservando su longitud. Hace falta recargar el player para aplicarlo.
$ErrorActionPreference='Stop'
$latin=[Text.Encoding]::GetEncoding(28591)
$stamp=Get-Date -Format 'yyyyMMdd-HHmmss'
$asar="$env:LOCALAPPDATA\Programs\Admira Signage\resources\app.asar"
if(Test-Path $asar){
 $bytes=[IO.File]::ReadAllBytes($asar)
 $t=$latin.GetString($bytes)
 $old1='html.admira-idle, html.admira-idle * { cursor: none !important; }'
 $new1='html.admira-idle, html.admira-idle * { cursor: auto !important; }'
 $old2="function goIdle() { document.documentElement.classList.add('admira-idle'); }"
 $new2="function goIdle() { /* cursor siempre visible */ }".PadRight($old2.Length)
 if($t.Contains($old1) -or $t.Contains($old2)){
   Copy-Item $asar "$asar.bak-$stamp-cursor" -Force
   $t=$t.Replace($old1,$new1).Replace($old2,$new2)
   [IO.File]::WriteAllBytes($asar,$latin.GetBytes($t))
   "corregido $asar"
 }
}
foreach($name in 'player.css','webplayer.css'){
 $c="C:\admira\app\style\$name"
 if(Test-Path $c){
  $t=$latin.GetString([IO.File]::ReadAllBytes($c))
  if($t -match 'cursor\s*:\s*none'){
   Copy-Item $c "$c.bak-$stamp-cursor" -Force
   $t=[regex]::Replace($t,'cursor\s*:\s*none','cursor: auto','IgnoreCase')
   [IO.File]::WriteAllBytes($c,$latin.GetBytes($t))
   "corregido $c"
  }
 }
}
