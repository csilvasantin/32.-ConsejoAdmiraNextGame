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
    if ([SSPrev]::IsIconic($h)) { [void][SSPrev]::ShowWindow($h, 4) }   # si algo lo minimizo, vuelve a verse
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


# --- Exclusión mutua con lo que hubiera antes en pantalla (Carlos, 31-12-2026 11:57 y 11:58) ---
# Al abrir el screensaver se apunta lo que había encima en cada monitor que cubre (player admira.tv, juego, otra app),
# se escribe la señal C:\ProgramData\AdmiraNeXT\screensaver-activo.json (los vigilantes del player la respetan y se apartan)
# y se aparta (minimiza, sin cerrar) ese contenido previo. Al cerrar el screensaver se devuelve exactamente ese contenido
# como estaba (visible y, si lo era, siempre encima). Si mientras está abierto aparece algo nuevo en esos monitores
# (o vuelve lo apartado), se cierra el screensaver y se deja lo nuevo; lo apartado vuelve por detrás.
$FlagF = Join-Path $Dir 'screensaver-activo.json'
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class SSPrev {
  public delegate bool EP(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public static bool Cloaked(IntPtr h) { int v = 0; try { DwmGetWindowAttribute(h, 14, out v, 4); } catch {} return v != 0; }
  public static string Txt(IntPtr h) { var sb = new StringBuilder(256); GetWindowText(h, sb, 256); return sb.ToString(); }
  public static string Cls(IntPtr h) { var sb = new StringBuilder(256); GetClassName(h, sb, 256); return sb.ToString(); }
  public static List<IntPtr> Orden() { var r = new List<IntPtr>(); EnumWindows(delegate(IntPtr h, IntPtr l) { r.Add(h); return true; }, IntPtr.Zero); return r; }
}
'@
$ClsSistema = @('Progman','WorkerW','Shell_TrayWnd','Shell_SecondaryTrayWnd','Windows.UI.Core.CoreWindow','ForegroundStaging','XamlExplorerHostIslandWindow','tooltips_class32','SysShadow','DummyDWMListenerWindow','EdgeUiInputTopWndClass','NotifyIconOverflowWindow','TaskListThumbnailWnd','MultitaskingViewFrame','Xaml_WindowedPopupClass')
function MonitoresCubiertos {
  $ss = @([System.Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Width -ge $_.Bounds.Height })
  if (-not $ss.Count) { $ss = @([System.Windows.Forms.Screen]::PrimaryScreen) }
  return $ss
}
function VentanasUtiles {
  $out = @()
  foreach ($h in [SSPrev]::Orden()) {
    if (-not [SSPrev]::IsWindowVisible($h)) { continue }
    $cls = [SSPrev]::Cls($h); if ($ClsSistema -contains $cls) { continue }
    if ([SSPrev]::Cloaked($h)) { continue }
    $ex = [SSPrev]::GetWindowLong($h, -20); if (($ex -band 0x80) -ne 0) { continue }   # WS_EX_TOOLWINDOW
    $r = New-Object SSPrev+RECT; [void][SSPrev]::GetWindowRect($h, [ref]$r)
    if (($r.R - $r.L) -lt 200 -or ($r.B - $r.T) -lt 150) { continue }
    $wp = [uint32]0; [void][SSPrev]::GetWindowThreadProcessId($h, [ref]$wp)
    $pn = ''; try { $pn = (Get-Process -Id $wp -EA Stop).ProcessName } catch {}
    $out += [pscustomobject]@{ H = $h; Hwnd = $h.ToInt64(); Pid = [int]$wp; Proc = $pn; Cls = $cls; Titulo = [SSPrev]::Txt($h); L = $r.L; T = $r.T; R = $r.R; B = $r.B; Min = [SSPrev]::IsIconic($h); Top = (($ex -band 8) -ne 0) }
  }
  return $out
}
function Solapa($v, $b) { return ([Math]::Min($v.R, $b.Right) - [Math]::Max($v.L, $b.Left)) -gt 0 -and ([Math]::Min($v.B, $b.Bottom) - [Math]::Max($v.T, $b.Top)) -gt 0 }
function Cubre($v, $b) {
  $iw = [Math]::Min($v.R, $b.Right) - [Math]::Max($v.L, $b.Left); $ih = [Math]::Min($v.B, $b.Bottom) - [Math]::Max($v.T, $b.Top)
  return ($iw -gt $b.Width * 0.5 -and $ih -gt $b.Height * 0.5)
}
function PidsSS { $s = @{}; foreach ($p in @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -match 'chrome-screensaver' })) { $s[[int]$p.ProcessId] = 1 }; return $s }
function EsSS($v, $pids) { return ($pids.ContainsKey([int]$v.Pid) -or $v.Titulo -match 'Screensaver') }

# Foto de lo que hay en pantalla: por cada monitor cubierto, la primera ventana (orden Z) no minimizada que lo cubre.
function FotoPrevia {
  $pids = PidsSS; $prev = @(); $base = @(); $vistos = @{}
  $vs = @(VentanasUtiles | Where-Object { -not (EsSS $_ $pids) })
  foreach ($v in $vs) { $base += $v.Hwnd }
  foreach ($m in @(MonitoresCubiertos)) {
    $b = $m.Bounds
    # solo la ventana que esta de verdad encima en ese monitor (la primera en orden Z que lo cubre), no las de detras
    foreach ($top in @($vs | Where-Object { -not $_.Min -and (Cubre $_ $b) } | Select-Object -First 1)) {
    if ($top -and -not $vistos.ContainsKey($top.Hwnd)) {
      $vistos[$top.Hwnd] = 1
      $prev += [pscustomobject]@{ hwnd = $top.Hwnd; pid = $top.Pid; proc = $top.Proc; titulo = $top.Titulo; topmost = [bool]$top.Top; monitor = $m.DeviceName; l = $top.L; t = $top.T; r = $top.R; b = $top.B; apartado = $false }
    }
    }
  }
  return @{ previo = $prev; base = $base }
}
function LeerFlag { try { if (Test-Path -LiteralPath $FlagF) { return ([IO.File]::ReadAllText($FlagF, [Text.Encoding]::UTF8) | ConvertFrom-Json) } } catch {}; return $null }
function EscribirFlag($f) { try { $f.latido = (Get-Date).ToString('s'); [IO.File]::WriteAllText($FlagF, ($f | ConvertTo-Json -Depth 6 -Compress), (New-Object Text.UTF8Encoding $false)) } catch { L ('flag: ' + $_.Exception.Message) } }
function AreaFlag {
  $a = AreaTotal
  return @{ x = $a.x; y = $a.y; w = $a.w; h = $a.h; monitores = @(MonitoresCubiertos | ForEach-Object { @{ l = $_.Bounds.Left; t = $_.Bounds.Top; r = $_.Bounds.Right; b = $_.Bounds.Bottom } }) }
}
function ActivarExclusion([string]$id) {
  $f = LeerFlag
  if ($f -and $f.activo -and [string]$f.id -eq $id) { EscribirFlag $f; return }   # ya apuntado (reinicio del agente)
  $foto = FotoPrevia
  $f = [pscustomobject]@{ activo = $true; id = $id; desde = (Get-Date).ToString('s'); latido = ''; area = (AreaFlag); previo = @($foto.previo); base = @($foto.base); cerradoPor = '' }
  EscribirFlag $f
  foreach ($p in @($f.previo)) {
    $h = [IntPtr][int64]$p.hwnd
    if ([SSPrev]::IsWindow($h) -and -not [SSPrev]::IsIconic($h)) { [void][SSPrev]::ShowWindow($h, 7); $p.apartado = $true }   # SW_SHOWMINNOACTIVE
  }
  EscribirFlag $f
  L ("exclusion activa " + $id + " · antes en pantalla: " + ((@($f.previo) | ForEach-Object { $_.proc + " '" + $_.titulo + "'" + $(if ($_.topmost) { ' (siempre encima)' } else { '' }) }) -join '; '))
}
function LatidoFlag { $f = LeerFlag; if ($f -and $f.activo) { EscribirFlag $f } }
function HwndNuevo($v, $f) {
  foreach ($b in @($f.base)) { if ([int64]$b -eq [int64]$v.Hwnd) { return $false } }
  return $true
}
# ¿Ha aparecido algo nuevo (o ha vuelto lo apartado) en los monitores cubiertos?
function AlgoLanzado {
  $f = LeerFlag; if (-not $f -or -not $f.activo) { return $null }
  foreach ($p in @($f.previo)) {
    $h = [IntPtr][int64]$p.hwnd
    if ($p.apartado -and [SSPrev]::IsWindow($h) -and [SSPrev]::IsWindowVisible($h) -and -not [SSPrev]::IsIconic($h)) { return @{ motivo = 'vuelve lo anterior'; hwnd = $h; proc = $p.proc } }
  }
  $pids = PidsSS
  foreach ($v in @(VentanasUtiles)) {
    if ($v.Min -or (EsSS $v $pids)) { continue }
    if (-not (HwndNuevo $v $f)) { continue }
    $enCubierto = $false
    foreach ($m in @(MonitoresCubiertos)) { if (Cubre $v $m.Bounds) { $enCubierto = $true } }
    if ($enCubierto) { return @{ motivo = 'algo nuevo en pantalla'; hwnd = $v.H; proc = $v.Proc; titulo = $v.Titulo } }
  }
  return $null
}
function MantenerApartado {
  # Desactivado: al apartar lo de encima, lo de detras pasa a ser la primera ventana visible y no debe minimizarse.
  return
  # Mientras el screensaver esta activo, aparta solo la ventana que quede encima de un monitor cubierto, si ya estaba (en la foto inicial)
  # en los monitores cubiertos y no estuviera apuntada (p. ej. un segundo player). Lo nuevo (no estaba en la foto) cierra el screensaver.
  $f = LeerFlag; if (-not $f -or -not $f.activo) { return }
  $pids = PidsSS; $cambio = $false
  $ya = @{}; foreach ($p in @($f.previo)) { $ya[[int64]$p.hwnd] = 1 }
  foreach ($v in @(VentanasUtiles)) {
    if ($v.Min -or (EsSS $v $pids)) { continue }
    if (HwndNuevo $v $f) { continue }
    if ($ya.ContainsKey([int64]$v.Hwnd)) { continue }
    $mon = $null
    foreach ($m in @(MonitoresCubiertos)) {
      $arriba = @(VentanasUtiles | Where-Object { -not $_.Min -and -not (EsSS $_ $pids) -and (Cubre $_ $m.Bounds) } | Select-Object -First 1)
      if ($arriba.Count -and [int64]$arriba[0].Hwnd -eq [int64]$v.Hwnd) { $mon = $m.DeviceName }
    }
    if (-not $mon) { continue }
    [void][SSPrev]::ShowWindow($v.H, 7)
    $f.previo = @($f.previo) + @([pscustomobject]@{ hwnd = $v.Hwnd; pid = $v.Pid; proc = $v.Proc; titulo = $v.Titulo; topmost = [bool]$v.Top; monitor = $mon; l = $v.L; t = $v.T; r = $v.R; b = $v.B; apartado = $true })
    $cambio = $true
    L ('apartado tambien: ' + $v.Proc + " '" + $v.Titulo + "'")
  }
  if ($cambio) { EscribirFlag $f }
}
function RestaurarPrevio($nuevo) {
  $f = LeerFlag
  if ($f) {
    foreach ($p in @($f.previo)) {
      $h = [IntPtr][int64]$p.hwnd
      if (-not [SSPrev]::IsWindow($h)) { continue }
      $wp = [uint32]0; [void][SSPrev]::GetWindowThreadProcessId($h, [ref]$wp); if ([int]$wp -ne [int]$p.pid) { continue }
      if ($p.apartado -and [SSPrev]::IsIconic($h)) { [void][SSPrev]::ShowWindow($h, 4) }   # SW_SHOWNOACTIVATE
      if ($nuevo) {
        if ($p.topmost) { [void][SSPrev]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, 0x0013) }   # no tapar lo nuevo
      } elseif ($p.topmost) { [void][SSPrev]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, 0x0013) }
      else { [void][SSPrev]::SetWindowPos($h, [IntPtr]0, 0, 0, 0, 0, 0x0013) }
    }
    if ($nuevo -and $nuevo.hwnd) { [void][SSPrev]::SetWindowPos([IntPtr]$nuevo.hwnd, [IntPtr]0, 0, 0, 0, 0, 0x0013) }
    L ("exclusion terminada · devuelto: " + ((@($f.previo) | ForEach-Object { $_.proc + " '" + $_.titulo + "'" }) -join '; ') + $(if ($nuevo) { ' · por detrás de ' + $nuevo.proc + ' (' + $nuevo.motivo + ')' } else { '' }))
  }
  Remove-Item -LiteralPath $FlagF -Force -EA 0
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
        if ($script:cerradoLocal -and $script:cerradoLocal -eq $id) {
          # cerrado porque se lanzó otra cosa en esa pantalla: no se vuelve a abrir con la misma orden
        } elseif ($mostrado -ne $id -or -not $abierto) {
          $url = $Base + [string]$o.url
          if (-not @(VentanasSS).Count) { ActivarExclusion $id }
          $r = Abrir $url
          if (-not $r.ok) { RestaurarPrevio $null }
          L ("mostrar " + $id + " saver=" + $o.saver + " ok=" + $r.ok + " " + $r.detalle)
          if ($r.ok) { $mostrado = $id; Guardar }
          $cuerpo = @{ tipo = $(if ($r.ok) { 'mostrado' } else { 'fallo' }); id = $id; detalle = [string]$r.detalle }
          if ($o.consejero) { $cuerpo.consejero = [string]$o.consejero }
          [void](Pedir 'POST' '/api/win95/screensaver' $cuerpo)
        } else {
          if (-not (LeerFlag)) { ActivarExclusion $id }
          $nuevo = AlgoLanzado
          if ($nuevo) {
            $ok = Cerrar
            L ("cerrar " + $id + " (" + $nuevo.motivo + ": " + $nuevo.proc + ") ok=" + $ok)
            RestaurarPrevio $nuevo
            $mostrado = ''; Guardar; $script:cerradoLocal = $id
            [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'cerrado'; id = $id })
          } else { MantenerApartado; LatidoFlag; Encima }
        }
      } elseif ($acc -eq 'cerrar') {
        if (@(ProcesosSS).Count -or $mostrado) {
          $ok = Cerrar
          L ("cerrar " + $id + " (" + $o.motivo + ") ok=" + $ok)
          $mostrado = ''; Guardar
        }
        if (LeerFlag) { RestaurarPrevio $null }
        if ($id) { [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'cerrado'; id = $id }) }
      } elseif ($mostrado -and @(VentanasSS).Count) {
        $nuevo = AlgoLanzado
        if ($nuevo) { $ok = Cerrar; L ("cerrar " + $mostrado + " (" + $nuevo.motivo + ") ok=" + $ok); RestaurarPrevio $nuevo; $mostrado = ''; Guardar }
        else { MantenerApartado; LatidoFlag; Encima }
      } elseif (-not @(VentanasSS).Count -and (LeerFlag) -and -not $mostrado) { RestaurarPrevio $null }
    }
  } catch { L ('error: ' + $_.Exception.GetType().Name + ' ' + $_.Exception.Message) }
  if ($UnaVez) { break }
  # El player en kiosko se reafirma TOPMOST cada 2 s: mientras el screensaver esta abierto se vuelve a poner encima cada 0,5 s.
  $fin = (Get-Date).AddSeconds($Cada)
  while ((Get-Date) -lt $fin) {
    Start-Sleep -Milliseconds 500
    try {
      if ($mostrado -and @(VentanasSS).Count) {
        $nuevo = AlgoLanzado
        if ($nuevo) { $ok = Cerrar; L ("cerrar " + $mostrado + " (" + $nuevo.motivo + ": " + $nuevo.proc + ") ok=" + $ok); RestaurarPrevio $nuevo; $script:cerradoLocal = $mostrado; [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'cerrado'; id = $mostrado }); $mostrado = ''; Guardar }
        else { MantenerApartado; LatidoFlag; Encima }
      }
    } catch {}
  }
}
