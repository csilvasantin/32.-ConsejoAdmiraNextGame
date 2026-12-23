# AdmiraNeXT01-05 · Escucha del hackeo (Carlos t1320u, 11-12-2026).
#
# Cada equipo sabe solo su numero (COMPUTERNAME AdmiraNeXT0N) y escucha el lanzador del hackeo de Win95
# (/api/win95/hackeo) con SU llave de dispositivo, sin que nadie abra Win95, pulse Ctrl+F5 ni elija numero:
#   · latido cada ~10 s  -> el lanzador lo cuenta como «escuchando».
#   · «Lanzar en los 5» (activo y este PC en la lista) -> 1) pausa el player admira.tv por la cola normal de ordenes
#       (api.admira.store/locations/cmd, cmd «pause», pantalla admiranext0N-a; si el equipo no tiene player, se salta),
#       2) admiranext-modo.ps1 -Modo desarrollo -Hackeo: reparto de desarrollo y el codigo de SU proyecto
#       (Win95 /windows95/?pc=0N&abrir=hackeo&modo=pc) en el Chrome del centro de las ultrawide (01, 03, 05)
#       o a pantalla completa en el monitor derecho de 02 y 04.
#   · «Parar los 5» (o fin de la sesion) -> cierra SOLO la ventana del hackeo que abrio este modo, manda «play» al player
#       y vuelve al modo kiosko (player visible); sin player (04) vuelve a modo desarrollo normal.
# Nunca toca admira.exe, player.html, :8765, :4749, estado.json ni ADmira.lnk; no cierra el player ni cambia su configuracion.
# La llave se lee en local, solo viaja en el cuerpo de un POST a www.admira.live y la cookie vive solo en memoria. No se registra nada secreto.
# Log: C:\Users\Public\admiranext-hackeo-escucha.log   Estado: C:\ProgramData\AdmiraNeXT\hackeo-escucha.json
param([int]$Cada = 3, [switch]$UnaVez)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Dir = 'C:\ProgramData\AdmiraNeXT'
$Log = 'C:\Users\Public\admiranext-hackeo-escucha.log'
$EstadoF = Join-Path $Dir 'hackeo-escucha.json'
$Base = 'https://www.admira.live'
$mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXTHackeoEscucha')
if (-not $mutex.WaitOne(0)) { exit 0 }
$Pc = ''; if ($env:COMPUTERNAME -match 'ADMIRANEXT0?([1-5])$') { $Pc = '0' + $Matches[1] }
if (-not $Pc) { exit 0 }
$Pantalla = 'admiranext' + $Pc + '-a'
function L([string]$m) {
  try { if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 1MB) { Move-Item $Log "$Log.old" -Force }
    Add-Content -LiteralPath $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} PC={1} {2}" -f (Get-Date), $Pc, $m) -Encoding UTF8 } catch {}
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Web.Extensions
$Js = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$script:Cookie = ''
$script:CookieT = [datetime]::MinValue

function Http([string]$metodo, [string]$url, [string]$cuerpo = $null, [string]$tipo = 'application/json', [switch]$SinRedir) {
  $r = [Net.HttpWebRequest]::Create($url)
  $r.Method = $metodo; $r.Timeout = 8000; $r.ReadWriteTimeout = 8000; $r.UserAgent = 'admiranext-hackeo-escucha/1'
  $r.AllowAutoRedirect = -not $SinRedir
  if ($script:Cookie -and $url.StartsWith($Base)) { $r.Headers['Cookie'] = $script:Cookie }
  if ($cuerpo -ne $null -and $cuerpo -ne '') {
    $b = [Text.Encoding]::UTF8.GetBytes($cuerpo); $r.ContentType = $tipo; $r.ContentLength = $b.Length
    $s = $r.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close()
  }
  try { $resp = $r.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response; if (-not $resp) { return @{ st = 0 } } }
  $st = [int]$resp.StatusCode; $sc = $resp.Headers['Set-Cookie']
  $txt = ''; try { $sr = New-Object IO.StreamReader($resp.GetResponseStream()); $txt = $sr.ReadToEnd(); $sr.Close() } catch {}
  $resp.Close()
  return @{ st = $st; txt = $txt; setCookie = $sc }
}
function Entrar {
  $kf = Join-Path $Dir 'dispositivo.key'
  if (-not (Test-Path -LiteralPath $kf)) { L 'falta la llave de dispositivo: no se puede escuchar'; return $false }
  $k = ([IO.File]::ReadAllText($kf)).Trim()
  if ($k -notmatch '^[A-Za-z0-9_-]{32,200}$') { L 'llave de dispositivo con formato no valido'; return $false }
  $script:Cookie = ''
  $cuerpo = 'pc=' + $Pc + '&k=' + [Uri]::EscapeDataString($k) + '&a=' + [Uri]::EscapeDataString('/windows95/')
  $k = $null
  $r = Http 'POST' ($Base + '/puerta/dispositivo') $cuerpo 'application/x-www-form-urlencoded' -SinRedir
  $cuerpo = $null
  if ($r.setCookie -match '(__Host-admira_puerta=[^;,\s]+)') { $script:Cookie = $Matches[1]; $script:CookieT = Get-Date; L 'entrada con llave de dispositivo: ok'; return $true }
  L ("entrada con llave de dispositivo: fallo (HTTP " + $r.st + ')'); return $false
}
function Estado {
  if (-not $script:Cookie -or ((Get-Date) - $script:CookieT).TotalHours -gt 6) { if (-not (Entrar)) { return $null } }
  $r = Http 'GET' ($Base + '/api/win95/hackeo')
  if ($r.st -eq 401 -or $r.st -eq 403) { if (Entrar) { $r = Http 'GET' ($Base + '/api/win95/hackeo') } }
  if ($r.st -ne 200) { return $null }
  try { return $Js.DeserializeObject($r.txt) } catch { return $null }
}
function Latido { [void](Http 'POST' ($Base + '/api/win95/hackeo') ('{"accion":"latido","pc":"' + $Pc + '"}')) }
function TienePlayer { @(Get-Process -Name 'Admira Signage' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }).Count -gt 0 }
function OrdenPlayer([string]$cmd) {
  $ok = $false
  foreach ($h in 'https://api.admira.store/locations/cmd', 'https://brain.digitalavatar.ai/locations/cmd') {
    $r = Http 'POST' $h ('{"id":"' + $Pantalla + '","screen":"' + $Pantalla + '","cmd":"' + $cmd + '"}')
    if ($r.st -ge 200 -and $r.st -lt 300) { $ok = $true; break }
  }
  L ("player " + $cmd + " por la cola (" + $Pantalla + "): " + $(if ($ok) { 'encolada' } else { 'no se pudo encolar' }))
}
function Modo([string[]]$extra) {
  $ps = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
  # El script de modos de C:\ProgramData\AdmiraNeXT; si en este equipo aun no admite -Hackeo (p. ej. ficheros de otro administrador que
  # no se pueden sobrescribir sin elevar), se usa la copia que deja el instalador en C:\ProgramData\AdmiraNeXT\hackeo.
  $m = Join-Path $Dir 'admiranext-modo.ps1'
  if (-not (Select-String -LiteralPath $m -SimpleMatch '[switch]$Hackeo' -Quiet -ErrorAction SilentlyContinue)) { $m = Join-Path $Dir 'hackeo\admiranext-modo.ps1' }
  $a = @('-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', $m) + $extra + @('-Pc', $Pc)
  $p = Start-Process -FilePath $ps -ArgumentList $a -WindowStyle Hidden -PassThru
  if (-not $p.WaitForExit(200000)) { L ("modo " + ($extra -join ' ') + ': tarda mas de 200 s'); return }
  L ("modo " + ($extra -join ' ') + " exit=" + $p.ExitCode)
}
Add-Type -Namespace HackEsc -Name W -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
'@
function CerrarVentanaHackeo {
  $f = Join-Path $Dir ("backup\hackeo-ventana-$Pc.json")
  try {
    if (-not (Test-Path $f)) { return }
    $j = Get-Content $f -Raw | ConvertFrom-Json; $h = [IntPtr][int64]$j.hwnd
    $sb = New-Object Text.StringBuilder 256; [void][HackEsc.W]::GetWindowText($h, $sb, 256)
    $tit = $sb.ToString()
    if ([HackEsc.W]::IsWindow($h) -and ($tit -like '*Google Chrome' -or $tit -like '*AdmiraNeXT*' -or $tit -like '*Vuelta al 95*')) { [void][HackEsc.W]::PostMessage($h, 0x10, [IntPtr]::Zero, [IntPtr]::Zero); L 'ventana del hackeo cerrada' }
    Remove-Item $f -Force -ErrorAction SilentlyContinue
  } catch { L "cerrar ventana del hackeo: $_" }
}
function GuardaEstado($o) { try { [IO.File]::WriteAllText($EstadoF, ($o | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false)) } catch {} }
$st = @{ sesion = ''; dentro = $false; player = $false; fs = $false }
try { if (Test-Path $EstadoF) { $j = Get-Content $EstadoF -Raw | ConvertFrom-Json; $st.sesion = [string]$j.sesion; $st.dentro = [bool]$j.dentro; $st.player = [bool]$j.player; $st.fs = [bool]$j.fs } } catch {}
L "escucha iniciada pid=$PID dentro=$($st.dentro)"
$ultLatido = [datetime]::MinValue
while ($true) {
  try {
    if (((Get-Date) - $ultLatido).TotalSeconds -ge 10) { if ($script:Cookie -or (Entrar)) { Latido }; $ultLatido = Get-Date }
    $e = Estado
    if ($e) {
      $pcs = @($e['pcs']); $mio = [bool]$e['activo'] -and ($pcs -contains $Pc); $ses = [string]$e['sesion']
      $fs = [bool]$e['pantallaCompleta']; $vel = 1; try { if ([int]$e['velocidad'] -in 1,10,50,100,1000) { $vel = [int]$e['velocidad'] } } catch {}
      $cambioFs = ($st.dentro -and $st.sesion -eq $ses -and $st.fs -ne $fs)
      if ($mio -and (-not ($st.dentro -and $st.sesion -eq $ses) -or $cambioFs)) {
        if ($cambioFs) { L "hackeo cambia pantallaCompleta=$fs" } else {
          L "hackeo lanzado (sesion nueva, fs=$fs, vel=$vel): entra"
          $st.player = TienePlayer
          if ($st.player) { OrdenPlayer 'pause' } else { L 'sin player admira.tv en este equipo: no hay nada que pausar' }
        }
        $st.dentro = $true; $st.sesion = $ses; $st.fs = $fs; GuardaEstado $st
        $mArgs = @('-Modo', 'desarrollo', '-Hackeo', '-Velocidad', ([string]$vel))
        if ($fs) { $mArgs += '-PantallaCompleta' }
        Modo $mArgs
      } elseif (-not $mio -and $st.dentro) {
        L "hackeo parado: sale"
        CerrarVentanaHackeo
        if ($st.player -or (TienePlayer)) { OrdenPlayer 'play'; Modo @('-Modo', 'kiosko') } else { Modo @('-Modo', 'desarrollo') }
        $st.dentro = $false; GuardaEstado $st
      }
    }
  } catch { L "error: $($_.Exception.Message)" }
  if ($UnaVez) { break }
  Start-Sleep -Seconds $Cada
}
