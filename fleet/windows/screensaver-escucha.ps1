# AdmiraNeXT01-05 · Agente del modo screensaver (Carlos, 31-12-2026 11:32).
#
# Cada equipo, con SU llave de dispositivo, pregunta a admira.live (/api/win95/screensaver?cola=1) cada pocos segundos:
#   · mostrar -> abre en Chrome (perfil propio chrome-screensaver) la pantalla del screensaver a pantalla completa
#                sobre todos los monitores del equipo, por encima del player (que sigue vivo debajo).
#                «Consejero»: un consejero distinto en cada equipo con su idea del día.
#   · cerrar  -> se pidió Modo kiosko / trabajo / desarrollo después: se cierra SOLO esa ventana de Chrome.
# Nunca cierra el player ni otras apps, nunca reinicia nada y nunca oculta el cursor del raton.
# Log: C:\Users\Public\admiranext-screensaver.log
param([int]$Cada = 4, [switch]$UnaVez)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Dir = 'C:\ProgramData\AdmiraNeXT'
$Log = 'C:\Users\Public\admiranext-screensaver.log'
$EstadoF = Join-Path $Dir 'screensaver-estado.json'
$Base = 'https://www.admira.live'
$Perfil = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\chrome-screensaver'
$mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXTScreensaver')
if (-not $mutex.WaitOne(0)) { exit 0 }
$Pc = ''; if ($env:COMPUTERNAME -match 'ADMIRANEXT0?([1-5])$') { $Pc = '0' + $Matches[1] }
if (-not $Pc) { exit 0 }
function L([string]$m) {
  try { if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 1MB) { Move-Item $Log "$Log.old" -Force }
    Add-Content -LiteralPath $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} PC={1} {2}" -f (Get-Date), $Pc, $m) -Encoding UTF8 } catch {}
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$script:Cookie = ''
$script:CookieT = [datetime]::MinValue
function Http([string]$metodo, [string]$ruta, [string]$cuerpo = $null, [string]$tipo = 'application/json') {
  $r = [Net.HttpWebRequest]::Create($Base + $ruta)
  $r.Method = $metodo; $r.Timeout = 8000; $r.ReadWriteTimeout = 8000; $r.UserAgent = 'admiranext-screensaver/1'
  $r.AllowAutoRedirect = $false
  if ($script:Cookie) { $r.Headers['Cookie'] = $script:Cookie }
  if ($cuerpo) { $b = [Text.Encoding]::UTF8.GetBytes($cuerpo); $r.ContentType = $tipo; $r.ContentLength = $b.Length; $s = $r.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close() }
  try { $resp = $r.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response; if (-not $resp) { return @{ st = 0 } } }
  $st = [int]$resp.StatusCode; $sc = $resp.Headers['Set-Cookie']
  $txt = ''; try { $sr = New-Object IO.StreamReader($resp.GetResponseStream()); $txt = $sr.ReadToEnd(); $sr.Close() } catch {}
  $resp.Close()
  return @{ st = $st; txt = $txt; setCookie = $sc }
}
function Entrar {
  try {
    $kf = Join-Path $Dir 'dispositivo.key'
    if (-not (Test-Path -LiteralPath $kf)) { L 'falta la llave de dispositivo'; return $false }
    $k = ([IO.File]::ReadAllText($kf)).Trim()
    if ($k -notmatch '^[A-Za-z0-9_-]{32,200}$') { return $false }
    $script:Cookie = ''
    $b = 'pc=' + $Pc + '&k=' + [Uri]::EscapeDataString($k) + '&a=' + [Uri]::EscapeDataString('/windows95/')
    $k = $null
    $r = Http 'POST' '/puerta/dispositivo' $b 'application/x-www-form-urlencoded'
    if ($r.setCookie -match '(__Host-admira_puerta=[^;,\s]+)') { $script:Cookie = $Matches[1]; $script:CookieT = Get-Date; return $true }
    L ("entrada con llave de dispositivo: fallo (HTTP " + $r.st + ')')
  } catch { L ('entrada: ' + $_.Exception.GetType().Name) }
  return $false
}
function Pedir([string]$m, [string]$ruta, $o = $null) {
  if (-not $script:Cookie -or ((Get-Date) - $script:CookieT).TotalHours -gt 6) { if (-not (Entrar)) { return $null } }
  $b = $null; if ($o -ne $null) { $b = ConvertTo-Json -InputObject $o -Compress -Depth 4 }
  $r = Http $m $ruta $b
  if ($r.st -eq 401 -or $r.st -eq 403) { if (Entrar) { $r = Http $m $ruta $b } }
  if ($r.st -ne 200) { return $null }
  try { return ($r.txt | ConvertFrom-Json) } catch { return $null }
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class SSWin {
  public delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  public static List<IntPtr> Ventanas(HashSet<uint> pids) {
    var r = new List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr l) { uint p; GetWindowThreadProcessId(h, out p); if (pids.Contains(p) && IsWindowVisible(h)) r.Add(h); return true; }, IntPtr.Zero);
    return r;
  }
}
'@
[void][SSWin]::SetProcessDPIAware()

function ProcesosSS {
  @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -and $_.CommandLine -notmatch '--type=' -and $_.CommandLine -match 'chrome-screensaver' })
}
function VentanasSS {
  $ps = @(ProcesosSS); if (-not $ps.Count) { return @() }
  $set = New-Object 'System.Collections.Generic.HashSet[uint32]'
  foreach ($p in $ps) { [void]$set.Add([uint32]$p.ProcessId) }
  # tambien los procesos hijos del perfil (la ventana puede pertenecer al proceso principal)
  foreach ($p in @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -match 'chrome-screensaver' })) { [void]$set.Add([uint32]$p.ProcessId) }
  return @([SSWin]::Ventanas($set))
}
function AreaTotal {
  # Pixeles fisicos (el proceso es DPI-aware): toda la superficie de monitores de ESTE equipo.
  $ss = @([System.Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Width -ge $_.Bounds.Height })   # los Philips verticales (opcionales) no se tapan
  if (-not $ss.Count) { $ss = @([System.Windows.Forms.Screen]::PrimaryScreen) }
  $l = ($ss | ForEach-Object { $_.Bounds.Left } | Measure-Object -Minimum).Minimum
  $t = ($ss | ForEach-Object { $_.Bounds.Top } | Measure-Object -Minimum).Minimum
  $r = ($ss | ForEach-Object { $_.Bounds.Right } | Measure-Object -Maximum).Maximum
  $b = ($ss | ForEach-Object { $_.Bounds.Bottom } | Measure-Object -Maximum).Maximum
  return @{ x = [int]$l; y = [int]$t; w = [int]($r - $l); h = [int]($b - $t) }
}
function Encima {
  $a = AreaTotal
  foreach ($h in @(VentanasSS)) {
    $st = [SSWin]::GetWindowLong($h, -16)
    $nuevo = $st -band (-bnot 0x00C00000) -band (-bnot 0x00040000)   # sin marco ni borde
    if ($nuevo -ne $st) { [void][SSWin]::SetWindowLong($h, -16, $nuevo) }
    [void][SSWin]::SetWindowPos($h, [IntPtr](-1), $a.x, $a.y, $a.w, $a.h, 0x0010 -bor 0x0020)   # HWND_TOPMOST, SWP_NOACTIVATE | SWP_FRAMECHANGED
  }
}
function Abrir([string]$url) {
  $chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  if (-not (Test-Path $chrome)) { $chrome = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe' }
  if (-not (Test-Path $chrome)) { return @{ ok = $false; detalle = 'Chrome no esta instalado' } }
  if (@(ProcesosSS).Count) { [void](Cerrar) }
  New-Item -ItemType Directory -Force -Path $Perfil | Out-Null
  $a = AreaTotal
  $ar = @("--user-data-dir=$Perfil", '--no-first-run', '--no-default-browser-check', '--disable-session-crash-bubble', '--noerrdialogs', '--disable-infobars',
          '--autoplay-policy=no-user-gesture-required', "--window-position=$($a.x),$($a.y)", "--window-size=$($a.w),$($a.h)", "--kiosk", $url)
  Start-Process -FilePath $chrome -ArgumentList $ar | Out-Null
  for ($i = 0; $i -lt 40 -and -not @(VentanasSS).Count; $i++) { Start-Sleep -Milliseconds 500 }
  if (-not @(VentanasSS).Count) { return @{ ok = $false; detalle = 'la ventana del screensaver no aparecio' } }
  for ($i = 0; $i -lt 3; $i++) { Encima; Start-Sleep -Milliseconds 400 }
  return @{ ok = $true; detalle = "screensaver en pantalla ($($a.w)x$($a.h))" }
}
function Cerrar {
  $hs = @(VentanasSS)
  foreach ($h in $hs) { [void][SSWin]::PostMessage($h, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) }
  for ($i = 0; $i -lt 10 -and @(ProcesosSS).Count; $i++) { Start-Sleep -Milliseconds 300 }
  if (@(ProcesosSS).Count) {
    Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -match 'chrome-screensaver' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -EA SilentlyContinue }
  }
  return -not @(ProcesosSS).Count
}

$mostrado = ''
try { if (Test-Path $EstadoF) { $j = Get-Content $EstadoF -Raw | ConvertFrom-Json; $mostrado = [string]$j.id; if ($mostrado -and -not @(ProcesosSS).Count) { $mostrado = '' } } } catch {}
function Guardar { try { [IO.File]::WriteAllText($EstadoF, (@{ id = $mostrado; t = (Get-Date).ToString('s') } | ConvertTo-Json -Compress)) } catch {} }
L "agente de screensaver iniciado pid=$PID"
$ultimoLatido = [datetime]::MinValue
while ($true) {
  try {
    if (((Get-Date) - $ultimoLatido).TotalSeconds -ge 60) { [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'latido' }); $ultimoLatido = Get-Date }
    $q = Pedir 'GET' '/api/win95/screensaver?cola=1'
    if ($q -and [string]$q.pc -eq $Pc -and $q.orden) {
      $o = $q.orden; $acc = [string]$o.accion; $id = [string]$o.id
      if ($acc -eq 'mostrar') {
        $abierto = @(VentanasSS).Count -gt 0
        if ($mostrado -ne $id -or -not $abierto) {
          $url = $Base + [string]$o.url
          $r = Abrir $url
          L ("mostrar " + $id + " saver=" + $o.saver + " ok=" + $r.ok + " " + $r.detalle)
          if ($r.ok) { $mostrado = $id; Guardar }
          $cuerpo = @{ tipo = $(if ($r.ok) { 'mostrado' } else { 'fallo' }); id = $id; detalle = [string]$r.detalle }
          if ($o.consejero) { $cuerpo.consejero = [string]$o.consejero }
          [void](Pedir 'POST' '/api/win95/screensaver' $cuerpo)
        } else { Encima }
      } elseif ($acc -eq 'cerrar') {
        if (@(ProcesosSS).Count -or $mostrado) {
          $ok = Cerrar
          L ("cerrar " + $id + " (" + $o.motivo + ") ok=" + $ok)
          $mostrado = ''; Guardar
        }
        if ($id) { [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'cerrado'; id = $id }) }
      } elseif ($mostrado -and @(VentanasSS).Count) { Encima }
    }
  } catch { L ('error: ' + $_.Exception.GetType().Name + ' ' + $_.Exception.Message) }
  if ($UnaVez) { break }
  # El player en kiosko se reafirma TOPMOST cada 2 s: mientras el screensaver esta abierto se vuelve a poner encima cada 0,5 s.
  $fin = (Get-Date).AddSeconds($Cada)
  while ((Get-Date) -lt $fin) {
    Start-Sleep -Milliseconds 500
    try { if ($mostrado -and @(VentanasSS).Count) { Encima } } catch {}
  }
}
