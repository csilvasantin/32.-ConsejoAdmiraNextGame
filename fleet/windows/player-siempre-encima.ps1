# AdmiraNeXT01-05 · Player admira.tv SIEMPRE ENCIMA (Carlos t638u, 30-12-2026).
# Bucle cada 2 s, en modo auto (kiosko) y en interactivo (trabajo/desarrollo):
#  - Modo auto: cada ventana de player visible (Admira Signage, Chrome --app admira.tv/canal.html,
#    AdmiraVertical01b, admira.exe 'player') queda HWND_TOPMOST y cubre exactamente su(s) monitor(es),
#    por encima de la barra de tareas (que es topmost) y de cualquier dialogo.
#  - Interactivo: solo se reafirma el player de los monitores de carteleria (verticales Philips);
#    nunca se restaura un player minimizado ni se tapa el monitor de trabajo de Carlos.
#  - Dialogos ajenos encima del player (Windows Script Host, RunDLL, WER, avisos): se registran y,
#    si son topmost, se bajan de topmost; nunca se cierran apps desconocidas.
#  - Nunca oculta el cursor, nunca cierra players.
# Estado: C:\ProgramData\AdmiraNeXT\player-encima-estado.json  · Log: C:\Users\Public\admiranext-player-encima.log
param([switch]$UnaVez)
$ErrorActionPreference = 'Continue'
$Log = 'C:\Users\Public\admiranext-player-encima.log'
$EstadoFile = 'C:\ProgramData\AdmiraNeXT\player-encima-estado.json'
$ModoFile = 'C:\ProgramData\AdmiraNeXT\modo.json'
function L([string]$m) {
  try {
    if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 1MB) { Move-Item $Log "$Log.old" -Force }
    Add-Content -Path $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) -Encoding UTF8
  } catch {}
}
$mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXTPlayerSiempreEncima')
if (-not $UnaVez -and -not $mutex.WaitOne(0)) { exit 0 }

Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class PE {
  public delegate bool EP(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string n);
  [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public R rc; public int lParam; }
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  public static int BarState() { APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(d); d.hWnd = FindWindow("Shell_TrayWnd", null); return (int)SHAppBarMessage(4, ref d); }
  public static void BarSet(int st) { APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(d); d.hWnd = FindWindow("Shell_TrayWnd", null); d.lParam = st; SHAppBarMessage(10, ref d); }
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out R v, int s);
  public static bool Cloaked(IntPtr h) { int v = 0; DwmGetWindowAttribute(h, 14, out v, 4); return v != 0; }
  public static List<IntPtr> All() { var l = new List<IntPtr>(); EnumWindows((h, x) => { l.Add(h); return true; }, IntPtr.Zero); return l; }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  public static string Txt(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  public static bool Topmost(IntPtr h) { return (GetWindowLong(h, -20) & 8) != 0; }
  // marco visible (sin el borde invisible de Windows 10/11)
  public static R Frame(IntPtr h) { R r; if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(R))) != 0) GetWindowRect(h, out r); return r; }
  public static R Rect(IntPtr h) { R r; GetWindowRect(h, out r); return r; }
  // ventanas visibles por encima de p en el orden Z que solapan su marco (incluye la barra de tareas, ~48 px)
  public static List<IntPtr> Above(IntPtr p) {
    var list = new List<IntPtr>(); R pr = Frame(p);
    IntPtr h = GetWindow(p, 3); int guard = 0;
    while (h != IntPtr.Zero && guard++ < 3000) {
      if (IsWindowVisible(h) && !IsIconic(h) && !Cloaked(h)) {
        R r = Frame(h); int w = r.Rt - r.L, hh = r.B - r.T;
        if (w > 8 && hh > 8 && r.L < pr.Rt && r.Rt > pr.L && r.T < pr.B && r.B > pr.T) list.Add(h);
      }
      h = GetWindow(h, 3);
    }
    return list;
  }
}
'@
[void][PE]::SetProcessDPIAware()

$MySession = (Get-Process -Id $PID).SessionId
$HWND_TOPMOST = [IntPtr](-1)
$HWND_NOTOPMOST = [IntPtr](-2)
$SWP_BASE = 0x0010 -bor 0x0400   # NOACTIVATE | NOSENDCHANGING

function Get-Modo {
  # modo.json «ultimo» lo reescribe salvapantallas.ps1 a kiosko cada ~30 s (solo para el arranque): no sirve como modo actual.
  # El modo actual es el ultimo que aplico de verdad admiranext-modo.ps1, anotado en su log (Carlos, 31-12-2026 13:37: trabajo volvia a kiosko).
  try {
    $l = Get-Content -LiteralPath 'C:\Users\Public\admiranext-modo.log' -Tail 400 -EA Stop | Where-Object { $_ -match 'modo=(kiosko|trabajo|desarrollo)\b.*monitores despertados' } | Select-Object -Last 1
    if ($l -match 'modo=(kiosko|trabajo|desarrollo)\b') { if ($Matches[1] -eq 'kiosko') { return 'kiosko' } else { return 'trabajo' } }
  } catch {}
  try { $j = Get-Content $ModoFile -Raw -EA Stop | ConvertFrom-Json; if ($j.ultimo) { return [string]$j.ultimo } } catch {}
  'kiosko'
}

$cmdCache = @{}
function CmdLine([uint32]$procId) {
  $k = [string]$procId
  if (-not $cmdCache.ContainsKey($k)) {
    $c = ''
    try { $c = [string](Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -EA Stop).CommandLine } catch {}
    if ($cmdCache.Count -gt 400) { $cmdCache.Clear() }
    $cmdCache[$k] = $c
  }
  $cmdCache[$k]
}
function ProcName([uint32]$procId) { try { (Get-Process -Id $procId -EA Stop).ProcessName } catch { '' } }

# Devuelve la lista de ventanas de player: hwnd, tipo
function Get-Players {
  $res = @()
  foreach ($h in [PE]::All()) {
    if (-not [PE]::IsWindowVisible($h) -or [PE]::Cloaked($h)) { continue }
    $procId = [PE]::Pid($h)
    try { if ((Get-Process -Id $procId -EA Stop).SessionId -ne $MySession) { continue } } catch { continue }
    $pn = ProcName $procId
    $cls = [PE]::Cls($h)
    $t = [PE]::Txt($h)
    $tipo = $null
    if ($pn -eq 'Admira Signage' -and $cls -eq 'Chrome_WidgetWin_1') { $tipo = 'signage' }
    elseif ($pn -like 'AdmiraVertical*') { $tipo = 'vertical' }
    elseif ($pn -eq 'admira' -and $t -match '^(player|admira)$') { $tipo = 'clasico' }
    elseif (($pn -eq 'chrome' -or $pn -eq 'msedge') -and $cls -eq 'Chrome_WidgetWin_1') {
      $cl = CmdLine $procId
      if ($env:COMPUTERNAME -eq 'ADMIRANEXT04' -and $pn -eq 'chrome' -and (($cl.Replace('"','') + ' ') -like '*--user-data-dir=C:\AdmiraNeXT\signage04-chrome *')) {
        # Solo la ventana principal del perfil dedicado; no los menus o globos de Chrome.
        $rr = [PE]::Rect($h)
        if ([PE]::IsIconic($h) -or (($rr.Rt - $rr.L) -ge 400 -and ($rr.B - $rr.T) -ge 300)) { $tipo = 'chrome-canal' }
      } elseif ($t -match '^Admira\.tv' -and ($cl -match 'canal\.html' -or $cl -match 'signage' -or $cl -match 'vertical')) { $tipo = 'chrome-canal' }
    }
    if ($tipo) { $res += [pscustomobject]@{ H = $h; Tipo = $tipo; Proc = $pn; Titulo = $t } }
  }
  $res
}

function Monitor-De($r) {
  $cx = [int](($r.L + $r.Rt) / 2); $cy = [int](($r.T + $r.B) / 2)
  foreach ($s in [Windows.Forms.Screen]::AllScreens) { $b = $s.Bounds; if ($cx -ge $b.Left -and $cx -lt $b.Right -and $cy -ge $b.Top -and $cy -lt $b.Bottom) { return $s } }
  $null
}
# union de los monitores que cubre la ventana (player extendido en 02/04)
function Bounds-Objetivo($r) {
  $L = [int]::MaxValue; $T = [int]::MaxValue; $R = [int]::MinValue; $B = [int]::MinValue; $n = 0; $vert = $false
  foreach ($s in [Windows.Forms.Screen]::AllScreens) {
    $b = $s.Bounds
    $iw = [Math]::Min($r.Rt, $b.Right) - [Math]::Max($r.L, $b.Left)
    $ih = [Math]::Min($r.B, $b.Bottom) - [Math]::Max($r.T, $b.Top)
    if ($iw -gt $b.Width * 0.5 -and $ih -gt $b.Height * 0.5) {
      $n++
      if ($b.Height -gt $b.Width) { $vert = $true }
      $L = [Math]::Min($L, $b.Left); $T = [Math]::Min($T, $b.Top); $R = [Math]::Max($R, $b.Right); $B = [Math]::Max($B, $b.Bottom)
    }
  }
  if ($n -eq 0) { return $null }
  [pscustomobject]@{ L = $L; T = $T; R = $R; B = $B; Vertical = $vert }
}

$vistos = @{}

$BarPrevFile = 'C:\ProgramData\AdmiraNeXT\player-encima-barra-previa.txt'
function Ajustar-Barra([bool]$auto) {
  try {
    $st = [PE]::BarState()
    if ($auto) {
      if (($st -band 1) -eq 0) {
        if (-not (Test-Path $BarPrevFile)) { Set-Content $BarPrevFile ([string]$st) }
        [PE]::BarSet($st -bor 1)
        L "modo auto: barra de tareas en ocultacion automatica (antes estado=$st)"
      }
    } elseif (Test-Path $BarPrevFile) {
      $prev = 0; [void][int]::TryParse((Get-Content $BarPrevFile -Raw).Trim(), [ref]$prev)
      [PE]::BarSet($prev)
      Remove-Item $BarPrevFile -Force
      L "modo interactivo: barra de tareas restaurada (estado=$prev)"
    }
  } catch { L "barra: $($_.Exception.Message)" }
}

# --- AdmiraNeXT04: relanzar el player Chrome siempre en --kiosk (solo modo auto) ---
$script:last04Check = [datetime]::MinValue
$script:last04Launch = [datetime]::MinValue
function Asegurar-Chrome04([bool]$auto) {
  if (-not $auto -or $env:COMPUTERNAME -ne 'ADMIRANEXT04') { return }
  $now = Get-Date
  if (($now - $script:last04Check).TotalSeconds -lt 10) { return }
  $script:last04Check = $now
  if (($now - $script:last04Launch).TotalSeconds -lt 30) { return }
  try {
    $st = Get-Content 'C:\AdmiraNeXT\vigilante-state.json' -Raw -EA Stop | ConvertFrom-Json -EA Stop
    if ($st.paused -ne $false) { return }
    if (Test-Path 'C:\AdmiraNeXT\modo-trabajo-local.flag') { return }
    $dev = 'C:\ProgramData\AdmiraNeXT\salvapantallas-estado.txt'
    if (Test-Path $dev) {
      if ((Get-Content $dev -Raw).Trim() -eq 'dev') {
        $armed = $null
        try { $armed = Get-Content 'C:\ProgramData\AdmiraNeXT\previo\sesion-sala.json' -Raw | ConvertFrom-Json } catch {}
        $devTime = [DateTimeOffset](Get-Item $dev).LastWriteTime
        if (-not $armed -or -not $armed.armed -or $devTime.ToUnixTimeSeconds() -gt [double]$armed.at) { return }
      }
    }
    $ch = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA Stop | Where-Object {
      $_.CommandLine -and $_.CommandLine -notmatch '--type=' -and
      (($_.CommandLine.Replace('"','') + ' ') -like '*--user-data-dir=C:\AdmiraNeXT\signage04-chrome *')
    })
    if ($ch.Count -gt 0) { return }
    if (Get-Process 'Admira Signage' -EA 0 | Where-Object { $_.SessionId -eq $MySession -and $_.MainWindowHandle -ne 0 }) { return }
    $launcher04 = 'C:\ProgramData\AdmiraNeXT\canal-04-kiosk.ps1'
    if (-not (Test-Path -LiteralPath $launcher04)) { return }
    $script:last04Launch = $now
    Start-Process -FilePath 'C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe' -WindowStyle Hidden -ArgumentList @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$launcher04)
    L 'AdmiraNeXT04: player ausente; relanzado Chrome --kiosk'
  } catch { L "AdmiraNeXT04 relanzar: $($_.Exception.Message)" }
}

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
function EnScreensaver($h, $j) {
  if (-not $j) { return $false }
  try {
    $r = [PE]::Rect($h)
    $cx = ($r.L + $r.Rt) / 2; $cy = ($r.T + $r.B) / 2
    foreach ($m in @($j.area.monitores)) { if ($cx -ge $m.l -and $cx -lt $m.r -and $cy -ge $m.t -and $cy -lt $m.b) { return $true } }
  } catch {}
  return $false
}

function Paso {
  $modo = Get-Modo
  $auto = ($modo -eq 'kiosko')
  $script:hayPlayerAuto = $false
  $ssFlag = Screensaver-Activo
  if (-not $UnaVez -and -not $ssFlag) { Asegurar-Chrome04 $auto }
  $players = @(Get-Players)
  $hs = @($players | ForEach-Object { $_.H })
  $estado = @(); $todos = $true; $alguno = $false
  foreach ($p in $players) {
    $h = $p.H
    if ($ssFlag -and $p.Tipo -ne 'vertical' -and ([PE]::IsIconic($h) -or (EnScreensaver $h $ssFlag))) { $estado += [pscustomobject]@{ proc = $p.Proc; titulo = $p.Titulo; estado = 'screensaver consejeros activo: vigilante apartado' }; continue }
    if ([PE]::IsIconic($h)) {
      if ($auto) { [void][PE]::ShowWindow($h, 4); L "player restaurado (minimizado) $($p.Proc) '$($p.Titulo)'" }   # SW_SHOWNOACTIVATE
      else { $estado += [pscustomobject]@{ proc = $p.Proc; titulo = $p.Titulo; estado = 'minimizado (interactivo)' }; continue }
    }
    $fr = [PE]::Frame($h)
    $obj = Bounds-Objetivo $fr
    $esVertical = $false
    if ($obj) { $esVertical = $obj.Vertical } else { $m = Monitor-De $fr; if ($m) { $esVertical = $m.Bounds.Height -gt $m.Bounds.Width } }
    if (-not $auto -and -not $esVertical -and $p.Tipo -ne 'vertical') {
      $estado += [pscustomobject]@{ proc = $p.Proc; titulo = $p.Titulo; estado = 'monitor de trabajo (interactivo, no se toca)' }
      continue
    }
    $alguno = $true
    $script:hayPlayerAuto = $true
    if ($auto) {
      $sty = [PE]::GetWindowLong($h, -16)
      if (($sty -band 0x00C00000) -ne 0) {   # WS_CAPTION: quitar barra de titulo del player
        $nuevo = ($sty -band (-bnot 0x00C00000) -band (-bnot 0x00040000)) -bor 0x80000000   # sin caption ni thickframe, WS_POPUP
        [void][PE]::SetWindowLongPtr($h, -16, [IntPtr]([int64]$nuevo))
        [void][PE]::SetWindowPos($h, $HWND_TOPMOST, 0, 0, 0, 0, 0x0010 -bor 0x0001 -bor 0x0002 -bor 0x0020 -bor 0x0040)
        L "quitada barra de titulo del player $($p.Proc) '$($p.Titulo)'"
      }
    }
    # 1) cubrir exactamente el/los monitor(es), compensando el borde invisible
    if ($obj) {
      $wr = [PE]::Rect($h)
      $il = $fr.L - $wr.L; $it = $fr.T - $wr.T; $ir = $wr.Rt - $fr.Rt; $ib = $wr.B - $fr.B
      if ([Math]::Abs($fr.L - $obj.L) -gt 1 -or [Math]::Abs($fr.T - $obj.T) -gt 1 -or [Math]::Abs($fr.Rt - $obj.R) -gt 1 -or [Math]::Abs($fr.B - $obj.B) -gt 1) {
        [void][PE]::SetWindowPos($h, $HWND_TOPMOST, $obj.L - $il, $obj.T - $it, ($obj.R - $obj.L) + $il + $ir, ($obj.B - $obj.T) + $it + $ib, $SWP_BASE -bor 0x0040)
        L ("recolocado {0} '{1}' [{2},{3},{4},{5}] -> monitor [{6},{7},{8},{9}]" -f $p.Proc, $p.Titulo, $fr.L, $fr.T, $fr.Rt, $fr.B, $obj.L, $obj.T, $obj.R, $obj.B)
      }
    }
    # 2) ventanas ajenas por encima
    $above = @([PE]::Above($h) | Where-Object { $hs -notcontains $_ })
    $desc = @()
    foreach ($o in $above) {
      $cls = [PE]::Cls($o); $op = ProcName ([PE]::Pid($o)); $ot = [PE]::Txt($o)
      $desc += "$op/$cls '$ot'"
      $esBarra = $cls -in 'Shell_TrayWnd','Shell_SecondaryTrayWnd'
      if (-not $esBarra -and [PE]::Topmost($o)) {
        [void][PE]::SetWindowPos($o, $HWND_NOTOPMOST, 0, 0, 0, 0, 0x0013)
        L "bajada de topmost: $op/$cls '$ot'"
      }
      $k = "$($o.ToInt64())|$ot"
      if (-not $vistos.ContainsKey($k)) { $vistos[$k] = Get-Date; if (-not $esBarra) { L "encima del player $($p.Proc): $op/$cls '$ot' topmost=$([PE]::Topmost($o))" } else { L "barra de tareas encima del player $($p.Proc) '$($p.Titulo)'" } }
    }
    # 3) reafirmar topmost (queda por encima de la barra de tareas topmost)
    if ($above.Count -gt 0 -or -not [PE]::Topmost($h)) {
      [void][PE]::SetWindowPos($h, $HWND_TOPMOST, 0, 0, 0, 0, $SWP_BASE -bor 0x0001 -bor 0x0002)
    }
    $queda = @([PE]::Above($h) | Where-Object { $hs -notcontains $_ })
    $ok = ($queda.Count -eq 0) -and [PE]::Topmost($h)
    if (-not $ok) { $todos = $false }
    $estado += [pscustomobject]@{ proc = $p.Proc; titulo = $p.Titulo; vertical = $esVertical; topmost = [PE]::Topmost($h); encima = @($queda | ForEach-Object { "$(ProcName ([PE]::Pid($_)))/$([PE]::Cls($_)) '$([PE]::Txt($_))'" }); playerEncima = $ok }
  }
  if (-not $alguno) { $todos = $null }
  if ($auto -and $script:hayPlayerAuto) { Ajustar-Barra $true } elseif (-not $auto) { Ajustar-Barra $false }
  try {
    [pscustomobject]@{ pc = $env:COMPUTERNAME; modo = $modo; t = (Get-Date).ToString('s'); playerEncima = $(if ($todos -eq $null) { 'sin player' } elseif ($todos) { 'si' } else { 'no' }); players = $estado } |
      ConvertTo-Json -Depth 4 | Set-Content -Path $EstadoFile -Encoding UTF8
  } catch {}
}

# Ajustes recomendados (sin admin): sin interfaz de Windows Error Reporting
try {
  $wer = 'HKCU:\Software\Microsoft\Windows\Windows Error Reporting'
  if (-not (Test-Path $wer)) { New-Item $wer -Force | Out-Null }
  if ((Get-ItemProperty $wer -EA 0).DontShowUI -ne 1) { Set-ItemProperty $wer -Name DontShowUI -Value 1 -Type DWord; L 'WER DontShowUI=1' }
} catch {}

L "player-siempre-encima iniciado pid=$PID unaVez=$([bool]$UnaVez)"
if ($UnaVez) { Paso; Get-Content $EstadoFile -Raw; exit 0 }
while ($true) {
  try { Paso } catch { L "error: $($_.Exception.Message)" }
  Start-Sleep -Seconds 2
}
