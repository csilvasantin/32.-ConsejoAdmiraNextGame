# AdmiraNeXT01-05 (Windows) · Modo kiosko / Modo trabajo (Carlos t491u, 02-12-2026).
#
#   admiranext-modo.ps1 -Modo kiosko   [-Pc 01..05] [-DryRun]
#   admiranext-modo.ps1 -Modo trabajo  [-Pc 01..05] [-DryRun]
#   admiranext-modo.ps1 -Modo estado   (solo informa: monitores y ventanas, no toca nada)
#
# KIOSKO  : asegura que el player Admira (admira.tv: C:\admira\admira.exe / Admira Signage / show en Chrome) esta
#           arrancado y VISIBLE en un monitor; solo despues minimiza (no cierra) Grok Bot, Claude, Codex y el Chrome de trabajo.
# TRABAJO : lanza Grok Bot (y lo que falte) y coloca las ventanas por grupo de pantallas. El player se minimiza (sigue vivo).
#   Ultrawide (01, 03, 05)  -> tres columnas: Grok Bot | Chrome | app de agente
#       app de agente por defecto (provisional, Carlos no lo ha fijado): 01 y 03 = Codex (DeepAgent Trinity), 05 = Claude.
#       Sobrescribible con C:\ProgramData\AdmiraNeXT\modo.json  {"agente":"codex|claude|ninguno"}
#       con "ninguno": Grok Bot mitad izquierda + Chrome mitad derecha.
#   Dos monitores (02, 04)  -> Chrome en el monitor DERECHO (area de trabajo completa);
#       monitor IZQUIERDO partido en dos: Grok Bot a la izquierda + app a la derecha
#       02: Claude con Neo | 04: Codex (ChatGPT) con Oraculo.
#
# Las ventanas de Ojos remotos (Chrome "Ojos ...") y los terminales de los agentes en trabajo no se tocan; en kiosko los terminales se minimizan.
# Reglas: nunca toca el raton ni el cursor (jamas cursor:none), no cierra ni borra nada, no roba el foco
# (SWP_NOACTIVATE / SW_SHOWMINNOACTIVE; solo los lanzamientos de apps que faltan pueden coger el foco).
# Se puede invocar por SSH o desde una tarea: si no corre en la sesion de consola, se relanza en ella.
# Salida: una ultima linea JSON (y, con -Salida, el mismo JSON en ese fichero). Sin secretos.
param(
  [ValidateSet('kiosko','trabajo','estado')][string]$Modo = 'estado',
  [string]$Pc = '',
  [switch]$DryRun,
  [string]$Salida = ''
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Aqui = $PSCommandPath

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class AM {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
  public struct MONITORINFOEX { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice; }
  delegate bool MonEnum(IntPtr h, IntPtr hdc, ref RECT r, IntPtr d);
  delegate bool WinEnum(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprc, MonEnum proc, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFOEX mi);
  [DllImport("user32.dll")] static extern bool EnumWindows(WinEnum proc, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int size);
  public static void Dpi() { try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); } catch { try { SetProcessDPIAware(); } catch { } } }
  // x|y|w|h|wx|wy|ww|wh|primario|dispositivo
  public static List<string> Mons() {
    var l = new List<string>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr h, IntPtr hdc, ref RECT r, IntPtr d) {
      var mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
      GetMonitorInfo(h, ref mi);
      l.Add(string.Format("{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}|{8}|{9}", mi.rcMonitor.L, mi.rcMonitor.T, mi.rcMonitor.R - mi.rcMonitor.L, mi.rcMonitor.B - mi.rcMonitor.T,
        mi.rcWork.L, mi.rcWork.T, mi.rcWork.R - mi.rcWork.L, mi.rcWork.B - mi.rcWork.T, (mi.dwFlags & 1) == 1 ? 1 : 0, mi.szDevice));
      return true; }, IntPtr.Zero);
    return l;
  }
  // hwnd|pid|clase|minimizada|maximizada|titulo   (ventanas de primer nivel con titulo, en orden z de arriba a abajo)
  public static List<string> Wins() {
    var l = new List<string>();
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      bool icon = IsIconic(h);
      if (!IsWindowVisible(h) && !icon) return true;
      if (GetWindow(h, 4) != IntPtr.Zero) return true;
      int ex = GetWindowLong(h, -20);
      if ((ex & 0x80) != 0 && (ex & 0x40000) == 0) return true;
      int cloaked = 0; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
      var sb = new StringBuilder(256); GetWindowText(h, sb, 256); string t = sb.ToString();
      if (t.Length == 0) return true;
      var cb = new StringBuilder(128); GetClassName(h, cb, 128);
      uint pid; GetWindowThreadProcessId(h, out pid);
      l.Add(h.ToInt64() + "|" + pid + "|" + cb + "|" + (icon ? 1 : 0) + "|" + (IsZoomed(h) ? 1 : 0) + "|" + t.Replace("|", "/"));
      return true; }, IntPtr.Zero);
    return l;
  }
  // Rectangulo visible real (sin los bordes invisibles de Windows 10/11): l,t,r,b
  public static int[] Visible(IntPtr h) {
    RECT r; if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r);
    return new int[] { r.L, r.T, r.R, r.B };
  }
  public static bool Put(IntPtr h, int x, int y, int w, int ht) {
    RECT a; GetWindowRect(h, out a); int[] v = Visible(h);
    int il = v[0] - a.L, it = v[1] - a.T, ir = a.R - v[2], ib = a.B - v[3];
    // 0x0010 NOACTIVATE | 0x0040 SHOWWINDOW ; HWND_NOTOPMOST = -2
    return SetWindowPos(h, new IntPtr(-2), x - il, y - it, w + il + ir, ht + it + ib, 0x0010 | 0x0040);
  }
  [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr FindWindow(string c, string n);
  public static bool BarraOculta() { IntPtr t = FindWindow("Shell_TrayWnd", null); return t != IntPtr.Zero && !IsWindowVisible(t); }
  public static void MostrarBarra() { foreach (string c in new string[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" }) { IntPtr t = FindWindow(c, null); if (t != IntPtr.Zero) ShowWindow(t, 4); } }
  public static void ToTop(IntPtr h) { SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040); }
}
'@
[AM]::Dpi()

function Salir($o) {
  $json = $o | ConvertTo-Json -Depth 6 -Compress
  if ($Salida) { [System.IO.File]::WriteAllText($Salida, $json, (New-Object System.Text.UTF8Encoding $false)) }
  Write-Output $json
  exit $(if ($o.ok) { 0 } else { 1 })
}

# ---- PC y grupo ----
if (-not $Pc -and $env:COMPUTERNAME -match 'ADMIRANEXT0?([1-5])$') { $Pc = '0' + $Matches[1] }
if ($Pc -match '^[1-5]$') { $Pc = '0' + $Pc }
if ($Pc -notmatch '^0[1-5]$') { Salir @{ ok = $false; modo = $Modo; detalle = 'PC fuera de la lista (solo AdmiraNeXT01 a 05)' } }
$Grupo = if ($Pc -in '02', '04') { 'doble' } else { 'ultrawide' }

# ---- Si no estamos en la sesion de consola (SSH, servicio): relanzar en ella con una tarea interactiva ----
$consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WC2 -Namespace AdmiraNeXT -PassThru)::WTSGetActiveConsoleSessionId()
$mia = (Get-Process -Id $PID).SessionId
if ($mia -ne $consola -and -not $Salida) {
  $ex = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Where-Object { $_.SessionId -eq $consola } | Select-Object -First 1
  if (-not $ex) { Salir @{ ok = $false; pc = $Pc; modo = $Modo; detalle = 'nadie ha iniciado sesion en la pantalla' } }
  $u = (Invoke-CimMethod -InputObject $ex -MethodName GetOwner).User
  $tmp = 'C:\Users\Public\modo-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json'
  $tn = 'AdmiraNeXT-Modo'
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  $args2 = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$Aqui`" -Modo $Modo -Pc $Pc -Salida `"$tmp`"" + $(if ($DryRun) { ' -DryRun' } else { '' })
  $a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $args2
  $p = New-ScheduledTaskPrincipal -UserId "$env:COMPUTERNAME\$u" -LogonType Interactive -RunLevel Highest
  Register-ScheduledTask -TaskName $tn -Action $a -Principal $p -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 3)) -Force | Out-Null
  Start-ScheduledTask -TaskName $tn
  for ($i = 0; $i -lt 400 -and -not (Test-Path $tmp); $i++) { Start-Sleep -Milliseconds 300 }
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  if (Test-Path $tmp) { $t = Get-Content $tmp -Raw; Remove-Item $tmp -Force -ErrorAction SilentlyContinue; Write-Output $t.Trim(); exit 0 }
  Write-Output (@{ ok = $false; pc = $Pc; modo = $Modo; detalle = 'la tarea en la sesion de consola no respondio' } | ConvertTo-Json -Compress); exit 1
}

# ---- Monitores (ordenados de izquierda a derecha) ----
$mons = @()
foreach ($l in [AM]::Mons()) {
  $p = $l.Split('|')
  $mons += [pscustomobject]@{ x = [int]$p[0]; y = [int]$p[1]; w = [int]$p[2]; h = [int]$p[3]; wx = [int]$p[4]; wy = [int]$p[5]; ww = [int]$p[6]; wh = [int]$p[7]; primario = ($p[8] -eq '1'); disp = $p[9] }
}
$mons = @($mons | Sort-Object x, y)
$nota = @()
$GrupoEfectivo = $Grupo
if ($Grupo -eq 'doble' -and $mons.Count -lt 2) { $GrupoEfectivo = 'ultrawide'; $nota += 'solo se detecta un monitor: se usa el reparto de tres columnas' }

# ---- Configuracion opcional ----
$cfg = $null
try { $cfgPath = 'C:\ProgramData\AdmiraNeXT\modo.json'; if (Test-Path $cfgPath) { $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json } } catch { }
$agente = switch ($Pc) { '01' { 'codex' } '02' { 'claude' } '03' { 'codex' } '04' { 'codex' } '05' { 'claude' } }
if ($Grupo -eq 'ultrawide' -and $cfg -and $cfg.agente -in 'codex', 'claude', 'ninguno') { $agente = $cfg.agente }
$agenteNombre = @{ '02' = 'Neo'; '04' = 'Oraculo' }[$Pc]

# ---- Ventanas ----
$cmdCache = @{}
function CmdDe([int]$procId) {
  if (-not $cmdCache.ContainsKey($procId)) { $cmdCache[$procId] = (Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction SilentlyContinue).CommandLine }
  $cmdCache[$procId]
}
function Clasificar($procId) {
  $pr = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if (-not $pr) { return $null }
  $n = $pr.ProcessName.ToLower()
  switch -Regex ($n) {
    '^grok bot$' { return 'grok' }
    '^claude$' { return 'claude' }
    '^chatgpt$' { return 'codex' }
    '^windowsterminal$' { return 'terminal' }
    '^(admira|admira signage)$' { return 'player' }
    '^chrome$' {
      $c = CmdDe $procId
      if ($c -match 'chrome-profile-(show|philips)|AdmiraNeXT[\\/]+show|PortAventuraNeXT|AdmiraVideo[\\/]+(philips|m[12]|ultra)\.html|--app=') { return 'player' }
      return 'chrome'
    }
    default { return $null }
  }
}
function Ventanas {
  $out = @()
  foreach ($l in [AM]::Wins()) {
    $p = $l.Split('|', 6)
    $app = Clasificar ([int]$p[1])
    if ($app -in 'chrome', 'player' -and $p[5] -match 'Ojos') { $app = 'ojos' }  # Ojos remotos: nunca se mueven ni se minimizan
    if ($app) { $out += [pscustomobject]@{ app = $app; h = [IntPtr][int64]$p[0]; hn = [int64]$p[0]; pid = [int]$p[1]; clase = $p[2]; min = ($p[3] -eq '1'); max = ($p[4] -eq '1'); titulo = $p[5] } }
  }
  $out
}
function Rect($v) { $r = [AM]::Visible($v.h); @{ x = $r[0]; y = $r[1]; w = $r[2] - $r[0]; h = $r[3] - $r[1] } }
function EnPantalla($r) {
  foreach ($m in $mons) { if ($r.x -lt ($m.x + $m.w) -and ($r.x + $r.w) -gt $m.x -and $r.y -lt ($m.y + $m.h) -and ($r.y + $r.h) -gt $m.y) { return $true } }
  $false
}
function LanzarApp($nombre, $patronId) {
  $a = Get-StartApps | Where-Object { $_.Name -eq $nombre -and $_.AppID -match $patronId } | Select-Object -First 1
  if ($a) { Start-Process explorer.exe ('shell:AppsFolder\' + $a.AppID) }
}
$lanzadores = @{
  grok   = { if (Test-Path 'C:\Program Files\Grok Bot\Grok Bot.exe') { Start-Process -FilePath 'C:\Program Files\Grok Bot\Grok Bot.exe' } else { LanzarApp 'Grok Bot' '.' } }
  claude = { LanzarApp 'Claude' '.' }
  codex  = { LanzarApp 'ChatGPT' 'OpenAI\.Codex|com\.openai\.codex' }
  chrome = { Start-Process -FilePath 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList '--new-window', 'https://admira.live/windows95/' }
}
function Primera($app) { @(Ventanas | Where-Object { $_.app -eq $app })[0] }
function Asegurar($app) {
  $v = Primera $app
  if ($v) { return $v }
  if ($DryRun -or -not $lanzadores.ContainsKey($app)) { return $null }
  try { & $lanzadores[$app] } catch { }
  for ($i = 0; $i -lt 60 -and -not $v; $i++) { Start-Sleep -Milliseconds 500; $v = Primera $app }
  $v
}
$informe = New-Object System.Collections.ArrayList
function Colocar($app, $v, $x, $y, $w, $h, $etq) {
  if (-not $v) { [void]$informe.Add(@{ app = $app; etiqueta = $etq; ok = $false; detalle = 'no se encontro la ventana' }); return }
  $objetivo = @{ x = $x; y = $y; w = $w; h = $h }
  if ($DryRun) { [void]$informe.Add(@{ app = $app; etiqueta = $etq; ok = $true; simulado = $true; objetivo = $objetivo }); return }
  if ($v.min -or $v.max) { [void][AM]::ShowWindow($v.h, 9); Start-Sleep -Milliseconds 250 }
  for ($i = 0; $i -lt 2; $i++) { [void][AM]::Put($v.h, $x, $y, $w, $h); Start-Sleep -Milliseconds 200 }
  $r = Rect $v
  $ok = ([math]::Abs($r.x - $x) -le 3 -and [math]::Abs($r.y - $y) -le 3 -and [math]::Abs($r.w - $w) -le 8 -and [math]::Abs($r.h - $h) -le 8)
  $e = @{ app = $app; etiqueta = $etq; ok = $ok; objetivo = $objetivo; real = $r }
  if (-not $ok) { $e.detalle = 'la app no respeta el tamano exacto (minimo propio)' }
  [void]$informe.Add($e)
}
function Minimizar($apps) {
  foreach ($v in @(Ventanas | Where-Object { $_.app -in $apps -and -not $_.min })) {
    if (-not $DryRun) { [void][AM]::ShowWindow($v.h, 7) }
    [void]$informe.Add(@{ app = $v.app; etiqueta = 'minimizada'; ok = $true; simulado = [bool]$DryRun })
  }
}

# ---- Estado ----
if ($Modo -eq 'estado') {
  $ven = @(Ventanas | ForEach-Object { @{ app = $_.app; titulo = $_.titulo; minimizada = $_.min; rect = (Rect $_) } })
  Salir @{ ok = $true; pc = $Pc; modo = 'estado'; grupo = $Grupo; monitores = @($mons | ForEach-Object { @{ x = $_.x; y = $_.y; w = $_.w; h = $_.h; trabajo = @{ x = $_.wx; y = $_.wy; w = $_.ww; h = $_.wh } } }); ventanas = $ven }
}

# ---- KIOSKO ----
if ($Modo -eq 'kiosko') {
  function PlayersEnPantalla { @(Ventanas | Where-Object { $_.app -eq 'player' -and -not $_.min -and (EnPantalla (Rect $_)) }) }
  $player = @(Ventanas | Where-Object { $_.app -eq 'player' })
  if (-not $DryRun -and @($player | Where-Object min).Count) { foreach ($v in @($player | Where-Object min)) { [void][AM]::ShowWindow($v.h, 9) }; Start-Sleep -Milliseconds 400; $player = @(Ventanas | Where-Object { $_.app -eq 'player' }) }
  if (-not (PlayersEnPantalla).Count -and -not $DryRun) {
    # Ni arrancado ni visible: el propio script de player de cada PC (player.ps1 arrancar) lo arranca y lo coloca.
    $ps = 'C:\ProgramData\AdmiraNeXT\player.ps1'
    if (Test-Path $ps) { & powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $ps arrancar | Out-Null }
    elseif (-not $player.Count -and (Test-Path 'C:\admira\admira.exe')) { Start-Process -FilePath 'C:\admira\admira.exe' -WorkingDirectory 'C:\admira' }
    for ($i = 0; $i -lt 40 -and -not (PlayersEnPantalla).Count; $i++) { Start-Sleep -Milliseconds 500 }
    $player = @(Ventanas | Where-Object { $_.app -eq 'player' })
  }
  $visible = $false
  $hay = (PlayersEnPantalla).Count -gt 0
  foreach ($v in $player) {
    if ($DryRun) { $visible = $true; continue }
    if ($v.min) { [void][AM]::ShowWindow($v.h, 9); Start-Sleep -Milliseconds 300 }
    $r = Rect $v
    if (-not (EnPantalla $r) -and -not $hay) {
      # Ninguno esta en pantalla: se trae este al monitor principal (si hay otro visible, no se toca este)
      $pm = @($mons | Where-Object primario)[0]; if (-not $pm) { $pm = $mons[0] }
      [void][AM]::Put($v.h, $pm.x, $pm.y, $pm.w, $pm.h); Start-Sleep -Milliseconds 300; $r = Rect $v
      $nota += 'el player estaba fuera de pantalla: se ha traido al monitor principal'
      $hay = $true
    }
    if (EnPantalla $r) { [AM]::ToTop($v.h); $visible = $true }
    [void]$informe.Add(@{ app = 'player'; etiqueta = $v.titulo; ok = $true; enPantalla = (EnPantalla $r); real = $r })
  }
  if (-not $visible) {
    Salir @{ ok = $false; pc = $Pc; modo = $Modo; grupo = $Grupo; detalle = 'el player no esta visible: no se minimiza nada'; ventanas = $informe }
  }
  Minimizar @('grok', 'claude', 'codex', 'chrome', 'terminal')
  $r = @{ ok = $true; pc = $Pc; modo = 'kiosko'; grupo = $Grupo; simulado = [bool]$DryRun; player = 'visible'; ventanas = $informe }
  if ($nota.Count) { $r.nota = ($nota -join '; ') }
  Salir $r
}

# ---- TRABAJO ----
Minimizar @('player')
if (-not $DryRun -and [AM]::BarraOculta()) { [AM]::MostrarBarra(); $nota += 'la barra de tareas estaba oculta por el kiosko: se ha vuelto a mostrar' }
$ch = Asegurar 'chrome'
$gk = Asegurar 'grok'
if ($GrupoEfectivo -eq 'doble') {
  $izq = $mons[0]; $der = $mons[$mons.Count - 1]
  $app2 = if ($Pc -eq '02') { 'claude' } else { 'codex' }
  $ap = Asegurar $app2
  $mitad = [int]($izq.ww / 2)
  Colocar 'chrome' $ch $der.wx $der.wy $der.ww $der.wh 'navegador · monitor derecho'
  Colocar 'grok' $gk $izq.wx $izq.wy $mitad $izq.wh 'Grok Bot · monitor izquierdo, mitad izquierda'
  $et = if ($app2 -eq 'claude') { 'Claude con ' + $agenteNombre } else { 'Codex (ChatGPT) con ' + $agenteNombre }
  Colocar $app2 $ap ($izq.wx + $mitad) $izq.wy ($izq.ww - $mitad) $izq.wh ($et + ' · monitor izquierdo, mitad derecha')
} else {
  $m = $mons | Where-Object primario | Select-Object -First 1; if (-not $m) { $m = $mons[0] }
  if ($agente -eq 'ninguno') {
    $a = [int]($m.ww / 2)
    Colocar 'grok' $gk $m.wx $m.wy $a $m.wh 'Grok Bot · mitad izquierda'
    Colocar 'chrome' $ch ($m.wx + $a) $m.wy ($m.ww - $a) $m.wh 'navegador · mitad derecha'
  } else {
    $ap = Asegurar $agente
    $a = [int]($m.ww / 3)
    Colocar 'grok' $gk $m.wx $m.wy $a $m.wh 'Grok Bot · columna 1'
    Colocar 'chrome' $ch ($m.wx + $a) $m.wy $a $m.wh 'navegador · columna 2'
    $et = if ($agente -eq 'claude') { 'Claude (DeepAgent)' } else { 'Codex (DeepAgent)' }
    Colocar $agente $ap ($m.wx + 2 * $a) $m.wy ($m.ww - 2 * $a) $m.wh ($et + ' · columna 3')
  }
}
$todoOk = -not (@($informe | Where-Object { $_.ok -eq $false }).Count)
$r = @{ ok = $todoOk; pc = $Pc; modo = 'trabajo'; grupo = $GrupoEfectivo; simulado = [bool]$DryRun; ventanas = $informe }
if ($nota.Count) { $r.nota = ($nota -join '; ') }
Salir $r
