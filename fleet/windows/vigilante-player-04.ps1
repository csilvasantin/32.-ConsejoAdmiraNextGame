# AdmiraNeXT Â· Vigilante Player â€” el player Admira Signage siempre por encima de todo.
# - Cada ~2 s, si el usuario lleva > IdleSec sin tocar teclado/ratÃ³n: cierra paneles de sistema
#   (Inicio, Buscar, ajustes rÃ¡pidos, notificaciones, Proyectar, widgets, vista de tareas) y
#   vuelve a poner el player delante (restaurar si minimizado, HWND_TOPMOST, foreground).
# - Escape (hook LL que NO se traga la tecla): cierra paneles, minimiza la ventana no-player
#   en primer plano y reafirma el player.
# - Cola de Ã³rdenes propia: GET https://api.admira.store/locations/cmd?id=<Id> (no la del player).
#   quit  -> pausa el vigilante, cierra el player y deja el escritorio (persistente tras reinicio).
#   start -> relanza el player como arranca normalmente (Start-ScheduledTask <PlayerTask>) y reanuda.
param(
  [string]$Id = ($env:COMPUTERNAME.ToLower() + '-vigilante'),
  [string]$PlayerTask = '',
  [int]$IdleSec = 30,
  [string]$Dir = 'C:\AdmiraNeXT'
)
$ClassicExe = 'C:\admira\admira.exe'
$ErrorActionPreference = 'Continue'
$mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXTVigilantePlayer')
if (-not $mutex.WaitOne(0)) { exit 0 }

$Log = Join-Path $Dir 'vigilante.log'
$StateFile = Join-Path $Dir 'vigilante-state.json'
$WorkModeFlag = Join-Path $Dir 'modo-trabajo-local.flag'
function L([string]$m) {
  try {
    if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 1MB) { Move-Item $Log "$Log.old" -Force }
    Add-Content -Path $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) -Encoding UTF8
  } catch {}
}

Add-Type -TypeDefinition @"
using System; using System.Text; using System.Threading; using System.Diagnostics;
using System.Runtime.InteropServices;
public static class VG {
  public delegate IntPtr LLProc(int n, IntPtr w, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct KB { public uint vk, scan, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct LII { public uint cbSize, dwTime; }
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public int x, y; }
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, LLProc fn, IntPtr mod, uint tid);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string n);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII i);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte sc, uint f, UIntPtr x);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  static int escCount = 0; static volatile int selfUntil = 0; public static void Esc() { selfUntil = Environment.TickCount + 400; keybd_event(0x1B,0,0,UIntPtr.Zero); keybd_event(0x1B,0,2,UIntPtr.Zero); } public static int EscCount { get { return Thread.VolatileRead(ref escCount); } }
  static LLProc proc; static IntPtr hook = IntPtr.Zero;
  static IntPtr Cb(int n, IntPtr w, IntPtr l) {
    if (n >= 0 && (int)w == 0x0100) { // WM_KEYDOWN
      KB k = (KB)Marshal.PtrToStructure(l, typeof(KB));
      if (k.vk == 0x1B && unchecked(Environment.TickCount - selfUntil) > 0) Interlocked.Increment(ref escCount); // cuenta tambiÃ©n AnyDesk/remoto; ignora solo las nuestras
    }
    return CallNextHookEx(hook, n, w, l); // nunca se traga la tecla
  }
  public static void StartHook() {
    Thread t = new Thread(() => {
      proc = Cb;
      hook = SetWindowsHookEx(13, proc, GetModuleHandle(null), 0);
      MSG m; while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) { }
    });
    t.IsBackground = true; t.Start();
  }
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  public static IntPtr[] AllVisible() {
    var l = new System.Collections.Generic.List<IntPtr>();
    EnumWindows((h, x) => { if (IsWindowVisible(h) && !Cloaked(h)) { R r; GetWindowRect(h, out r); if (r.Rt - r.L > 50 && r.B - r.T > 50) l.Add(h); } return true; }, IntPtr.Zero);
    return l.ToArray();
  }
  public static int HideTooltips() {
    int n = 0;
    EnumWindows((h, x) => { if (IsWindowVisible(h)) { string c = Cls(h); if (c == "tooltips_class32" || c == "Xaml_WindowedPopupClass") { ShowWindow(h, 0); n++; } } return true; }, IntPtr.Zero);
    return n;
  }
  // --- cursor: nunca se oculta (Carlos, 30-12-2026). Solo se restauran los cursores por defecto ---
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X, Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, IntPtr c, uint d);
  public static volatile bool CursorHidden = false;
  public static bool RestoreCursor() { CursorHidden = false; return SystemParametersInfo(0x57, 0, IntPtr.Zero, 0); }
  public static bool HookOk() { return hook != IntPtr.Zero; }
  public static int IdleMs() { LII i = new LII(); i.cbSize = (uint)Marshal.SizeOf(i); GetLastInputInfo(ref i); return (int)((uint)Environment.TickCount - i.dwTime); }
  public static bool Cloaked(IntPtr h) { int v = 0; DwmGetWindowAttribute(h, 14, out v, 4); return v != 0; }
  public static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  public static string Cls(IntPtr h) { StringBuilder s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  public static string Txt(IntPtr h) { StringBuilder s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }
  // ventanas visibles por encima de 'p' en el orden Z que lo solapan
  public static IntPtr[] Above(IntPtr p) {
    var list = new System.Collections.Generic.List<IntPtr>(); R pr; GetWindowRect(p, out pr);
    IntPtr h = GetWindow(p, 3); int guard = 0; // GW_HWNDPREV
    while (h != IntPtr.Zero && guard++ < 2000) {
      if (IsWindowVisible(h) && !Cloaked(h)) {
        R r; GetWindowRect(h, out r);
        int w = r.Rt - r.L, hh = r.B - r.T;
        if ((GetWindowLong(h, -20) & 0x20) == 0 && w > 50 && hh > 50 && r.L < pr.Rt && r.Rt > pr.L && r.T < pr.B && r.B > pr.T) list.Add(h);
      }
      h = GetWindow(h, 3);
    }
    return list.ToArray();
  }
}
"@ -ErrorAction Stop

$Panels = 'StartMenuExperienceHost','SearchHost','SearchApp','SearchUI','ShellExperienceHost','ShellHost','Widgets','WidgetBoard','MiniSearchHost'
$PanelClasses = 'MultitaskingViewFrame','XamlExplorerHostIslandWindow','Windows.UI.Core.CoreWindow','Shell_Flyout','NotifyIconOverflowWindow','TopLevelWindowForOverflowXamlIsland'
$MySession = (Get-Process -Id $PID).SessionId
$HWND_TOPMOST = [IntPtr](-1)

function Load-State {
  $s = @{ paused = $false; lastCid = 0; init = $false }
  if (Test-Path $StateFile) { try { $j = Get-Content $StateFile -Raw | ConvertFrom-Json; $s.paused = [bool]$j.paused; $s.lastCid = [long]$j.lastCid; $s.init = $true } catch {} }
  $s
}
function Save-State { try { @{ paused = $script:St.paused; lastCid = $script:St.lastCid; id = $Id; playerTask = $PlayerTask; updated = (Get-Date).ToString('s') } | ConvertTo-Json | Set-Content $StateFile -Encoding UTF8 } catch {} }

function Get-Player {
  $best = [IntPtr]::Zero
  foreach ($p in Get-Process 'Admira Signage' -EA 0) {
    if ($p.SessionId -ne $MySession -or $p.MainWindowHandle -eq 0) { continue }
    $h = [IntPtr]$p.MainWindowHandle
    if ([VG]::Txt($h) -match 'Signage|Admira\.tv') { return $h }
    if ($best -eq [IntPtr]::Zero) { $best = $h }
  }
  if ($best -ne [IntPtr]::Zero) { return $best }
  # Player Chrome kiosk del 04 (perfil dedicado signage04-chrome)
  foreach ($c in @(Get-Chrome04)) {
    $cp = [int]$c.ProcessId
    foreach ($h in [VG]::AllVisible()) {
      if ([VG]::Pid($h) -eq $cp -and [VG]::Cls($h) -eq 'Chrome_WidgetWin_1' -and [VG]::Txt($h) -ne '') { return $h }
    }
    try { $pr = Get-Process -Id $cp -EA Stop; if ($pr.MainWindowHandle -ne 0) { return [IntPtr]$pr.MainWindowHandle } } catch {}
  }
  [IntPtr]::Zero
}
function Get-Chrome04 {
  $now = Get-Date
  if ($null -eq $script:ch04At -or ($now - $script:ch04At).TotalSeconds -ge 5) {
    $script:ch04 = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object {
      $_.CommandLine -and $_.CommandLine -notmatch '--type=' -and
      (($_.CommandLine.Replace('"','') + ' ') -like '*--user-data-dir=C:\AdmiraNeXT\signage04-chrome *')
    })
    $script:ch04At = $now
  }
  $script:ch04
}
function Is-PlayerWin([IntPtr]$h) {
  try {
    $wp = [VG]::Pid($h)
    $pn = (Get-Process -Id $wp -EA Stop).ProcessName
    if ($pn -eq 'Admira Signage') { return $true }
    if ($pn -eq 'chrome') { foreach ($c in @(Get-Chrome04)) { if ([int]$c.ProcessId -eq $wp) { return $true } } }
    $false
  } catch { $false }
}
function Proc-Of([IntPtr]$h) { try { Get-Process -Id ([VG]::Pid($h)) -EA Stop } catch { $null } }
function Is-Panel([IntPtr]$h) {
  $p = Proc-Of $h; if (-not $p) { return $false }
  if ($Panels -contains $p.ProcessName) { return $true }
  if ($p.ProcessName -eq 'explorer' -and ($PanelClasses -contains [VG]::Cls($h))) { return $true }
  $false
}
function Visible-Panels {
  # Los paneles de shell (Inicio, Buscar, ajustes rÃ¡pidos...) viven en bandas Z propias: no basta con el orden Z.
  # SeÃ±ales: 1) la ventana en primer plano es de un host de panel; 2) ventanas visibles, no "cloaked", de esos hosts.
  $r = @()
  $fg = [VG]::GetForegroundWindow()
  if ($fg -ne [IntPtr]::Zero -and (Is-Panel $fg)) { $r += $fg }
  foreach ($h in [VG]::AllVisible()) { if ($r -notcontains $h -and (Is-Panel $h)) { $r += $h } }
  $r
}
function Get-VisibleTop {
  $p = Get-Player
  if ($p -ne [IntPtr]::Zero) { return [VG]::Above($p) }
  @()
}
function Close-Panels([string]$why) {
  $pan = @(Visible-Panels); if ($pan.Count -eq 0) { return 0 }
  $desc = ($pan | % { $pp = Proc-Of $_; "$($pp.ProcessName)/$([VG]::Cls($_))" }) -join ', '
  # 1) Escape al panel si estÃ¡ en primer plano
  $fg = [VG]::GetForegroundWindow()
  if ($pan -contains $fg) { [VG]::Esc(); Start-Sleep -Milliseconds 400 }
  # 2) si sigue visible: cerrar el host (Windows lo relanza oculto). Nunca explorer.
  foreach ($h in @(Visible-Panels)) {
    $pp = Proc-Of $h
    if ($pp -and $pp.ProcessName -ne 'explorer' -and $pp.SessionId -eq $MySession) { try { Stop-Process -Id $pp.Id -Force -EA Stop } catch {} }
    elseif ($pp -and $pp.ProcessName -eq 'explorer' -and $h -eq [VG]::GetForegroundWindow()) { [VG]::Esc() }
  }
  L "[$why] paneles cerrados: $desc"
  $pan.Count
}
function Assert-Player([string]$why, [bool]$force) {
  if (Screensaver-Activo) { return }
  $p = Get-Player; if ($p -eq [IntPtr]::Zero) { return }
  $fg = [VG]::GetForegroundWindow()
  $top = ([VG]::GetWindowLong($p, -20) -band 8) -ne 0
  $iconic = [VG]::IsIconic($p)
  $above = @([VG]::Above($p) | ? { -not (Is-PlayerWin $_) })
  $fgOk = ($fg -eq $p) -or (Is-PlayerWin $fg)
  if (-not $force -and $top -and -not $iconic -and $above.Count -eq 0 -and ($fgOk -or $why -eq 'inactivo')) { return }
  if ($iconic) { [VG]::ShowWindow($p, 9) | Out-Null }
  # ventanas "siempre encima" de otras apps que tapan el player (p.ej. C:\admira\admira.exe 'player' en 02): bajarlas a no-topmost (no se cierran)
  foreach ($h in $above) {
    $pp0 = Proc-Of $h
    if ($pp0 -and ($pp0.ProcessName -in 'admira','AdmiraVertical01b')) { continue }
    $ex = [VG]::GetWindowLong($h, -20)
    if (($ex -band 8) -ne 0 -and ($ex -band 0x20) -eq 0 -and -not (Is-Panel $h) -and ([VG]::Cls($h) -notin 'Shell_TrayWnd','Shell_SecondaryTrayWnd')) {
      [VG]::SetWindowPos($h, [IntPtr](-2), 0,0,0,0, 0x0013) | Out-Null
      $pp = Proc-Of $h; $k = "$($pp.ProcessName)/$([VG]::Cls($h))"
      if ($script:demoted -notcontains $k) { L "[$why] bajada de topmost: $k '$([VG]::Txt($h))'"; $script:demoted += $k }
    }
  }
  [VG]::SetWindowPos($p, $HWND_TOPMOST, 0,0,0,0, 0x0013) | Out-Null   # NOSIZE|NOMOVE|NOACTIVATE
  if (-not $fgOk) {
    if ($why -ne 'inactivo') { [VG]::keybd_event(0x12,0,0,[UIntPtr]::Zero); [VG]::keybd_event(0x12,0,2,[UIntPtr]::Zero) }  # sin disparar salvapantallas
    [VG]::SetForegroundWindow($p) | Out-Null; [VG]::BringWindowToTop($p) | Out-Null
  }
  $ab = ($above | % { $pp = Proc-Of $_; "$($pp.ProcessName)/$([VG]::Cls($_))" }) -join ', '
  if ($script:lastAssertMsg -ne "$why|$ab|$top|$iconic|$fgOk" -or ((Get-Date) - $script:lastAssertAt).TotalSeconds -gt 300) {
    L "[$why] player reafirmado (topmost=$top iconic=$iconic fgOk=$fgOk encima=[$ab])"
    $script:lastAssertMsg = "$why|$ab|$top|$iconic|$fgOk"; $script:lastAssertAt = Get-Date
  }
}
function On-Escape {
  Close-Panels 'escape' | Out-Null
  $fg = [VG]::GetForegroundWindow(); $p = Get-Player
  if ($p -ne [IntPtr]::Zero -and $fg -ne [IntPtr]::Zero -and $fg -ne $p -and -not (Is-PlayerWin $fg)) {
    $pp = Proc-Of $fg; $cls = [VG]::Cls($fg)
    $shell = $pp -and $pp.ProcessName -eq 'explorer' -and ($cls -in 'Shell_TrayWnd','Progman','WorkerW','Shell_SecondaryTrayWnd')
    if ($pp -and -not $shell) {
      [VG]::ShowWindow($fg, 6) | Out-Null  # SW_MINIMIZE (no se pierde nada)
      L "[escape] minimizada $($pp.ProcessName)/$cls '$([VG]::Txt($fg))'"
    }
  }
  Assert-Player 'escape' $true
}

# --- cola de Ã³rdenes propia ---
$Api = 'https://api.admira.store/locations/cmd'
function Ack($c, [string]$status) {
  try { Invoke-RestMethod -Method Post -Uri "$Api/ack" -ContentType 'application/json' -TimeoutSec 4 -Body (@{ id=$Id; screen=$Id; cid=$c.cid; action=$c.action; status=$status } | ConvertTo-Json -Compress) | Out-Null } catch { L "ack error: $($_.Exception.Message)" }
}
function Get-ReleasePlayers {
  Get-Process -Name 'Admira Signage','AdmiraVertical01b' -ErrorAction SilentlyContinue |
    Where-Object SessionId -EQ $MySession
}
function Stop-Player {
  $players = @(Get-ReleasePlayers)
  foreach ($player in $players) {
    if ($player.MainWindowHandle -ne 0) { try { $player.CloseMainWindow() | Out-Null } catch {} }
  }
  if ($players) { Start-Sleep -Milliseconds 1200 }
  $forced = @(Get-ReleasePlayers)
  foreach ($player in $forced) { Stop-Process -InputObject $player -Force -ErrorAction SilentlyContinue }
  $deadline = (Get-Date).AddSeconds(2)
  while ((Get-Date) -lt $deadline -and (Get-ReleasePlayers)) { Start-Sleep -Milliseconds 150 }
  $remaining = @(Get-ReleasePlayers)
  if ($remaining) { throw "Players que siguen activos: $($remaining.ProcessName -join ', ')" }
  "cerrados=$($players.Count) quedan=0"
}
function Wait-And-AssertPlayer([string]$why, [int]$maxSec = 12) {
  $deadline = (Get-Date).AddSeconds($maxSec)
  while ((Get-Date) -lt $deadline) {
    $p = Get-Player
    if ($p -ne [IntPtr]::Zero) { Start-Sleep -Milliseconds 400; Assert-Player $why $true; return $true }
    Start-Sleep -Milliseconds 300
  }
  return $false
}
function Start-Player {
  if ($env:COMPUTERNAME -eq 'ADMIRANEXT04') {
    $launcher04 = 'C:\ProgramData\AdmiraNeXT\canal-04-kiosk.ps1'
    if (-not (Test-Path -LiteralPath $launcher04)) { throw "Falta $launcher04" }
    $r04 = & 'C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File $launcher04
    $script:ch04At = $null
    $ok04 = Wait-And-AssertPlayer 'start' 12
    return "$r04 (ontop=$ok04)"
  }
  if (Get-Process 'Admira Signage' -EA 0 | ? { $_.SessionId -eq $MySession -and $_.MainWindowHandle -ne 0 }) { Assert-Player 'start' $true; return 'ya estaba en marcha (restaurado)' }
  $chExisting = Get-CimInstance Win32_Process -EA 0 | ? { $_.Name -eq 'chrome.exe' -and $_.CommandLine -like '*signage04-chrome*' -and $_.CommandLine -notlike '*--type=*' }
  if ($chExisting) { return 'chrome signage04 ya estaba en marcha' }
  $launched = ''
  if ($PlayerTask -and (Get-ScheduledTask -TaskName $PlayerTask -EA 0)) { Start-ScheduledTask -TaskName $PlayerTask; $launched = "Start-ScheduledTask $PlayerTask" }
  else {
    $exe = Join-Path $env:LOCALAPPDATA 'Programs\Admira Signage\Admira Signage.exe'
    if (Test-Path $exe) {
      try { Start-Process $exe -ArgumentList '--span' -EA Stop; $launched = "Direct: $exe --span" } catch {}
    }
    if (-not $launched) {
      $chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
      if (Test-Path $chrome) {
        $args = '--user-data-dir="C:\AdmiraNeXT\signage04-chrome" --user-agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 AdmiraWindowsPlayer/1.0" --kiosk --app="https://admira.tv/canal.html?embed=mupi&screen=admiranext04-a&circuit=planeta7-portaventura&muted=1" --window-position=-2560,0 --window-size=5120,1440 --autoplay-policy=no-user-gesture-required --no-first-run --no-default-browser-check --disable-session-crashed-bubble --disable-features=Translate --disable-background-timer-throttling --disable-renderer-backgrounding'
        Start-Process $chrome -ArgumentList $args
        $launched = 'Chrome kiosk fallback (Admira Signage.exe bloqueado por Control de aplicaciones)'
      } else { throw 'no encuentro como arrancar el player' }
    }
  }
  $okTop = Wait-And-AssertPlayer 'start' 12
  return "$launched (ontop=$okTop)"
}
function Show-ClassicVertical {
  if (-not (Test-Path -LiteralPath $ClassicExe -PathType Leaf)) { throw "No existe el player de admira.com: $ClassicExe" }
  Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop
  $screens = @([Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Height -gt $_.Bounds.Width })
  if ($screens.Count -ne 1) { throw 'No hay un Ãºnico monitor vertical para admira.com.' }
  $bounds = $screens[0].Bounds
  $name = [IO.Path]::GetFileNameWithoutExtension($ClassicExe)
  $running = @(Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $MySession -and $_.Path -ieq $ClassicExe })
  if (-not $running) {
    Start-Process -FilePath $ClassicExe -WorkingDirectory (Split-Path -Parent $ClassicExe) -ErrorAction Stop
  }
  $deadline = (Get-Date).AddSeconds(6)
  do {
    $player = Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object {
      $_.SessionId -eq $MySession -and $_.Path -ieq $ClassicExe -and
      $_.MainWindowHandle -ne [IntPtr]::Zero -and $_.MainWindowTitle -match '^(player|admira)$'
    } | Select-Object -First 1
    if ($player) {
      $window = $player.MainWindowHandle
      if ([VG]::IsIconic($window)) { [VG]::ShowWindow($window, 9) | Out-Null }
      if ([VG]::SetWindowPos($window, [IntPtr](-1), $bounds.X, $bounds.Y, $bounds.Width, $bounds.Height, 0x0050)) {
        $rect = New-Object VG+R
        if ([VG]::IsWindowVisible($window) -and [VG]::GetWindowRect($window, [ref]$rect) -and
            [Math]::Abs($rect.L - $bounds.Left) -le 8 -and [Math]::Abs($rect.T - $bounds.Top) -le 8 -and
            [Math]::Abs($rect.Rt - $bounds.Right) -le 8 -and [Math]::Abs($rect.B - $bounds.Bottom) -le 8) {
          return "admira.com visible en $($screens[0].DeviceName)"
        }
      }
    }
    Start-Sleep -Milliseconds 200
  } while ((Get-Date) -lt $deadline)
  throw 'El player de admira.com no quedÃ³ visible en el monitor vertical.'
}

function Turn-OffMonitors {
  $script:cenicientaAt = Get-Date
  [VG]::PostMessage([IntPtr]0xFFFF, 0x0112, [IntPtr]0xF170, [IntPtr]2) | Out-Null
  return 'monitores apagados (SC_MONITORPOWER=2)'
}

Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class VGW {
  [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, UIntPtr e);
}
"@
function Turn-OnMonitors {
  $script:cenicientaAt = $null
  [VGW]::SetThreadExecutionState(3) | Out-Null
  [VG]::PostMessage([IntPtr]0xFFFF, 0x0112, [IntPtr]0xF170, [IntPtr](-1)) | Out-Null
  [VGW]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [VGW]::mouse_event(1, -1, 0, 0, [UIntPtr]::Zero)
  return 'monitores despertados'
}

function Poll-Queue {
  try { $r = Invoke-RestMethod -Uri "$Api`?id=$Id" -TimeoutSec 4 } catch { return }
  if (-not $script:St.init) { $script:St.lastCid = [long]$r.seq; $script:St.init = $true; Save-State; L "cola $Id inicializada en seq=$($r.seq)"; return }
  foreach ($c in @($r.commands | Sort-Object cid)) {
    if ([long]$c.cid -le $script:St.lastCid) { continue }
    $script:St.lastCid = [long]$c.cid; Save-State
    $age = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - [long]$c.ts
    if ($age -gt 600) { L "orden $($c.cmd) cid=$($c.cid) caducada ($age s)"; Ack $c 'ignored'; continue }
    switch ($c.cmd) {
      { $_ -in 'quit', 'quit-verify-vertical' } {
        try {
          $script:St.paused = $true
          Save-State
          $saved = Get-Content -LiteralPath $StateFile -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
          if (-not $saved.paused -or $saved.lastCid -ne $c.cid) { throw 'No se guardÃ³ la pausa del vigilante.' }
          if ([VG]::CursorHidden) { [VG]::RestoreCursor() | Out-Null }
          $res = Stop-Player
          $vertical = Show-ClassicVertical
          L "QUIT -> pausa; $res; $vertical"
          Ack $c 'executed'
        } catch { L "QUIT fallÃ³: $_"; Ack $c 'failed' }
      }
      { $_ -in 'trompeta', 'monitores-on' } { try { $res = Turn-OnMonitors; L "TROMPETA -> $res"; Ack $c 'executed' } catch { L "TROMPETA fallÃ³: $_"; Ack $c 'failed' } }
      { $_ -in 'cenicienta', 'monitores-off' } { try { $res = Turn-OffMonitors; L "CENICIENTA -> $res"; Ack $c 'executed' } catch { L "CENICIENTA fallÃ³: $_"; Ack $c 'failed' } }
      'hackeo' {
        $script:cenicientaAt = $null
        try {
          $p = Get-Player
          if ($p -ne [IntPtr]::Zero) {
            [VG]::SetWindowPos($p, [IntPtr](-2), 0,0,0,0, 0x0013) | Out-Null
            [VG]::ShowWindow($p, 6) | Out-Null
          }
          $pcNum = '01'
          if ($env:COMPUTERNAME -match 'ADMIRANEXT0?([1-5])$') { $pcNum = '0' + $Matches[1] }
          $modoPs = 'C:\ProgramData\AdmiraNeXT\admiranext-modo.ps1'
          if (-not (Test-Path -LiteralPath $modoPs)) { throw "Falta $modoPs" }
          Start-Process -FilePath 'C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe' -WindowStyle Hidden -ArgumentList @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$modoPs,'-Modo','desarrollo','-Hackeo','-Pc',$pcNum) | Out-Null
          L "HACKEO -> desarrollo -Hackeo pc=$pcNum (player minimizado)"
          Ack $c 'executed'
        } catch { L "HACKEO fallo: $_"; Ack $c 'failed' }
      }
      'start' {
        try {
          $sf='C:\ProgramData\AdmiraNeXT\screensaver-activo.json'
          if (Test-Path -LiteralPath $sf) {
            $sj=[IO.File]::ReadAllText($sf,[Text.Encoding]::UTF8)|ConvertFrom-Json
            if (-not $sj.activo -and $sj.PSObject.Properties['conservar'] -and $sj.conservar) {
              $sj.conservar=$false
              [IO.File]::WriteAllText($sf,($sj|ConvertTo-Json -Depth 6 -Compress),(New-Object Text.UTF8Encoding $false))
            }
          }
        } catch {}
 $script:cenicientaAt = $null; try { Remove-Item -LiteralPath $WorkModeFlag -Force -EA 0; $script:St.paused = $false; $script:St.modoTrabajoLocal = $false; Save-State; $res = Start-Player; L "START -> $res"; Ack $c 'executed' } catch { L "START fallÃ³: $_"; Ack $c 'failed' } }
      default { L "orden desconocida $($c.cmd)"; Ack $c 'ignored' }
    }
  }
}

# --- arranque ---
$St = Load-State
$script:cenicientaAt = $null; $script:lastAssertMsg = ''; $script:lastAssertAt = Get-Date; $script:demoted = @()
[VG]::StartHook(); Start-Sleep -Milliseconds 300
L "vigilante iniciado pid=$PID id=$Id task=$PlayerTask idle=${IdleSec}s paused=$($St.paused) hook=$([VG]::HookOk())"
$lastEsc = [VG]::EscCount; $tick = 0
[VG]::RestoreCursor() | Out-Null   # por si una instancia anterior muriÃ³ con el cursor oculto

try {
# Screensaver activo: los vigilantes del player se apartan mientras la senal sea reciente.
function Screensaver-Activo {
  $f = 'C:\ProgramData\AdmiraNeXT\screensaver-activo.json'
  for ($intento = 0; $intento -lt 3; $intento++) {
    try {
      if (-not (Test-Path -LiteralPath $f)) { return $null }
      $j = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json -EA Stop
      if (-not $j.activo) {
        # Tras cerrar, respetar la otra aplicacion (o el escritorio) que habia antes.
        if ($j.PSObject.Properties['conservar'] -and $j.conservar) {
          $firma = ''
          foreach ($m in @('C:\ProgramData\AdmiraNeXT\modo.json','C:\AdmiraNeXT\modo-trabajo-local.flag')) {
            if (Test-Path -LiteralPath $m) { $firma += [IO.File]::ReadAllText($m) }
            $firma += '|'
          }
          if ($firma -eq [string]$j.firmaModo) { return $j }
        }
        return $null
      }
      $lat = [datetime]::Parse([string]$j.latido)
      if (((Get-Date) - $lat).TotalSeconds -gt 90) { return $null }
      return $j
    } catch { Start-Sleep -Milliseconds 30 }
  }
  return $null
}
function Player-EnScreensaver {
  return [bool](Screensaver-Activo)
}

while ($true) {
  try {
    if ($tick % 15 -eq 0) { Poll-Queue }   # ~3 s
    if (Player-EnScreensaver) { if ([VG]::CursorHidden) { [VG]::RestoreCursor() | Out-Null }; $lastEsc = [VG]::EscCount; Start-Sleep -Milliseconds 200; $tick++; continue }
    $e = [VG]::EscCount
    # cursor: siempre visible; no se oculta nunca
    $workLocal = Test-Path -LiteralPath $WorkModeFlag
    if ($workLocal) {
      if ([VG]::CursorHidden) { [VG]::RestoreCursor() | Out-Null }
      $lastEsc = $e
      $St.paused = $true; $St.modoTrabajoLocal = $true; if (-not $script:workLocalLogged) { L 'modo trabajo local activo (no relanzar)'; $script:workLocalLogged = $true }
    } elseif ($St.paused -and $St.modoTrabajoLocal) { $St.paused = $false; $St.modoTrabajoLocal = $false; if ($script:workLocalLogged) { L 'modo trabajo local desactivado'; $script:workLocalLogged = $false } } elseif ($St.paused) {
      if ([VG]::CursorHidden) { [VG]::RestoreCursor() | Out-Null }
      $lastEsc = $e
      if ($tick % 15 -eq 0 -and (Get-ReleasePlayers)) { L "pausa: se cerraron players reabiertos -> $(Stop-Player)" }
    } else {
      if ($e -ne $lastEsc) { $lastEsc = $e; On-Escape }
      elseif ($script:cenicientaAt) {
        if (((Get-Date) - $script:cenicientaAt).TotalSeconds -ge 4 -and [VG]::IdleMs() -lt 2000) {
          $script:cenicientaAt = $null; L 'cenicienta finalizada por actividad de usuario'
        }
      }
      elseif ($tick % 10 -eq 0) {
        if ([VG]::IdleMs() -gt ($IdleSec * 1000)) {
          Close-Panels 'inactivo' | Out-Null; [VG]::HideTooltips() | Out-Null; Assert-Player 'inactivo' $false
        } else {
          $pNow = Get-Player
          if ($pNow -ne [IntPtr]::Zero -and -not [VG]::IsIconic($pNow)) {
            $isTop = ([VG]::GetWindowLong($pNow, -20) -band 8) -ne 0
            $abNow = @([VG]::Above($pNow) | ? { -not (Is-PlayerWin $_) -and -not (Is-Panel $_) })
            if (-not $isTop -or $abNow.Count -gt 0) { Assert-Player 'ontop' $false }
          }
        }
      }
    }
  } catch { L "error: $($_.Exception.Message)" }
  Start-Sleep -Milliseconds 200; $tick++
}
} finally { [VG]::RestoreCursor() | Out-Null; L "vigilante sale: cursor restaurado" }