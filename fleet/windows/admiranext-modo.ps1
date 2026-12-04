# AdmiraNeXT01-05 (Windows) · Modo kiosko / Modo trabajo (Carlos t491u / t494u, 02-12-2026).
#
#   admiranext-modo.ps1 -Modo kiosko   [-Pc 01..05] [-DryRun] [-EsperaArranque]
#   admiranext-modo.ps1 -Modo trabajo  [-Pc 01..05] [-DryRun] [-EsperaArranque]
#   admiranext-modo.ps1 -Modo hackeo   [-Pc 01..05] [-Velocidad 1|10|50|100|1000] [-Guion intrusion|codigo] [-Proyecto clave] [-DryRun]   (emulador de hackeo, Carlos t500u; se para con -Modo trabajo|kiosko)
#   admiranext-modo.ps1 -Modo win95    [-Pc 01..05] (solo despierta monitores y abre Win95 con la llave de dispositivo; no coloca ni minimiza nada)
#   admiranext-modo.ps1 -Modo estado   (solo informa: monitores y ventanas, no toca nada)
#
# KIOSKO  : asegura que el player Admira (admira.tv: C:\admira\admira.exe / Admira Signage / show en Chrome) esta
#           arrancado y VISIBLE en un monitor; solo despues minimiza (no cierra) Grok Bot, Claude, Codex y el Chrome de trabajo.
# TRABAJO : lanza Grok Bot (y lo que falte) y coloca las ventanas por grupo de pantallas. El player se minimiza (sigue vivo).
#   Ultrawide (01, 03, 05)  -> tres columnas 25/50/25 (ultima disposicion de Windows): Grok Bot | Chrome (centro ancho) | app de agente
#       app de agente por defecto (provisional, Carlos no lo ha fijado): 01 y 03 = Codex (DeepAgent Trinity), 05 = Claude.
#       Sobrescribible con C:\ProgramData\AdmiraNeXT\modo.json  {"agente":"codex|claude|ninguno"}
#       con "ninguno": Grok Bot mitad izquierda + Chrome mitad derecha.
#   Dos monitores (02, 04)  -> Chrome en el monitor DERECHO (area de trabajo completa);
#       monitor IZQUIERDO partido en dos: Grok Bot a la izquierda + app a la derecha
#       02: Claude con Neo | 04: Codex (ChatGPT) con Oraculo.
#
# HACKEO (t500u): abre en Chrome (perfil propio chrome-hackeo; kiosko en el monitor derecho de 02/04, ventana --app en la zona central de las ultrawide) el emulador de hackeo de AdmiraNeXT
#           (C:\ProgramData\AdmiraNeXT\hackeo\hackeo.html: codigo que se escribe solo, verde sobre negro, todo inventado).
#           Ultrawide (01, 03, 05): zona CENTRAL (columna central ancha 25/50/25) de la pantalla.
#           Dos monitores (02, 04): monitor DERECHO entero. No cierra ni mueve ninguna otra app: el emulador va encima (sin activarse: no roba el foco) y,
#           al parar, el reparto de trabajo vuelve a verse tal cual. Parar = Esc / boton Parar en la propia pantalla, o
#           -Modo trabajo / -Modo kiosko (cierran SOLO la ventana del emulador). No cambia el «ultimo modo» del arranque.
#           El cursor del raton nunca se oculta.
#
# Layout de 03 (t500u): columna derecha 25 %: app de agente (Codex) ARRIBA y la CLI de Smith
# («Smith - CLI (solo lectura) - AdmiraNeXT03», encargo-smith.ps1) ABAJO; no se solapan. Codex no baja de ~600 px de alto:
# si no cabe la mitad exacta (516), Codex se queda en su minimo y la CLI ocupa el resto.
#
# Arranque (t494u): al iniciar sesion, modo-arranque.ps1 aplica el ultimo modo (por defecto trabajo)
# con -EsperaArranque: espera a que esten los monitores y las ventanas (Grok/Claude/Codex tardan en abrir)
# y reintenta la colocacion porque las apps Electron suelen ignorar el primer SetWindowPos y restaurar su sitio.
# En 02 se minimiza Codex si aparece; en 04 se minimiza Claude (esta en el inicio y se solapa con Codex).
#
# Las ventanas de Ojos remotos (Chrome "Ojos ...") y los terminales de los agentes en trabajo no se tocan; en kiosko los terminales se minimizan.
# Reglas: nunca toca el raton ni el cursor (jamas cursor:none), no cierra ni borra nada, no roba el foco
# (SWP_NOACTIVATE / SW_SHOWMINNOACTIVE; solo los lanzamientos de apps que faltan pueden coger el foco).
# Despertar monitores (t1312u): kiosko, trabajo y hackeo encienden las pantallas apagadas antes de colocar nada y dejan el apagado automatico de pantalla (corriente) en «nunca».
# Se puede invocar por SSH o desde una tarea: si no corre en la sesion de consola, se relanza en ella.
# Salida: una ultima linea JSON (y, con -Salida, el mismo JSON en ese fichero). Sin secretos.
param(
  [ValidateSet('kiosko','trabajo','hackeo','win95','estado')][string]$Modo = 'estado',
  [string]$Pc = '',
  [ValidateSet(1,10,50,100,1000)][int]$Velocidad = 1,            # hackeo: ritmo de tecleo (x1..x1000)
  [ValidateSet('intrusion','codigo')][string]$Guion = 'intrusion', # hackeo: intrusion (registro + volcado) o solo codigo
  [ValidatePattern('^([a-z][a-z0-9]{1,23})?$')][string]$Proyecto = '', # hackeo: codigo de ESTE proyecto (por defecto 01 studio, 02 store, 03 tv, 04 app, 05 biz: nunca el mismo)
  [switch]$DryRun,
  [switch]$EsperaArranque,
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
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr wp, IntPtr lp);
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
  // Pone la ventana por encima de todo SIN activarla (no roba el foco). Solo el emulador de hackeo.
  public static void Arriba(IntPtr h) { SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
  public static bool Cerrar(IntPtr h) { return PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); }
  public static bool Zoomed(IntPtr h) { return IsZoomed(h); }
  public static bool Iconic(IntPtr h) { return IsIconic(h); }
  // Rectangulo visible real (sin los bordes invisibles de Windows 10/11): l,t,r,b
  public static int[] Visible(IntPtr h) {
    RECT r; if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r);
    return new int[] { r.L, r.T, r.R, r.B };
  }
  public static bool Put(IntPtr h, int x, int y, int w, int ht) {
    RECT a; GetWindowRect(h, out a); int[] v = Visible(h);
    int il = v[0] - a.L, it = v[1] - a.T, ir = a.R - v[2], ib = a.B - v[3];
    // 0x0010 NOACTIVATE | 0x0040 SHOWWINDOW | 0x0020 FRAMECHANGED ; HWND_NOTOPMOST = -2
    return SetWindowPos(h, new IntPtr(-2), x - il, y - it, w + il + ir, ht + it + ib, 0x0010 | 0x0040 | 0x0020);
  }
  [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern IntPtr FindWindow(string c, string n);
  public static bool BarraOculta() { IntPtr t = FindWindow("Shell_TrayWnd", null); return t != IntPtr.Zero && !IsWindowVisible(t); }
  public static void MostrarBarra() { foreach (string c in new string[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" }) { IntPtr t = FindWindow(c, null); if (t != IntPtr.Zero) ShowWindow(t, 4); } }
  public static void ToTop(IntPtr h) { SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040); }
  // Minimiza sin activar. El player a pantalla completa ignora SW_SHOWMINNOACTIVE (7).
  public static bool MinNoActivate(IntPtr h) {
    SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
    return PostMessage(h, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
  }
}
'@
[AM]::Dpi()

function LogLine($s) {
  try { Add-Content -LiteralPath 'C:\Users\Public\admiranext-modo.log' -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $s) -Encoding UTF8 } catch { }
}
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
  if (-not $u) {
    # Sin privilegios de administrador GetOwner no puede leer el explorer de OTRO usuario (devuelve vacio): se pregunta a la sesion (t1312u, AdmiraNeXT05).
    try {
      $w = Add-Type -Name WTSq -Namespace AdmiraNeXT -PassThru -MemberDefinition '[DllImport("wtsapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)] public static extern bool WTSQuerySessionInformation(IntPtr h, int sid, int cls, out IntPtr buf, out int len); [DllImport("wtsapi32.dll")] public static extern void WTSFreeMemory(IntPtr p);'
      $buf = [IntPtr]::Zero; $len = 0
      if ($w::WTSQuerySessionInformation([IntPtr]::Zero, [int]$consola, 5, [ref]$buf, [ref]$len)) { $u = [Runtime.InteropServices.Marshal]::PtrToStringUni($buf); $w::WTSFreeMemory($buf) }
    } catch { }
  }
  if (-not $u) { Salir @{ ok = $false; pc = $Pc; modo = $Modo; detalle = 'no se pudo saber quien esta en la pantalla' } }
  $tmp = 'C:\Users\Public\modo-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json'
  $tn = 'AdmiraNeXT-Modo'
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  $args2 = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Aqui`" -Modo $Modo -Pc $Pc -Velocidad $Velocidad -Guion $Guion" + $(if ($Proyecto) { " -Proyecto $Proyecto" } else { '' }) + " -Salida `"$tmp`"" + $(if ($DryRun) { ' -DryRun' } else { '' }) + $(if ($EsperaArranque) { ' -EsperaArranque' } else { '' })
  $a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $args2
  $p = New-ScheduledTaskPrincipal -UserId "$env:COMPUTERNAME\$u" -LogonType Interactive -RunLevel Highest
  try { Register-ScheduledTask -TaskName $tn -Action $a -Principal $p -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5)) -Force -ErrorAction Stop | Out-Null }
  catch { Salir @{ ok = $false; pc = $Pc; modo = $Modo; detalle = ('no hay permisos de administrador para lanzar en la sesion de ' + $u + ' (esta orden corre en otra sesion): hay que lanzarlo desde esa sesion') } }
  Start-ScheduledTask -TaskName $tn
  for ($i = 0; $i -lt 800 -and -not (Test-Path $tmp); $i++) { Start-Sleep -Milliseconds 300 }
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  if (Test-Path $tmp) { $t = Get-Content $tmp -Raw; Remove-Item $tmp -Force -ErrorAction SilentlyContinue; Write-Output $t.Trim(); exit 0 }
  Write-Output (@{ ok = $false; pc = $Pc; modo = $Modo; detalle = 'la tarea en la sesion de consola no respondio' } | ConvertTo-Json -Compress); exit 1
}

# ---- DESPERTAR MONITORES (Carlos t1312u): kiosko, trabajo y hackeo encienden las pantallas si estan apagadas o en reposo ----
# Orden de encendido (SC_MONITORPOWER -1) + reinicio del temporizador de inactividad de la pantalla (ES_DISPLAY_REQUIRED, sin
# ES_CONTINUOUS: no deja nada retenido) + un movimiento de raton de 0 px (despierta sin mover el puntero ni coger el foco).
# Para toda la sesion: tiempo de apagado de pantalla en corriente = 0 (nunca) en el plan activo; el valor anterior se guarda una vez
# en backup\ y no se vuelve a pisar. Sin ventanas (powercfg sin consola). No toca el player ni el kiosco.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Despierta {
  [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr res);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, int dx, int dy, uint data, UIntPtr extra);
  [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
  public static void Todo() {
    IntPtr r;
    SendMessageTimeout((IntPtr)0xFFFF, 0x0112, (IntPtr)0xF170, (IntPtr)(-1), 2, 1500, out r);   // WM_SYSCOMMAND / SC_MONITORPOWER / encender
    SetThreadExecutionState(0x00000003);                                                     // ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED (solo reinicia el temporizador)
    mouse_event(0x0001, 0, 0, 0, UIntPtr.Zero);                                              // MOUSEEVENTF_MOVE de 0 px
  }
  public static void Apagar() { IntPtr r; SendMessageTimeout((IntPtr)0xFFFF, 0x0112, (IntPtr)0xF170, (IntPtr)2, 2, 1500, out r); }   // solo para pruebas
}
'@
function PowerCfgSinVentana($argumentos) {
  $pi = New-Object System.Diagnostics.ProcessStartInfo
  $pi.FileName = (Join-Path $env:SystemRoot 'System32\powercfg.exe')
  $pi.Arguments = $argumentos
  $pi.UseShellExecute = $false; $pi.CreateNoWindow = $true; $pi.RedirectStandardOutput = $true; $pi.RedirectStandardError = $true
  $pr = [System.Diagnostics.Process]::Start($pi)
  $so = $pr.StandardOutput.ReadToEnd(); [void]$pr.WaitForExit(8000)
  return $so
}
function DespertarMonitores {
  if ($DryRun -or $Modo -eq 'estado') { return }
  try {
    [Despierta]::Todo()
    $txt = PowerCfgSinVentana '/query SCHEME_CURRENT SUB_VIDEO VIDEOIDLE'
    # Salida de powercfg en cualquier idioma: los dos ultimos valores 0x........ son CA y CC (batería); el primero es CA.
    $m = [regex]::Matches($txt, '0x([0-9a-fA-F]{8})\s*$', 'Multiline')
    $ac = if ($m.Count -ge 2) { [Convert]::ToInt64($m[$m.Count - 2].Groups[1].Value, 16) } else { -1 }
    if ($ac -ne 0) {
      $bk = 'C:\ProgramData\AdmiraNeXT\backup\pantalla-timeout-' + $Pc + '.txt'
      if (-not (Test-Path $bk)) { try { [void](New-Item -ItemType Directory -Force -Path (Split-Path $bk)); Set-Content -LiteralPath $bk -Value ("monitor-timeout-ac (segundos) antes de t1312u: " + $ac) -Encoding UTF8 } catch { } }
      [void](PowerCfgSinVentana '/change monitor-timeout-ac 0')
      LogLine "PC=$Pc modo=$Modo pantalla: apagado automatico en corriente antes=$ac -> 0 (nunca)"
    }
    LogLine "PC=$Pc modo=$Modo monitores despertados"
    Start-Sleep -Milliseconds 1500   # los monitores dormidos tardan en volver a aparecer en la enumeracion
  } catch { LogLine ("PC=$Pc despertar monitores: " + $_.Exception.Message) }
}
DespertarMonitores

# ---- Monitores (ordenados de izquierda a derecha) ----
function RecargarMonitores {
  $list = @()
  foreach ($l in [AM]::Mons()) {
    $p = $l.Split('|')
    $list += [pscustomobject]@{ x = [int]$p[0]; y = [int]$p[1]; w = [int]$p[2]; h = [int]$p[3]; wx = [int]$p[4]; wy = [int]$p[5]; ww = [int]$p[6]; wh = [int]$p[7]; primario = ($p[8] -eq '1'); disp = $p[9] }
  }
  return @($list | Sort-Object x, y)
}
$mons = RecargarMonitores
$nota = @()
$esperaSeg = if ($EsperaArranque) { 60 } else { 20 }
if ($Grupo -eq 'doble' -and $mons.Count -lt 2) {
  LogLine "PC=$Pc modo=$Modo espera monitores (ahora $($mons.Count))"
  $t0 = Get-Date
  while ($mons.Count -lt 2 -and ((Get-Date) - $t0).TotalSeconds -lt $esperaSeg) {
    Start-Sleep -Seconds 2
    $mons = RecargarMonitores
  }
}
$GrupoEfectivo = $Grupo
if ($Grupo -eq 'doble' -and $mons.Count -lt 2) { $GrupoEfectivo = 'ultrawide'; $nota += 'solo se detecta un monitor: se usa el reparto de tres columnas' }
elseif ($Grupo -eq 'doble') { LogLine "PC=$Pc monitores=$($mons.Count) izq=($($mons[0].x),$($mons[0].wx),$($mons[0].ww)x$($mons[0].wh)) der=($($mons[-1].x),$($mons[-1].wx),$($mons[-1].ww)x$($mons[-1].wh))" }

# ---- Configuracion opcional ----
$cfg = $null
$cfgPath = 'C:\ProgramData\AdmiraNeXT\modo.json'
try { if (Test-Path $cfgPath) { $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json } } catch { }
$agente = switch ($Pc) { '01' { 'codex' } '02' { 'claude' } '03' { 'codex' } '04' { 'codex' } '05' { 'claude' } }
if ($Grupo -eq 'ultrawide' -and $cfg -and $cfg.agente -in 'codex', 'claude', 'ninguno') { $agente = $cfg.agente }
$agenteNombre = @{ '02' = 'Neo'; '04' = 'Oraculo' }[$Pc]
function GuardarUltimo($m) {
  try {
    $o = @{ ultimo = $m; t = (Get-Date).ToString('s') }
    if ($cfg -and $cfg.agente) { $o.agente = [string]$cfg.agente }
    $json = $o | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText($cfgPath, $json, (New-Object System.Text.UTF8Encoding $false))
  } catch { }
}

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
      if ($c -match 'chrome-hackeo') { return 'hackeo' }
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
    if ($app -eq 'terminal' -and $p[5] -like 'Smith - CLI*') { $app = 'smith' }  # CLI de Smith (encargo-smith.ps1): se coloca aparte
    if ($app) { $out += [pscustomobject]@{ app = $app; h = [IntPtr][int64]$p[0]; hn = [int64]$p[0]; pid = [int]$p[1]; clase = $p[2]; min = ($p[3] -eq '1'); max = ($p[4] -eq '1'); titulo = $p[5] } }
  }
  $out
}
function Rect($v) { $r = [AM]::Visible($v.h); @{ x = $r[0]; y = $r[1]; w = $r[2] - $r[0]; h = $r[3] - $r[1] } }
function EnPantalla($r) {
  foreach ($m in $mons) { if ($r.x -lt ($m.x + $m.w) -and ($r.x + $r.w) -gt $m.x -and $r.y -lt ($m.y + $m.h) -and ($r.y + $r.h) -gt $m.y) { return $true } }
  $false
}
function VentanaLista($v) {
  if (-not $v) { return $false }
  if ($v.min) { return $false }
  $r = Rect $v
  return ($r.w -ge 200 -and $r.h -ge 200)
}
# WIN95 SIN LOGIN (Carlos t1306u): el Chrome de trabajo entra con la LLAVE DE DISPOSITIVO de este equipo, no con una cuenta.
#   C:\ProgramData\AdmiraNeXT\dispositivo.key  = llave larga y aleatoria generada EN LOCAL (permisos: solo SYSTEM, Administradores y el
#   usuario de la sesion; en la nube solo vive su SHA-256 y se revoca por equipo). Se manda UNA vez por POST (cuerpo, nunca la URL) con un
#   formulario local de un solo uso (%LOCALAPPDATA%\AdmiraNeXT\entrada\, se borra a los segundos) y el servidor devuelve una cookie HttpOnly
#   de solo lectura que solo abre Win95 + hackeo. Sin llave (o si falla) abre la URL de siempre, que pedira el acceso habitual. Nada se imprime.
function AbrirWin95 {
  $chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  $destino = "/windows95/?pc=$Pc"
  $entrada = $null
  try {
    $llave = 'C:\ProgramData\AdmiraNeXT\dispositivo.key'
    if (Test-Path -LiteralPath $llave) {
      $k = ([IO.File]::ReadAllText($llave)).Trim()
      if ($k -match '^[A-Za-z0-9_-]{32,200}$') {
        $dir = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\entrada'
        [void](New-Item -ItemType Directory -Force -Path $dir)
        Get-ChildItem -LiteralPath $dir -Filter 'entrada-*.html' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
        $entrada = Join-Path $dir "entrada-$Pc.html"
        $html = '<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>AdmiraNeXT</title><body style="background:#008080" onload="document.forms[0].submit()"><form method="post" action="https://www.admira.live/puerta/dispositivo"><input type="hidden" name="pc" value="' + $Pc + '"><input type="hidden" name="k" value="' + $k + '"><input type="hidden" name="a" value="' + $destino + '"></form></body>'
        [IO.File]::WriteAllText($entrada, $html, (New-Object Text.UTF8Encoding($false)))
      }
    }
  } catch { $entrada = $null }
  if ($entrada) {
    Start-Process -FilePath $chrome -ArgumentList '--new-window', ([Uri]$entrada).AbsoluteUri
    Start-Sleep -Seconds 8
    Remove-Item -LiteralPath $entrada -Force -ErrorAction SilentlyContinue
  } else {
    Start-Process -FilePath $chrome -ArgumentList '--new-window', ('https://admira.live' + $destino)
  }
}
function LanzarApp($nombre, $patronId) {
  $a = Get-StartApps | Where-Object { $_.Name -eq $nombre -and $_.AppID -match $patronId } | Select-Object -First 1
  if ($a) { Start-Process explorer.exe ('shell:AppsFolder\' + $a.AppID) }
}
$lanzadores = @{
  grok   = { if (Test-Path 'C:\Program Files\Grok Bot\Grok Bot.exe') { Start-Process -FilePath 'C:\Program Files\Grok Bot\Grok Bot.exe' } elseif (Test-Path "$env:LOCALAPPDATA\Programs\Grok Bot\Grok Bot.exe") { Start-Process -FilePath "$env:LOCALAPPDATA\Programs\Grok Bot\Grok Bot.exe" } else { LanzarApp 'Grok Bot' '.' } }
  claude = { LanzarApp 'Claude' '.' }
  codex  = { LanzarApp 'ChatGPT' 'OpenAI\.Codex|com\.openai\.codex' }
  chrome = { AbrirWin95 }
}
function Primera($app) { @(Ventanas | Where-Object { $_.app -eq $app })[0] }
function Asegurar($app) {
  $v = Primera $app
  if (VentanaLista $v) { return $v }
  if ($v -and $v.min -and -not $DryRun) { [void][AM]::ShowWindow($v.h, 9); Start-Sleep -Milliseconds 400; $v = Primera $app; if (VentanaLista $v) { return $v } }
  if ($DryRun -or -not $lanzadores.ContainsKey($app)) { return $v }
  if (-not $v) { try { & $lanzadores[$app] } catch { } }
  $intentos = if ($EsperaArranque) { 90 } else { 70 }
  for ($i = 0; $i -lt $intentos -and -not (VentanaLista $v); $i++) {
    Start-Sleep -Milliseconds 500
    $v = Primera $app
    if ($v -and $v.min -and -not $DryRun) { [void][AM]::ShowWindow($v.h, 9) }
    if (($i -eq 20) -and -not $v) { try { & $lanzadores[$app] } catch { } }
  }
  $v
}
$informe = New-Object System.Collections.ArrayList
function Restaurar($v) {
  if (-not $v -or $DryRun) { return }
  if ($v.min -or $v.max -or [AM]::Zoomed($v.h) -or [AM]::Iconic($v.h)) {
    [void][AM]::ShowWindow($v.h, 9)  # SW_RESTORE
    Start-Sleep -Milliseconds 200
    if ([AM]::Zoomed($v.h)) { [void][AM]::ShowWindow($v.h, 4); Start-Sleep -Milliseconds 150; [void][AM]::ShowWindow($v.h, 9) }
  }
}
function Colocar($app, $v, $x, $y, $w, $h, $etq) {
  if (-not $v) { [void]$informe.Add(@{ app = $app; etiqueta = $etq; ok = $false; detalle = 'no se encontro la ventana' }); return $false }
  $objetivo = @{ x = $x; y = $y; w = $w; h = $h }
  if ($DryRun) { [void]$informe.Add(@{ app = $app; etiqueta = $etq; ok = $true; simulado = $true; objetivo = $objetivo }); return $true }
  Restaurar $v
  for ($i = 0; $i -lt 3; $i++) { [void][AM]::Put($v.h, $x, $y, $w, $h); Start-Sleep -Milliseconds 220 }
  $r = Rect $v
  $ok = ([math]::Abs($r.x - $x) -le 8 -and [math]::Abs($r.y - $y) -le 8 -and [math]::Abs($r.w - $w) -le 24 -and [math]::Abs($r.h - $h) -le 24)
  $e = @{ app = $app; etiqueta = $etq; ok = $ok; objetivo = $objetivo; real = $r }
  if (-not $ok) { $e.detalle = 'la app no respeta el tamano exacto (minimo propio o aun no esta lista)' }
  [void]$informe.Add($e)
  return $ok
}
function Minimizar($apps) {
  foreach ($v in @(Ventanas | Where-Object { $_.app -in $apps -and -not $_.min })) {
    if (-not $DryRun) {
      if ($v.app -eq 'player') { [void][AM]::MinNoActivate($v.h) } else { [void][AM]::ShowWindow($v.h, 7) }
    }
    [void]$informe.Add(@{ app = $v.app; etiqueta = 'minimizada'; ok = $true; simulado = [bool]$DryRun })
  }
}

# Cierra SOLO la ventana del emulador de hackeo (WM_CLOSE; perfil chrome-hackeo). No toca ninguna otra app.
function CerrarHackeo {
  $hs = @(Ventanas | Where-Object { $_.app -eq 'hackeo' })
  if (-not $hs.Count) { return 0 }
  if ($DryRun) { [void]$informe.Add(@{ app = 'hackeo'; etiqueta = 'emulador cerrado'; ok = $true; simulado = $true }); return $hs.Count }
  foreach ($v in $hs) { [void][AM]::Cerrar($v.h) }
  for ($i = 0; $i -lt 20 -and @(Ventanas | Where-Object { $_.app -eq 'hackeo' }).Count; $i++) { Start-Sleep -Milliseconds 300 }
  # Si Chrome no cierra solo (perfil chrome-hackeo, nuestro), se termina ese proceso y solo ese.
  if (@(Ventanas | Where-Object { $_.app -eq 'hackeo' }).Count) {
    Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -match 'chrome-hackeo' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
  }
  [void]$informe.Add(@{ app = 'hackeo'; etiqueta = 'emulador cerrado'; ok = (-not @(Ventanas | Where-Object { $_.app -eq 'hackeo' }).Count) })
  return $hs.Count
}

# ---- Estado ----
if ($Modo -eq 'estado') {
  $ven = @(Ventanas | ForEach-Object { @{ app = $_.app; titulo = $_.titulo; minimizada = $_.min; rect = (Rect $_) } })
  Salir @{ ok = $true; pc = $Pc; modo = 'estado'; grupo = $Grupo; monitores = @($mons | ForEach-Object { @{ x = $_.x; y = $_.y; w = $_.w; h = $_.h; trabajo = @{ x = $_.wx; y = $_.wy; w = $_.ww; h = $_.wh } } }); ventanas = $ven }
}

# ---- WIN95 (t1312u): abre Win95 con la llave de dispositivo y nada mas (no coloca, no minimiza, no toca el player) ----
if ($Modo -eq 'win95') {
  if (-not $DryRun) { AbrirWin95 }
  Salir @{ ok = $true; pc = $Pc; modo = 'win95'; simulado = [bool]$DryRun; detalle = 'Win95 abierto con la llave de dispositivo (si existe); sin tocar nada mas' }
}

# ---- KIOSKO ----
if ($Modo -eq 'kiosko') {
  [void](CerrarHackeo)
  function PlayersEnPantalla { @(Ventanas | Where-Object { $_.app -eq 'player' -and -not $_.min -and (EnPantalla (Rect $_)) }) }
  $player = @(Ventanas | Where-Object { $_.app -eq 'player' })
  if (-not $DryRun -and @($player | Where-Object min).Count) { foreach ($v in @($player | Where-Object min)) { [void][AM]::ShowWindow($v.h, 9) }; Start-Sleep -Milliseconds 400; $player = @(Ventanas | Where-Object { $_.app -eq 'player' }) }
  if (-not (PlayersEnPantalla).Count -and -not $DryRun) {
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
  Minimizar @('grok', 'claude', 'codex', 'chrome', 'terminal', 'smith')
  if (-not $DryRun) { GuardarUltimo 'kiosko' }
  $r = @{ ok = $true; pc = $Pc; modo = 'kiosko'; grupo = $Grupo; simulado = [bool]$DryRun; player = 'visible'; ventanas = $informe }
  if ($nota.Count) { $r.nota = ($nota -join '; ') }
  Salir $r
}

# ---- HACKEO ----
if ($Modo -eq 'hackeo') {
  $chromeExe = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  if (-not (Test-Path $chromeExe)) { $chromeExe = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe' }
  $pagina = 'C:\ProgramData\AdmiraNeXT\hackeo\hackeo.html'
  if (-not (Test-Path $chromeExe)) { Salir @{ ok = $false; pc = $Pc; modo = 'hackeo'; grupo = $Grupo; detalle = 'Chrome no esta instalado en este equipo' } }
  if (-not (Test-Path $pagina)) { Salir @{ ok = $false; pc = $Pc; modo = 'hackeo'; grupo = $Grupo; detalle = 'falta el emulador (hackeo.html)' } }
  # Zona: ultrawide = columna central ancha (25/50/25) a toda la altura del monitor; dos monitores = monitor derecho entero.
  if ($GrupoEfectivo -eq 'doble' -and $mons.Count -ge 2) {
    $d = $mons[$mons.Count - 1]
    $zx = $d.x; $zy = $d.y; $zw = $d.w; $zh = $d.h; $zonaTxt = 'monitor derecho'; $zonaQ = 'derecha'
  } else {
    $m = $mons | Where-Object primario | Select-Object -First 1; if (-not $m) { $m = $mons[0] }
    $lado = [int]($m.w / 4)
    $zx = $m.x + $lado; $zy = $m.y; $zw = $m.w - 2 * $lado; $zh = $m.h; $zonaTxt = 'zona central de la ultrawide'; $zonaQ = 'centro'
  }
  $objetivo = @{ x = $zx; y = $zy; w = $zw; h = $zh }
  # Proyecto de este equipo: cada AdmiraNeXT enseña el codigo de uno distinto.
  $porPc = @{ '01' = 'studio'; '02' = 'store'; '03' = 'tv'; '04' = 'app'; '05' = 'biz' }
  $nn = ([string]$Pc -replace '[^0-9]', ''); if ($nn.Length -eq 1) { $nn = '0' + $nn }
  if (-not $Proyecto) { $Proyecto = $(if ($porPc.ContainsKey($nn)) { $porPc[$nn] } else { 'studio' }) }
  $yaHay = @(Ventanas | Where-Object { $_.app -eq 'hackeo' })
  if ($DryRun) {
    [void]$informe.Add(@{ app = 'hackeo'; etiqueta = $zonaTxt; ok = $true; simulado = $true; objetivo = $objetivo; yaAbierto = [bool]$yaHay.Count; proyecto = $Proyecto; velocidad = $Velocidad; guion = $Guion })
    Salir @{ ok = $true; pc = $Pc; modo = 'hackeo'; grupo = $Grupo; simulado = $true; zona = $zonaTxt; ventanas = $informe }
  }
  # Si ya habia un emulador (otros ajustes), se cierra y se abre con los nuevos: solo la ventana chrome-hackeo.
  if ($yaHay.Count) { [void](CerrarHackeo); $yaHay = @() }
  if (-not $yaHay.Count) {
    $perfil = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\chrome-hackeo'
    New-Item -ItemType Directory -Force -Path $perfil | Out-Null
    $url = 'file:///C:/ProgramData/AdmiraNeXT/hackeo/hackeo.html?pc=' + $Pc + '&zona=' + $zonaQ + '&proj=' + $Proyecto + '&vel=' + $Velocidad + '&guion=' + $Guion
    # Dos monitores: kiosko (pantalla completa del monitor derecho). Ultrawide: ventana --app sin marco colocada en la zona central
    # (un kiosko ocuparia los 3840 px y taparia Grok Bot y Codex).
    $ar = @("--user-data-dir=$perfil", '--no-first-run', '--no-default-browser-check', '--disable-session-crash-bubble', '--noerrdialogs', '--disable-infobars',
            "--window-position=$zx,$zy", "--window-size=$zw,$zh")
    if ($zonaQ -eq 'derecha') { $ar += @('--kiosk', $url) } else { $ar += "--app=$url" }
    Start-Process -FilePath $chromeExe -ArgumentList $ar | Out-Null
    for ($i = 0; $i -lt 60 -and -not @(Ventanas | Where-Object { $_.app -eq 'hackeo' }).Count; $i++) { Start-Sleep -Milliseconds 500 }
  }
  $v = @(Ventanas | Where-Object { $_.app -eq 'hackeo' })[0]
  $ok = $false
  if ($v) {
    if ($v.min) { [void][AM]::ShowWindow($v.h, 9); Start-Sleep -Milliseconds 300 }
    for ($i = 0; $i -lt 3; $i++) { [void][AM]::Put($v.h, $zx, $zy, $zw, $zh); [AM]::Arriba($v.h); Start-Sleep -Milliseconds 400 }
    $r = Rect $v
    $ok = ([math]::Abs($r.x - $zx) -le 8 -and [math]::Abs($r.y - $zy) -le 8 -and [math]::Abs($r.w - $zw) -le 24 -and [math]::Abs($r.h - $zh) -le 24)
    $e = @{ app = 'hackeo'; etiqueta = $zonaTxt; ok = $ok; objetivo = $objetivo; real = $r }
    if (-not $ok) { $e.detalle = 'la ventana no ocupa exactamente la zona' }
    [void]$informe.Add($e)
  } else {
    [void]$informe.Add(@{ app = 'hackeo'; etiqueta = $zonaTxt; ok = $false; detalle = 'la ventana del emulador no aparecio' })
  }
  LogLine "PC=$Pc hackeo ok=$ok zona=$zonaTxt proyecto=$Proyecto vel=$Velocidad guion=$Guion"
  # No se guarda como ultimo modo: tras un reinicio vuelve el modo kiosko o trabajo de antes.
  Salir @{ ok = $ok; pc = $Pc; modo = 'hackeo'; grupo = $Grupo; simulado = $false; zona = $zonaTxt; proyecto = $Proyecto; velocidad = $Velocidad; guion = $Guion; ventanas = $informe }
}

# ---- TRABAJO ----
[void](CerrarHackeo)
Minimizar @('player')
if (-not $DryRun -and [AM]::BarraOculta()) { [AM]::MostrarBarra(); $nota += 'la barra de tareas estaba oculta por el kiosko: se ha vuelto a mostrar' }
# En el equipo de dos monitores, la otra app de agente (Claude en 04, Codex en 02) no debe tapar el reparto.
$otra = if ($Pc -eq '02') { 'codex' } elseif ($Pc -eq '04') { 'claude' } else { $null }
if ($otra) { Minimizar @($otra) }

function RepartoTrabajo {
  $script:informe = New-Object System.Collections.ArrayList
  $monsLocal = RecargarMonitores
  if ($monsLocal.Count) { $script:mons = $monsLocal }
  $ch = Asegurar 'chrome'
  $gk = Asegurar 'grok'
  $okTodo = $true
  if ($GrupoEfectivo -eq 'doble' -and $script:mons.Count -ge 2) {
    $izq = $script:mons[0]; $der = $script:mons[$script:mons.Count - 1]
    $app2 = if ($Pc -eq '02') { 'claude' } else { 'codex' }
    $ap = Asegurar $app2
    $mitad = [int]($izq.ww / 2)
    if (-not (Colocar 'chrome' $ch $der.wx $der.wy $der.ww $der.wh 'navegador · monitor derecho')) { $okTodo = $false }
    if (-not (Colocar 'grok' $gk $izq.wx $izq.wy $mitad $izq.wh 'Grok Bot · monitor izquierdo, mitad izquierda')) { $okTodo = $false }
    $et = if ($app2 -eq 'claude') { 'Claude con ' + $agenteNombre } else { 'Codex (ChatGPT) con ' + $agenteNombre }
    if (-not (Colocar $app2 $ap ($izq.wx + $mitad) $izq.wy ($izq.ww - $mitad) $izq.wh ($et + ' · monitor izquierdo, mitad derecha'))) { $okTodo = $false }
  } else {
    $m = $script:mons | Where-Object primario | Select-Object -First 1; if (-not $m) { $m = $script:mons[0] }
    if ($agente -eq 'ninguno') {
      $a = [int]($m.ww / 2)
      if (-not (Colocar 'grok' $gk $m.wx $m.wy $a $m.wh 'Grok Bot · mitad izquierda')) { $okTodo = $false }
      if (-not (Colocar 'chrome' $ch ($m.wx + $a) $m.wy ($m.ww - $a) $m.wh 'navegador · mitad derecha')) { $okTodo = $false }
    } else {
      $ap = Asegurar $agente
      $lado = [int]($m.ww / 4)
      $centro = $m.ww - 2 * $lado
      $xDer = $m.wx + $lado + $centro
      # 03 (t500u): columna derecha partida en dos: app de agente arriba y la CLI de Smith (encargo-smith.ps1) abajo.
      $partida = ($Pc -eq '03')
      $hAg = if ($partida) { [int]($m.wh / 2) } else { $m.wh }
      if (-not (Colocar 'grok' $gk $m.wx $m.wy $lado $m.wh 'Grok Bot · columna izquierda')) { $okTodo = $false }
      if (-not (Colocar 'chrome' $ch ($m.wx + $lado) $m.wy $centro $m.wh 'navegador · columna central ancha')) { $okTodo = $false }
      $et = if ($agente -eq 'claude') { 'Claude (DeepAgent)' } else { 'Codex (DeepAgent)' }
      $okAg = Colocar $agente $ap $xDer $m.wy $lado $hAg ($et + $(if ($partida) { ' · columna derecha, mitad superior' } else { ' · columna derecha' }))
      if ($partida) {
        # Codex (ChatGPT) no baja de ~600 px de alto: si es asi, se acepta ese alto y la CLI de Smith ocupa el resto de la columna.
        $ult = $informe[$informe.Count - 1]
        if (-not $okAg -and $ult.real -and [math]::Abs($ult.real.x - $xDer) -le 8 -and [math]::Abs($ult.real.w - $lado) -le 24 -and $ult.real.h -gt $hAg -and $ult.real.h -le 700) {
          $hAg = [int]$ult.real.h; $ult.ok = $true; $ult.detalle = 'la app tiene un alto minimo propio; la CLI de Smith ocupa el resto de la columna'; $okAg = $true
        }
        $sm = Primera 'smith'
        if ($sm) { [void](Colocar 'smith' $sm $xDer ($m.wy + $hAg) $lado ($m.wh - $hAg) 'CLI de Smith · columna derecha, mitad inferior') }
      }
      if (-not $okAg) { $okTodo = $false }
    }
  }
  if ($otra) { Minimizar @($otra) }
  return $okTodo
}

$pases = if ($EsperaArranque) { 6 } else { 4 }
$pausas = if ($EsperaArranque) { @(0, 2, 4, 7, 11, 16) } else { @(0, 2, 5, 9) }
$todoOk = $false
$ultimoInforme = $null
for ($p = 0; $p -lt $pases; $p++) {
  if ($pausas[$p] -gt 0) { Start-Sleep -Seconds $pausas[$p] }
  $todoOk = RepartoTrabajo
  $ultimoInforme = @($informe)
  LogLine "PC=$Pc pase=$($p+1)/$pases ok=$todoOk"
  if ($todoOk -and $p -ge 1) { break }
}
$informe = New-Object System.Collections.ArrayList
foreach ($e in $ultimoInforme) { [void]$informe.Add($e) }
if (-not $DryRun) { GuardarUltimo 'trabajo' }
$r = @{ ok = $todoOk; pc = $Pc; modo = 'trabajo'; grupo = $GrupoEfectivo; simulado = [bool]$DryRun; ventanas = $informe }
if ($nota.Count) { $r.nota = ($nota -join '; ') }
Salir $r
