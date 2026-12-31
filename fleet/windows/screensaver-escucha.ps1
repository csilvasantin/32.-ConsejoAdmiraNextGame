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
function MonitoresHorizontales {
 $m=@([System.Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Width -ge $_.Bounds.Height } | Sort-Object { $_.Bounds.Left }, { $_.Bounds.Top })
 if (-not $m.Count) { $m=@([System.Windows.Forms.Screen]::PrimaryScreen) }
 return $m
}
function PerfilMonitor([int]$i) { if ($i -eq 0) { return $Perfil }; return ($Perfil + '-' + ($i+1)) }
function Encima {
 $a=AreaTotal
 BajarPlayers
 $mons=@(MonitoresHorizontales)
 if ($mons.Count -gt 1) {
   $procs=@(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -match 'chrome-screensaver' })
   for ($i=0;$i -lt $mons.Count;$i++) {
     $perfil=PerfilMonitor $i
     $bb=$mons[$i].Bounds
     $set=New-Object 'System.Collections.Generic.HashSet[uint32]'
     foreach ($pr in $procs) {
       if ([string]$pr.CommandLine -match ('--user-data-dir=([^"]*?chrome-screensaver(?:-\d+)?)(?:"|\s|$)')) {
         $usado=$Matches[1].Trim()
         if ($usado -eq $perfil) { [void]$set.Add([uint32]$pr.ProcessId) }
       }
     }
     if (-not $set.Count) { continue }
     foreach ($h in @([SSWin]::Ventanas($set))) {
       if ([SSPrioridad]::IsIconic($h)) { [void][SSPrioridad]::ShowWindow($h,4) }
       $st=[SSWin]::GetWindowLong($h,-16)
       $nuevo=$st -band (-bnot 0x00C00000) -band (-bnot 0x00040000)
       if ($nuevo -ne $st) { [void][SSWin]::SetWindowLong($h,-16,$nuevo) }
       [void][SSWin]::SetWindowPos($h,[IntPtr](-1),$bb.Left,$bb.Top,$bb.Width,$bb.Height,0x0010 -bor 0x0020)
     }
   }
   return
 }
 foreach ($h in @(VentanasSS)) {
   if ([SSPrioridad]::IsIconic($h)) { [void][SSPrioridad]::ShowWindow($h,4) }
   $st=[SSWin]::GetWindowLong($h,-16)
   $nuevo=$st -band (-bnot 0x00C00000) -band (-bnot 0x00040000)
   if ($nuevo -ne $st) { [void][SSWin]::SetWindowLong($h,-16,$nuevo) }
   [void][SSWin]::SetWindowPos($h,[IntPtr](-1),$a.x,$a.y,$a.w,$a.h,0x0010 -bor 0x0020)
 }
}
function FaltaMonitor {
 $mons=@(MonitoresHorizontales)
 if ($mons.Count -le 1) { return $false }
 $procs=@(ProcesosSS)
 for ($i=0;$i -lt $mons.Count;$i++) {
   $perfil=PerfilMonitor $i
   $hay=$false
   foreach ($pr in $procs) {
     if ([string]$pr.CommandLine -match ('--user-data-dir=([^"]*?chrome-screensaver(?:-\d+)?)(?:"|\s|$)')) {
       if ($Matches[1].Trim() -eq $perfil) { $hay=$true }
     }
   }
   if (-not $hay) { return $true }
 }
 return $false
}
function Abrir([string]$url) {
 $chrome='C:\Program Files\Google\Chrome\Application\chrome.exe'
 if (-not (Test-Path $chrome)) { $chrome='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe' }
 if (-not (Test-Path $chrome)) { return @{ok=$false;detalle='Chrome no esta instalado'} }
 if (@(ProcesosSS).Count) { [void](Cerrar) }
 $a=AreaTotal
 $mons=@(MonitoresHorizontales)
 $cantidad=if ($mons.Count -gt 1) { $mons.Count } else { 1 }
 for ($i=0;$i -lt $cantidad;$i++) {
   $perfil=PerfilMonitor $i
   New-Item -ItemType Directory -Force -Path $perfil | Out-Null
   if ($cantidad -gt 1) {
     $bb=$mons[$i].Bounds
     $zona=@{x=$bb.Left;y=$bb.Top;w=$bb.Width;h=$bb.Height}
     $lado=if ($i -eq 0) { 'izq' } else { 'der' }
     $sep=if ($url.Contains('?')) { '&' } else { '?' }
     $u=$url+$sep+'lado='+$lado
     # Comillas necesarias si la URL contiene &, Start-Process las conserva como un solo argumento.
   } else { $zona=$a; $u=$url }
   $ar=@("--user-data-dir=$perfil",'--no-first-run','--no-default-browser-check','--disable-session-crash-bubble','--noerrdialogs','--disable-infobars',
         '--autoplay-policy=no-user-gesture-required',"--window-position=$($zona.x),$($zona.y)","--window-size=$($zona.w),$($zona.h)",'--kiosk',$u)
   Start-Process -FilePath $chrome -ArgumentList $ar | Out-Null
   if ($cantidad -gt 1) {
     for ($n=0;$n -lt 12;$n++) { Start-Sleep -Milliseconds 250; Encima }
   }
 }
 for ($i=0;$i -lt 40 -and -not @(VentanasSS).Count;$i++) { Start-Sleep -Milliseconds 500 }
 if (-not @(VentanasSS).Count) { return @{ok=$false;detalle='la ventana del screensaver no aparecio'} }
 for ($i=0;$i -lt 3;$i++) { Encima; Start-Sleep -Milliseconds 400 }
 if (FaltaMonitor) { return @{ok=$false;detalle='no se abrio el screensaver en todos los monitores horizontales'} }
 return @{ok=$true;detalle="screensaver en pantalla ($($a.w)x$($a.h)), $cantidad ventana(s)"}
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

# Prioridad del screensaver mientras su orden siga activa.
# Los vigilantes leen esta senal y dejan de subir o relanzar el player. El player sigue vivo debajo.
# Si el player vuelve a subir, se coloca detras; solo una orden de cierre termina el screensaver.
$FlagF = Join-Path $Dir 'screensaver-activo.json'
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class SSPrioridad {
 public delegate bool EP(IntPtr h, IntPtr l);
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h,int i);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int c);
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int cx,int cy,uint f);
 [DllImport("user32.dll")] static extern bool EnumWindows(EP f,IntPtr l);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 public static List<IntPtr> All(){var l=new List<IntPtr>();EnumWindows((h,x)=>{l.Add(h);return true;},IntPtr.Zero);return l;}
 public static string Txt(IntPtr h){var s=new StringBuilder(256);GetWindowText(h,s,256);return s.ToString();}
 public static string Cls(IntPtr h){var s=new StringBuilder(256);GetClassName(h,s,256);return s.ToString();}
}
'@
$script:flag = $null
$script:flagT = [datetime]::MinValue
function LeerPrioridad {
 try { if (Test-Path -LiteralPath $FlagF) { return ([IO.File]::ReadAllText($FlagF,[Text.Encoding]::UTF8) | ConvertFrom-Json) } } catch {}
 return $null
}
function GuardarPrioridad {
 try {
   $script:flag.latido = (Get-Date).ToString('s')
   $tmp = $FlagF + '.tmp'
   [IO.File]::WriteAllText($tmp,($script:flag | ConvertTo-Json -Depth 6 -Compress),(New-Object Text.UTF8Encoding $false))
   [IO.File]::WriteAllText($FlagF,[IO.File]::ReadAllText($tmp),(New-Object Text.UTF8Encoding $false))
   $script:flagT = Get-Date
 } catch { L ('senal screensaver: '+$_.Exception.Message) }
}
function RestaurarEntrada($p) {
 try {
   if (-not $p) { return }
   $h=[IntPtr][int64]$p.hwnd
   if (-not [SSPrioridad]::IsWindow($h)) { return }
   $wp=[uint32]0; [void][SSPrioridad]::GetWindowThreadProcessId($h,[ref]$wp)
   if ([int]$wp -ne [int]$p.pid) { return }
   if ($p.PSObject.Properties['apartado'] -and $p.apartado -and [SSPrioridad]::IsIconic($h)) { [void][SSPrioridad]::ShowWindow($h,4) }
   $top = $false
   if ($p.PSObject.Properties['topmost']) { $top=[bool]$p.topmost }
   if ($top) { [void][SSPrioridad]::SetWindowPos($h,[IntPtr](-1),0,0,0,0,0x0013) }
 } catch {}
}
function ActivarPrioridad([string]$id) {
 if ($script:flag -and $script:flag.activo) {
   $script:flag.id=$id
   if (((Get-Date)-$script:flagT).TotalSeconds -ge 15) { GuardarPrioridad }
   return
 }
 $area=AreaTotal
 $mons=@([System.Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Width -ge $_.Bounds.Height } | ForEach-Object {
   @{l=$_.Bounds.Left;t=$_.Bounds.Top;r=$_.Bounds.Right;b=$_.Bounds.Bottom}
 })
 $prev=@()
 $old=LeerPrioridad
 if ($old -and $old.activo) { $prev=@($old.previo | Where-Object { $_ }) }
 $script:flag=[pscustomobject]@{activo=$true;id=$id;latido='';area=@{x=$area.x;y=$area.y;w=$area.w;h=$area.h;monitores=$mons};previo=$prev}
 GuardarPrioridad
 # Recuperar ventanas que hubiera minimizado la version anterior con exclusion.
 $legacy=@($prev | Where-Object { $_.PSObject.Properties['apartado'] -and $_.apartado })
 foreach ($p in $legacy) {
   $h=[IntPtr][int64]$p.hwnd
   if ([SSPrioridad]::IsWindow($h)) {
     $wp=[uint32]0;[void][SSPrioridad]::GetWindowThreadProcessId($h,[ref]$wp)
     if ([int]$wp -eq [int]$p.pid -and [SSPrioridad]::IsIconic($h)) { [void][SSPrioridad]::ShowWindow($h,4) }
   }
 }
 if ($legacy.Count) { Encima }
}
function BajarPlayers {
 if (-not $script:flag -or -not $script:flag.activo) { return }
 $ss=@(VentanasSS)
 $pids=@{}; foreach ($p in @(ProcesosSS)) { $pids[[int]$p.ProcessId]=$true }
 $cambio=$false
 foreach ($h in [SSPrioridad]::All()) {
   if ($ss -contains $h) { continue }
   if (-not [SSPrioridad]::IsWindowVisible($h) -or [SSPrioridad]::IsIconic($h)) { continue }
   if (([SSPrioridad]::GetWindowLong($h,-20) -band 8) -eq 0) { continue }
   $wp=[uint32]0;[void][SSPrioridad]::GetWindowThreadProcessId($h,[ref]$wp)
   if ($pids.ContainsKey([int]$wp)) { continue }
   $r=New-Object SSPrioridad+RECT; [void][SSPrioridad]::GetWindowRect($h,[ref]$r)
   if (($r.R-$r.L) -lt 200 -or ($r.B-$r.T) -lt 150) { continue }
   $cx=($r.L+$r.R)/2;$cy=($r.T+$r.B)/2
   $cubierto=$false
   foreach ($m in @($script:flag.area.monitores)) { if ($cx -ge $m.l -and $cx -lt $m.r -and $cy -ge $m.t -and $cy -lt $m.b) {$cubierto=$true} }
   if (-not $cubierto) { continue }
   $pn='';try {$pn=(Get-Process -Id $wp -EA Stop).ProcessName}catch{}
   $t=[SSPrioridad]::Txt($h)
   $player=($pn -eq 'Admira Signage') -or ($pn -eq 'admira' -and $t -match '^(player|admira)$') -or (($pn -eq 'chrome' -or $pn -eq 'msedge') -and $t -match '^Admira\.tv')
   if (-not $player) { continue }
   if (-not @($script:flag.previo | Where-Object { $_ -and [int64]$_.hwnd -eq $h.ToInt64() }).Count) {
     $script:flag.previo=@($script:flag.previo | Where-Object { $_ })+@([pscustomobject]@{hwnd=$h.ToInt64();pid=[int]$wp;topmost=$true})
     $cambio=$true
     GuardarPrioridad
   }
   [void][SSPrioridad]::SetWindowPos($h,[IntPtr](-2),0,0,0,0,0x0013)
 }
}
function LiberarPrioridad {
 $f=$script:flag
 if (-not $f) { $f=LeerPrioridad }
 if ($f -and $f.activo) {
   $script:flag=$f
   $f.activo=$false
   GuardarPrioridad
   foreach ($p in @($f.previo)) { RestaurarEntrada $p }
 }
 $script:flag=$null
}


# ESC cierra el screensaver aunque Chrome no tenga el foco. No se intercepta la tecla.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Threading;
public static class SSEsc {
 [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int v);
 public static volatile bool Active;
 public static volatile bool Pressed;
 static SSEsc() {
   var t = new Thread(new ThreadStart(delegate() {
     bool before=false;
     while(true) {
       try {
         bool down=(GetAsyncKeyState(0x1B)&0x8000)!=0;
         if(Active && down && !before) Pressed=true;
         before=down;
       } catch {}
       Thread.Sleep(20);
     }
   }));
   t.IsBackground=true; t.Start();
 }
}
'@
$DescF=Join-Path $Dir 'screensaver-descartado.json'
$script:descartado=''
$script:avisoEsc=$false
try {
 if (Test-Path -LiteralPath $DescF) {
   $dj=[IO.File]::ReadAllText($DescF,[Text.Encoding]::UTF8)|ConvertFrom-Json
   $script:descartado=[string]$dj.id
   $script:avisoEsc=[bool]$dj.pendiente
 }
} catch {}
function GuardarDescartado {
 [IO.File]::WriteAllText($DescF,(@{id=$script:descartado;pendiente=[bool]$script:avisoEsc}|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding $false))
}
function AvisarEsc {
 if (-not $script:avisoEsc -or -not $script:descartado) { return }
 $res=Pedir 'POST' '/api/win95/screensaver' @{tipo='cerrado';id=$script:descartado;motivo='esc'}
 if ($res -and $res.ok) { $script:avisoEsc=$false; GuardarDescartado }
}
function DescartarEsc {
 [SSEsc]::Pressed=$false
 [SSEsc]::Active=$false
 $idEsc=[string]$script:mostrado
 if (-not $idEsc) { return }
 $script:descartado=$idEsc
 $script:avisoEsc=$true
 GuardarDescartado
 $ok=Cerrar
 L ("cerrar "+$idEsc+" (ESC) ok="+$ok)
 $script:mostrado=''
 Guardar
 LiberarPrioridad
 AvisarEsc
}

$mostrado = ''
try { if (Test-Path $EstadoF) { $j = Get-Content $EstadoF -Raw | ConvertFrom-Json; $mostrado = [string]$j.id; if ($mostrado -and -not @(ProcesosSS).Count) { $mostrado = '' } } } catch {}
function Guardar { try { [IO.File]::WriteAllText($EstadoF, (@{ id = $mostrado; t = (Get-Date).ToString('s') } | ConvertTo-Json -Compress)) } catch {} }
L "agente de screensaver iniciado pid=$PID"
$ultimoLatido = [datetime]::MinValue
while ($true) {
  try {
    if (((Get-Date) - $ultimoLatido).TotalSeconds -ge 60) { [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'latido' }); $ultimoLatido = Get-Date }
    if ([SSEsc]::Pressed -and $mostrado) { DescartarEsc }
    AvisarEsc
    $q = Pedir 'GET' '/api/win95/screensaver?cola=1'
    if ([SSEsc]::Pressed -and $mostrado) { DescartarEsc }
    if ($q -and [string]$q.pc -eq $Pc -and $q.orden) {
      $o = $q.orden; $acc = [string]$o.accion; $id = [string]$o.id
      if ($acc -eq 'mostrar' -and $script:descartado -and $id -eq $script:descartado) {
        # Descartado con ESC: no volver a abrirlo aunque el aviso a admira.live aun no haya llegado.
        if ($mostrado -or @(VentanasSS).Count) { [void](Cerrar); $mostrado=''; Guardar; LiberarPrioridad }
      } elseif ($acc -eq 'mostrar') {
        $abierto = @(VentanasSS).Count -gt 0
        if ($mostrado -ne $id -or -not $abierto -or (FaltaMonitor)) {
          $url = $Base + [string]$o.url
          ActivarPrioridad $id
          $r = Abrir $url
          L ("mostrar " + $id + " saver=" + $o.saver + " ok=" + $r.ok + " " + $r.detalle)
          if ($r.ok) { $mostrado = $id; Guardar; [SSEsc]::Pressed=$false; [SSEsc]::Active=$true }
          $cuerpo = @{ tipo = $(if ($r.ok) { 'mostrado' } else { 'fallo' }); id = $id; detalle = [string]$r.detalle }
          if ($o.consejero) { $cuerpo.consejero = [string]$o.consejero }
          [void](Pedir 'POST' '/api/win95/screensaver' $cuerpo)
        } else { ActivarPrioridad $id; Encima }
      } elseif ($acc -eq 'cerrar') {
        if (@(ProcesosSS).Count -or $mostrado) {
          $ok = Cerrar
          L ("cerrar " + $id + " (" + $o.motivo + ") ok=" + $ok)
          $mostrado = ''; Guardar
        }
        LiberarPrioridad
        if ($id) { [void](Pedir 'POST' '/api/win95/screensaver' @{ tipo = 'cerrado'; id = $id }) }
      } elseif ($mostrado -and @(VentanasSS).Count) { ActivarPrioridad $mostrado; Encima }
      elseif ($acc -eq 'nada' -and -not @(VentanasSS).Count) { LiberarPrioridad }
    }
  } catch { L ('error: ' + $_.Exception.GetType().Name + ' ' + $_.Exception.Message) }
  if ($UnaVez) { break }
  # Mientras el screensaver esta abierto se vuelve a poner encima cada 0,5 s.
  [SSEsc]::Active=[bool]($mostrado -and $mostrado -ne $script:descartado)
  $fin = (Get-Date).AddSeconds($Cada)
  while ((Get-Date) -lt $fin) {
    for ($tickEsc=0;$tickEsc -lt 5;$tickEsc++) {
      Start-Sleep -Milliseconds 100
      try { if ([SSEsc]::Pressed -and $mostrado) { DescartarEsc } } catch { L ('error ESC: '+$_.Exception.Message) }
    }
    try { if ($mostrado -and @(VentanasSS).Count) { ActivarPrioridad $mostrado; Encima } } catch {}
  }
}
