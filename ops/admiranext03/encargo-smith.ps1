# encargo-smith.ps1 · AdmiraNeXT03 · Mira -> Smith (Grok CLI, equipo de Jobs)  (Carlos t499u, 03-12-2026)
#
#   encargo-smith.ps1 -Titular "Titular corto" -Encargo "Texto del encargo" [-De Mira] [-EsperaSeg 180]
#   encargo-smith.ps1 -Prueba                  (encargo minimo e inocuo: «responde OK con la hora»)
#   encargo-smith.ps1 -SoloVentana             (abre/recoloca la ventana de la CLI de Smith, sin encargo)
#   encargo-smith.ps1 -Estado                  (informa de la ventana y del enlace; no toca nada)
#   opciones: -SinVentana (no abre terminal), -SinEjecutar (registra y muestra la ventana, no manda nada a Smith), -DryRun
#
# QUE HACE
#  1) Registra el encargo en Win95 / admira.live (Misiones a DeepAgents > Smith): agente Smith, equipo AdmiraNeXT03,
#     interfaz CLI, hora de inicio (Madrid) y titular corto. POST /api/win95/misiones/directa con el token de flota
#     de este equipo (%LOCALAPPDATA%\AdmiraNeXT\fleet.token). Al terminar lo cierra (hecho / bloqueado) con la respuesta saneada.
#  2) Abre (o reutiliza) UNA terminal de solo lectura con la CLI de Smith, colocada en la mitad INFERIOR de la COLUMNA DERECHA
#     (el 25 % de la derecha; Codex ocupa la mitad superior) de la pantalla ultrawide: Windows Terminal -> ssh (clave restringida) -> tmux attach -r de la
#     sesion «smith-win95» del MacBookPro16. Se ve el encargo, el inicio y la respuesta de Smith en vivo.
#  3) Manda el encargo por la misma clave restringida (solo verbos ver / encargo / estado, sin shell) y espera la respuesta.
#
# DONDE CORRE SMITH: Grok CLI (grok -p) en el MacBookPro16 (~/.fleet/smith-win95.sh, sesion tmux smith-win95), con la
#  clave xAI de la boveda; esta maquina no ejecuta nada de Smith, solo lo muestra y lo registra.
# REGLAS: nunca toca el raton ni el cursor (cursor siempre visible), no roba el foco (SWP_NOACTIVATE + devuelve el foco),
#  no tapa el player (si el player esta visible a pantalla completa, no abre ventana y lo dice), sin claves en la salida
#  ni en los logs, ultima linea de salida = JSON. Admin Windows no hace falta.
param(
  [string]$Titular = '',
  [string]$Encargo = '',
  [string]$De = 'Mira',
  [switch]$Prueba,
  [switch]$SoloVentana,
  [switch]$Estado,
  [switch]$SinVentana,
  [switch]$SinEjecutar,
  [switch]$DryRun,
  [int]$EsperaSeg = 180,
  [string]$Salida = '',
  [string]$ParamsJson = ''
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Aqui = $PSCommandPath
$Dir = 'C:\ProgramData\AdmiraNeXT'
$SmithDir = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\smith'
$Clave = Join-Path $SmithDir 'id_ed25519'
$Known = Join-Path $SmithDir 'known_hosts'
$Host_ = 'csilvasantin@macbook-pro-16'
$TituloVentana = 'Smith - CLI (solo lectura) - AdmiraNeXT03'
$Base = 'https://www.admira.live'
$Log = 'C:\Users\Public\encargo-smith.log'
$EQUIPO = 'AdmiraNeXT03'
$ORIGEN = 'CLI de Smith (subSmith) · ventana de solo lectura en AdmiraNeXT03 · ejecuta en MacBookPro16'

function LogLine($s) { try { Add-Content -LiteralPath $Log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $s) -Encoding UTF8 } catch { } }
function Salir($o) {
  $json = $o | ConvertTo-Json -Depth 6 -Compress
  if ($Salida) { [System.IO.File]::WriteAllText($Salida, $json, (New-Object System.Text.UTF8Encoding $false)) }
  Write-Output $json
  exit $(if ($o.ok) { 0 } else { 1 })
}

# ---- Si no estamos en la sesion de consola (SSH, servicio): relanzar en ella con una tarea interactiva ----
if ($ParamsJson) {
  try { $pj = Get-Content -LiteralPath $ParamsJson -Raw -Encoding UTF8 | ConvertFrom-Json; Remove-Item -LiteralPath $ParamsJson -Force -ErrorAction SilentlyContinue } catch { $pj = $null }
  if ($pj) {
    foreach ($k in 'Titular', 'Encargo', 'De') { if ($pj.$k) { Set-Variable -Name $k -Value ([string]$pj.$k) } }
    foreach ($k in 'Prueba', 'SoloVentana', 'Estado', 'SinVentana', 'SinEjecutar', 'DryRun') { if ($pj.$k) { Set-Variable -Name $k -Value ([System.Management.Automation.SwitchParameter]::new($true)) } }
    if ($pj.EsperaSeg) { $EsperaSeg = [int]$pj.EsperaSeg }
  }
}
$consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WC4 -Namespace AdmiraNeXT -PassThru)::WTSGetActiveConsoleSessionId()
if ((Get-Process -Id $PID).SessionId -ne $consola -and -not $Salida) {
  $ex = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Where-Object { $_.SessionId -eq $consola } | Select-Object -First 1
  if (-not $ex) { Salir @{ ok = $false; detalle = 'nadie ha iniciado sesion en la pantalla' } }
  $u = (Invoke-CimMethod -InputObject $ex -MethodName GetOwner).User
  $tag = [guid]::NewGuid().ToString('N').Substring(0, 8)
  $tmp = "C:\Users\Public\encargo-smith-$tag.json"; $tmpP = "C:\Users\Public\encargo-smith-$tag.params.json"
  $pp = @{ Titular = $Titular; Encargo = $Encargo; De = $De; Prueba = [bool]$Prueba; SoloVentana = [bool]$SoloVentana; Estado = [bool]$Estado; SinVentana = [bool]$SinVentana; SinEjecutar = [bool]$SinEjecutar; DryRun = [bool]$DryRun; EsperaSeg = $EsperaSeg }
  [System.IO.File]::WriteAllText($tmpP, ($pp | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding $false))
  $tn = 'AdmiraNeXT-EncargoSmith'
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  $ta = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$Aqui`" -Salida `"$tmp`" -ParamsJson `"$tmpP`""
  $tp = New-ScheduledTaskPrincipal -UserId "$env:COMPUTERNAME\$u" -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $tn -Action $ta -Principal $tp -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 15)) -Force | Out-Null
  Start-ScheduledTask -TaskName $tn
  for ($i = 0; $i -lt 3200 -and -not (Test-Path $tmp); $i++) { Start-Sleep -Milliseconds 300 }
  Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue
  if (Test-Path $tmp) { $t = Get-Content $tmp -Raw; Remove-Item $tmp -Force -ErrorAction SilentlyContinue; Write-Output $t.Trim(); exit 0 }
  Write-Output (@{ ok = $false; detalle = 'la tarea en la sesion de consola no respondio' } | ConvertTo-Json -Compress); exit 1
}

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class SM {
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
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  public static void Dpi() { try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); } catch { try { SetProcessDPIAware(); } catch { } } }
  // x|y|w|h|wx|wy|ww|wh|primario
  public static List<string> Mons() {
    var l = new List<string>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr h, IntPtr hdc, ref RECT r, IntPtr d) {
      var mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
      GetMonitorInfo(h, ref mi);
      l.Add(string.Format("{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}|{8}", mi.rcMonitor.L, mi.rcMonitor.T, mi.rcMonitor.R - mi.rcMonitor.L, mi.rcMonitor.B - mi.rcMonitor.T,
        mi.rcWork.L, mi.rcWork.T, mi.rcWork.R - mi.rcWork.L, mi.rcWork.B - mi.rcWork.T, (mi.dwFlags & 1) == 1 ? 1 : 0));
      return true; }, IntPtr.Zero);
    return l;
  }
  // hwnd|pid|minimizada|titulo  (visibles y minimizadas con titulo)
  public static List<string> Wins() {
    var l = new List<string>();
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      bool icon = IsIconic(h);
      if (!IsWindowVisible(h) && !icon) return true;
      var sb = new StringBuilder(256); GetWindowText(h, sb, 256); string t = sb.ToString();
      if (t.Length == 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      l.Add(h.ToInt64() + "|" + pid + "|" + (icon ? 1 : 0) + "|" + t.Replace("|", "/"));
      return true; }, IntPtr.Zero);
    return l;
  }
  public static int[] Visible(IntPtr h) {
    RECT r; if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r);
    return new int[] { r.L, r.T, r.R, r.B };
  }
  // Sube la ventana por encima de las demas SIN activarla (topmost y de vuelta a normal): quien tiene el foco no la tapa.
  public static void Subir(IntPtr h) { SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
  // Coloca sin activar ni mover el raton. HWND_TOP (0): por encima de las ventanas normales (Codex, Chrome), no topmost.
  public static bool Put(IntPtr h, int x, int y, int w, int ht) {
    RECT a; GetWindowRect(h, out a); int[] v = Visible(h);
    int il = v[0] - a.L, it = v[1] - a.T, ir = a.R - v[2], ib = a.B - v[3];
    return SetWindowPos(h, IntPtr.Zero, x - il, y - it, w + il + ir, ht + it + ib, 0x0010 | 0x0040 | 0x0020);
  }
}
'@
[SM]::Dpi()

function Monitores {
  $l = @(); foreach ($s in [SM]::Mons()) { $p = $s.Split('|'); $l += [pscustomobject]@{ x = [int]$p[0]; y = [int]$p[1]; w = [int]$p[2]; h = [int]$p[3]; wx = [int]$p[4]; wy = [int]$p[5]; ww = [int]$p[6]; wh = [int]$p[7]; primario = ($p[8] -eq '1') }
  }; @($l | Sort-Object x, y)
}
function Zona {
  # Mitad INFERIOR de la COLUMNA DERECHA (25 %) del area de trabajo de la ultrawide (el monitor primario; en 03 es el unico).
  # Es la misma columna del modo trabajo (admiranext-modo.ps1): Codex ocupa la mitad SUPERIOR y esta CLI la inferior, sin solaparse
  # y sin pisar a Chrome (columna central 50 %, de x=960 a x=2880 en 3840 px). t500u (03-12-2026).
  $ms = Monitores
  $m = $ms | Where-Object primario | Select-Object -First 1; if (-not $m) { $m = $ms[0] }
  $lado = [int][math]::Floor($m.ww / 4)
  $mitad = [int][math]::Floor($m.wh / 2)
  # Codex (ChatGPT) no baja de ~600 px de alto: si su ventana esta en esa columna, la CLI empieza justo debajo (sin solaparse).
  foreach ($w in @([SM]::Wins())) {
    $p = $w.Split('|', 4)
    if ($p[2] -eq '1') { continue }
    $pr = Get-Process -Id ([int]$p[1]) -ErrorAction SilentlyContinue
    if ($pr -and $pr.ProcessName -ieq 'ChatGPT') {
      $r = [SM]::Visible([IntPtr][int64]$p[0])
      if ($r[0] -ge ($m.wx + $m.ww - $lado - 8) -and ($r[3] - $m.wy) -gt $mitad -and ($r[3] - $m.wy) -le [int]($m.wh * 0.75)) { $mitad = $r[3] - $m.wy }
    }
  }
  @{ x = $m.wx + $m.ww - $lado; y = $m.wy + $mitad; w = $lado; h = $m.wh - $mitad; monitor = "$($m.w)x$($m.h)" }
}
function VentanasTodas {
  $o = @(); foreach ($s in [SM]::Wins()) { $p = $s.Split('|', 4); $o += [pscustomobject]@{ h = [IntPtr][int64]$p[0]; pid = [int]$p[1]; min = ($p[2] -eq '1'); titulo = $p[3] } }; $o
}
function VentanaSmith { @(VentanasTodas | Where-Object { $_.titulo -like 'Smith - CLI*' })[0] }
function PlayerVisible {
  # Nada encima del player: player = Admira / Admira Signage / Chrome del show (--app, chrome-profile-show...) visible, no minimizado.
  foreach ($v in (VentanasTodas)) {
    if ($v.min) { continue }
    $pr = Get-Process -Id $v.pid -ErrorAction SilentlyContinue; if (-not $pr) { continue }
    $n = $pr.ProcessName.ToLower()
    if ($n -in 'admira', 'admira signage') { return $true }
    if ($n -eq 'chrome') {
      $c = (Get-CimInstance Win32_Process -Filter "ProcessId=$($v.pid)" -ErrorAction SilentlyContinue).CommandLine
      if ($c -match 'chrome-profile-(show|philips)|AdmiraNeXT[\\/]+show|PortAventuraNeXT|AdmiraVideo[\\/]+(philips|m[12]|ultra)\.html|--app=' -and $v.titulo -notmatch 'Ojos') { return $true }
    }
  }
  $false
}

# ---- Utilidades de texto ----
function Sanear([string]$t) {
  if (-not $t) { return '' }
  $t = [regex]::Replace($t, '\x1b\[[0-9;?]*[A-Za-z]', '')
  $t = [regex]::Replace($t, '(?i)\b(sk-(?:ant-|proj-)?[A-Za-z0-9_\-]{16,}|xai-[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{5,})', '[oculto]')
  $t = [regex]::Replace($t, '(?i)\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=\-]{12,}', '$1 [oculto]')
  $t = [regex]::Replace($t, '(?i)((?:pass(?:word|wd)?|pwd|contrase(?:ñ|n)a|secret|api[_-]?key|token)[A-Za-z_\-]*["'']?\s*[:=]\s*["'']?)[^\s"'']{4,}', '$1[oculto]')
  $t = [regex]::Replace($t, '\bssh-(?:ed25519|rsa|dss|ecdsa)(?:-sk)?\s+\S+', '[clave oculta]')
  $t = [regex]::Replace($t, '(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b', '[correo oculto]')
  $t = [regex]::Replace($t, '\b(?:\d{1,3}\.){3}\d{1,3}\b', '[ip oculta]')
  $t = [regex]::Replace($t, '(?i)\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b', '[mac oculta]')
  $t.Trim()
}

# ---- Win95 / admira.live ----
function TokenFlota { try { (Get-Content (Join-Path $env:LOCALAPPDATA 'AdmiraNeXT\fleet.token') -Raw).Trim() } catch { '' } }
function RegistrarWin95($id, $estado, $encargoTxt, $resultado) {
  $tok = TokenFlota
  if (-not $tok) { return @{ ok = $false; error = 'sin token de flota en este equipo' } }
  $cuerpo = @{ id = $id; agente = 'smith'; maquina = $EQUIPO; origen = $ORIGEN; de = $De; encargo = $encargoTxt; estado = $estado }
  if ($resultado) { $cuerpo.resultado = $resultado }
  $bytes = [Text.Encoding]::UTF8.GetBytes(($cuerpo | ConvertTo-Json -Compress))
  try {
    $r = Invoke-RestMethod -Method Post -Uri "$Base/api/win95/misiones/directa" -Headers @{ 'X-Council-Token' = $tok } -ContentType 'application/json; charset=utf-8' -Body $bytes -TimeoutSec 25
    return @{ ok = [bool]$r.ok; creado = $r.creado; estado = $r.estado; error = $r.error }
  } catch {
    $cod = ''; try { $cod = [int]$_.Exception.Response.StatusCode } catch { }
    return @{ ok = $false; error = "HTTP $cod $($_.Exception.Message)".Substring(0, [math]::Min(160, "HTTP $cod $($_.Exception.Message)".Length)) }
  } finally { $tok = $null }
}

# ---- SSH restringido hacia el MBP16 ----
function OpcionesSsh { @('-i', $Clave, '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'StrictHostKeyChecking=accept-new', '-o', "UserKnownHostsFile=$Known", '-o', 'LogLevel=ERROR') }
function Gate([string]$verbo, [string]$stdin = $null) {
  $o = OpcionesSsh
  if ($null -ne $stdin) { $out = $stdin | & ssh @o $Host_ $verbo 2>&1 } else { $out = & ssh @o $Host_ $verbo 2>&1 }
  @{ rc = $LASTEXITCODE; texto = (($out | ForEach-Object { "$_" }) -join "`n") }
}

# ---- Ventana de la CLI de Smith ----
function AsegurarVentana {
  $res = @{ abierta = $false; motivo = '' }
  if ($SinVentana) { $res.motivo = 'sin ventana (opcion)'; return $res }
  if (PlayerVisible) { $res.motivo = 'el player esta visible: no se pone nada encima'; return $res }
  $z = Zona; $res.zona = $z
  if ($DryRun) { $res.motivo = 'simulacion'; return $res }
  $prev = [SM]::GetForegroundWindow()
  $v = VentanaSmith
  if (-not $v) {
    $visor = Join-Path $Dir 'smith-visor.ps1'
    $wt = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\wt.exe'
    if (Test-Path $wt) {
      $argWt = '-w smith-cli --title "' + $TituloVentana + '" --suppressApplicationTitle powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "' + $visor + '"'
      Start-Process -FilePath $wt -ArgumentList $argWt
    } else {
      Start-Process -FilePath 'powershell.exe' -ArgumentList ('-NoLogo -NoProfile -ExecutionPolicy Bypass -File "' + $visor + '"')
    }
    for ($i = 0; $i -lt 40 -and -not $v; $i++) { Start-Sleep -Milliseconds 400; $v = VentanaSmith }
  }
  if (-not $v) { $res.motivo = 'la ventana no aparecio'; return $res }
  if ($v.min) { [void][SM]::ShowWindow($v.h, 4); Start-Sleep -Milliseconds 300 }
  for ($k = 0; $k -lt 3; $k++) { [void][SM]::Put($v.h, $z.x, $z.y, $z.w, $z.h); Start-Sleep -Milliseconds 350 }
  [SM]::Subir($v.h)
  $r = [SM]::Visible($v.h)
  $res.abierta = $true; $res.rect = @{ x = $r[0]; y = $r[1]; w = $r[2] - $r[0]; h = $r[3] - $r[1] }
  if ($prev -ne [IntPtr]::Zero -and $prev -ne $v.h) { [void][SM]::SetForegroundWindow($prev); $res.foco_devuelto = $true; Start-Sleep -Milliseconds 250; [void][SM]::Put($v.h, $z.x, $z.y, $z.w, $z.h); [SM]::Subir($v.h) }  # devolver el foco sube la otra ventana: se vuelve a poner la CLI por encima (sin activarla)
  return $res
}

# ---- Estado (no toca nada) ----
if ($Estado) {
  $v = VentanaSmith; $z = Zona
  $g = Gate 'estado ping00001'
  Salir @{ ok = $true; modo = 'estado'; equipo = $EQUIPO; zona = $z; ventana = [bool]$v; enlace_smith = ($g.rc -eq 0 -or $g.texto -match 'estado='); player_visible = (PlayerVisible); token_flota = [bool](TokenFlota) }
}
if ($SoloVentana) {
  $w = AsegurarVentana
  Salir @{ ok = [bool]$w.abierta; modo = 'solo-ventana'; equipo = $EQUIPO; ventana = $w }
}

# ---- Encargo ----
if ($Prueba) {
  if (-not $Titular) { $Titular = 'Prueba de conexión Mira → Smith' }
  if (-not $Encargo) { $Encargo = 'Prueba mínima e inocua de la conexión Mira → Smith desde AdmiraNeXT03. Responde solo «OK» y la hora actual de Madrid (formato HH:MM). No uses herramientas, no leas ni escribas ficheros.' }
}
if (-not $Titular -or $Titular.Trim().Length -lt 4) { Salir @{ ok = $false; detalle = 'falta -Titular (titular corto del encargo)' } }
if (-not $Encargo -or $Encargo.Trim().Length -lt 5) { Salir @{ ok = $false; detalle = 'falta -Encargo' } }
if ((Sanear $Encargo) -ne $Encargo.Trim() -or (Sanear $Titular) -ne $Titular.Trim()) { Salir @{ ok = $false; detalle = 'el encargo parece llevar un secreto, correo o IP: quitalo antes de mandarlo' } }
$Titular = $Titular.Trim(); if ($Titular.Length -gt 80) { $Titular = $Titular.Substring(0, 79) + '…' }
$Encargo = $Encargo.Trim()
$ahora = Get-Date
$ini = $ahora.ToString('HH:mm:ss')
$ms = [DateTimeOffset]::new($ahora).ToUnixTimeMilliseconds()
$id = 'dir-' + $ms.ToString('x') + '-' + ([guid]::NewGuid().ToString('N').Substring(0, 8))
LogLine "encargo $id titular='$Titular' de=$De ventana=$(-not $SinVentana) ejecutar=$(-not $SinEjecutar)"

# 1) Registro en Win95 (hora de inicio = la del alta, en Madrid)
$textoReg = "$Titular — $Encargo"
if ($textoReg.Length -gt 1450) { $textoReg = $textoReg.Substring(0, 1449) + '…' }
$reg = if ($DryRun) { @{ ok = $true; simulado = $true } } else { RegistrarWin95 $id 'in_progress' $textoReg '' }
LogLine "win95 alta ok=$($reg.ok) $($reg.error)"

# 2) Ventana (la CLI de Smith en la zona inferior del tercer tercio)
$w = AsegurarVentana
LogLine "ventana abierta=$($w.abierta) $($w.motivo)"

# 3) Mandar el encargo a Smith y esperar su respuesta
$estadoFinal = 'sin_ejecutar'; $respuesta = ''
if (-not $SinEjecutar -and -not $DryRun) {
  $prompt = @(
    "Eres Smith, agente Grok CLI del equipo de Jobs en AdmiraNeXT. Encargo de $De (COO del Consejo) lanzado desde AdmiraNeXT03, interfaz CLI. Responde en español, breve y directo.",
    "ID: $id · Titular: $Titular · Inicio: $ini (Madrid)",
    '',
    $Encargo
  ) -join "`n"
  $g = Gate "encargo $id" $prompt
  LogLine "gate encargo rc=$($g.rc) $($g.texto)"
  if ($g.rc -ne 0 -or $g.texto -notmatch 'OK') { $estadoFinal = 'blocked'; $respuesta = 'No se pudo entregar el encargo a Smith (enlace SSH restringido con el MacBookPro16 sin respuesta).' }
  else {
    $t0 = Get-Date; $estadoFinal = 'in_progress'
    while (((Get-Date) - $t0).TotalSeconds -lt $EsperaSeg) {
      Start-Sleep -Seconds 3
      if ($w.abierta -and $w.zona -and -not $DryRun) { $vv = VentanaSmith; if ($vv -and -not (PlayerVisible)) { [void][SM]::Put($vv.h, $w.zona.x, $w.zona.y, $w.zona.w, $w.zona.h); [SM]::Subir($vv.h) } }  # la mantiene a la vista, sin activarla
      $e = Gate "estado $id"
      if ($e.texto -match 'estado=(done|blocked)') {
        $estadoFinal = $Matches[1]
        $i = $e.texto.IndexOf('--respuesta--'); if ($i -ge 0) { $respuesta = $e.texto.Substring($i + 13).Trim() }
        break
      }
    }
    if ($estadoFinal -eq 'in_progress') { $respuesta = "Smith no ha contestado en $EsperaSeg s; el encargo sigue en su cola y se ve en la ventana." }
  }
}

# 4) Cierre en Win95 con la respuesta saneada
$resp = Sanear $respuesta
if ($resp.Length -gt 3800) { $resp = $resp.Substring(0, 3799) + '…' }
$cierre = $null
if (-not $DryRun -and $estadoFinal -ne 'sin_ejecutar') {
  $est = switch ($estadoFinal) { 'done' { 'done' } 'blocked' { 'blocked' } default { 'in_progress' } }
  $res2 = if ($resp) { $resp } else { '' }
  $cierre = RegistrarWin95 $id $est $textoReg $res2
  if (-not $cierre.ok -and $res2) { $cierre = RegistrarWin95 $id $est $textoReg '(respuesta retenida por saneado; se ve en la ventana de Smith)' }
  LogLine "win95 cierre estado=$est ok=$($cierre.ok) $($cierre.error)"
}
$o = @{ ok = ($reg.ok -and ($estadoFinal -ne 'blocked')); id = $id; titular = $Titular; agente = 'Smith'; equipo = $EQUIPO; interfaz = 'CLI'; ejecuta_en = 'MacBookPro16'; inicio = $ini + ' (Madrid)'
        estado = $estadoFinal; win95 = @{ alta = $reg.ok; cierre = $(if ($cierre) { $cierre.ok } else { $null }); url = 'https://admira.live/windows95/' }
        ventana = $w }
if ($resp) { $o.respuesta = $(if ($resp.Length -gt 300) { $resp.Substring(0, 299) + '…' } else { $resp }) }
if ($reg.error) { $o.error_win95 = $reg.error }
Salir $o
