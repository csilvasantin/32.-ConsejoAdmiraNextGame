# AdmiraNeXT01-05 · Cambio de entrada de monitor por DDC/CI, VCP 0x60 (Carlos, 31-12-2026 11:11).
#   -Estado              solo lectura: monitores vistos por Windows, conexion y entrada actual.
#   -Cambiar [-Lado izq|der|principal|vertical|todos]   pone cada monitor en la entrada por la que esta conectado a este PC.
#   -Escuchar            agente: vigila, corrige solo (maximo 3 intentos por incidencia) y recoge ordenes de admira.live.
# Solo actua sobre monitores que Windows enumera (el cable DDC llega al PC). Nunca apaga ni reinicia el PC.
# Nunca oculta el cursor. No cambia un monitor cuya entrada actual no se reconoce.
param(
  [switch]$Estado,
  [switch]$Cambiar,
  [ValidateSet('izq','der','principal','vertical','todos')][string]$Lado = 'todos',
  [switch]$Escuchar,
  [switch]$UnaVez
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
if ($env:COMPUTERNAME -notmatch '^ADMIRANEXT0?([1-5])$') { '{"ok":false,"detalle":"Solo para AdmiraNeXT01-05."}'; exit 1 }
$Pc = '0' + $Matches[1]
$Dir = 'C:\ProgramData\AdmiraNeXT'
$Log = Join-Path $Dir 'entrada-monitor.log'
$MaxIntentos = 3

function Log([string]$t) { try {
  if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 512KB) { Move-Item $Log ($Log + '.old') -Force }
  Add-Content -LiteralPath $Log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $t) -Encoding UTF8
} catch {} }

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class AdmiraEntrada {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct MI { public int cb; public RECT rc; public RECT work; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dev; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct PM { public IntPtr h; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string desc; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct DD { public int cb; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string name; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string desc;
    public int flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string id; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string key; }
  public delegate bool EnumProc(IntPtr h, IntPtr hdc, IntPtr r, IntPtr d);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr clip, EnumProc cb, IntPtr d);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h, ref MI mi);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevices(string dev, uint i, ref DD dd, uint flags);
  [DllImport("dxva2.dll")] static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr h, ref uint n);
  [DllImport("dxva2.dll")] static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr h, uint n, [Out] PM[] a);
  [DllImport("dxva2.dll")] static extern bool DestroyPhysicalMonitor(IntPtr h);
  [DllImport("dxva2.dll")] static extern bool GetVCPFeatureAndVCPFeatureReply(IntPtr h, byte code, IntPtr type, ref uint cur, ref uint max);
  [DllImport("dxva2.dll")] static extern bool SetVCPFeature(IntPtr h, byte code, uint val);
  static List<IntPtr> hs = new List<IntPtr>();
  static bool Cb(IntPtr h, IntPtr hdc, IntPtr r, IntPtr d) { hs.Add(h); return true; }
  public static List<string> Listar() {
    var l = new List<string>(); hs = new List<IntPtr>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, Cb, IntPtr.Zero);
    foreach (var h in hs) {
      var mi = new MI(); mi.cb = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(h, ref mi);
      var dd = new DD(); dd.cb = Marshal.SizeOf(typeof(DD)); EnumDisplayDevices(mi.dev, 0, ref dd, 1);
      l.Add(string.Format("{0}|{1}|{2}|{3}|{4}|{5}", mi.dev, mi.rc.L, mi.rc.T, mi.rc.R - mi.rc.L, mi.rc.B - mi.rc.T, dd.id));
    }
    return l;
  }
  static IntPtr Fisico(string dev, out PM[] arr) {
    arr = null; hs = new List<IntPtr>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, Cb, IntPtr.Zero);
    foreach (var h in hs) {
      var mi = new MI(); mi.cb = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(h, ref mi);
      if (mi.dev != dev) continue;
      uint n = 0; if (!GetNumberOfPhysicalMonitorsFromHMONITOR(h, ref n) || n == 0) return IntPtr.Zero;
      arr = new PM[n]; if (!GetPhysicalMonitorsFromHMONITOR(h, n, arr)) return IntPtr.Zero;
      return arr[0].h;
    }
    return new IntPtr(-1);
  }
  public static int Leer(string dev) {
    PM[] arr; IntPtr p = Fisico(dev, out arr);
    if (arr == null) return -1;
    try { uint c = 0, m = 0; for (int i = 0; i < 3; i++) { if (GetVCPFeatureAndVCPFeatureReply(p, 0x60, IntPtr.Zero, ref c, ref m)) return (int)(c & 0xFF); System.Threading.Thread.Sleep(150); } return -1; }
    finally { foreach (var a in arr) DestroyPhysicalMonitor(a.h); }
  }
  public static bool Escribir(string dev, int valor) {
    PM[] arr; IntPtr p = Fisico(dev, out arr);
    if (arr == null) return false;
    try { return SetVCPFeature(p, 0x60, (uint)valor); }
    finally { foreach (var a in arr) DestroyPhysicalMonitor(a.h); }
  }
}
'@

$NombreEntrada = @{ 0x01='VGA'; 0x03='DVI'; 0x0F='DisplayPort'; 0x10='DisplayPort-2'; 0x11='HDMI-1'; 0x12='HDMI-2' }
$Conocidas = @(0x01, 0x03, 0x0F, 0x10, 0x11, 0x12)
function EsperadaPorConexion([int]$tech) { switch ($tech) { 10 { 0x0F } 5 { 0x11 } 4 { 0x03 } 0 { 0x01 } default { -1 } } }
function NombreConexion([int]$tech) { switch ($tech) { 10 { 'DisplayPort' } 5 { 'HDMI' } 4 { 'DVI' } 0 { 'VGA' } default { 'tipo ' + $tech } } }
function NombreEntradaDe([int]$a) { if ($a -lt 0) { 'sin lectura' } elseif ($NombreEntrada.ContainsKey($a)) { $NombreEntrada[$a] } else { '0x{0:X2}' -f $a } }

function Monitores {
  $con = @{}
  try { foreach ($c in Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorConnectionParams -ErrorAction Stop) { $con[$c.InstanceName.ToUpper()] = [int]$c.VideoOutputTechnology } } catch {}
  $nombres = @{}
  try { foreach ($w in Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction Stop) { $nombres[$w.InstanceName.ToUpper()] = ((-join [char[]]($w.ManufacturerName -ne 0)) + ' ' + (-join [char[]]($w.UserFriendlyName -ne 0))).Trim() } } catch {}
  $lista = @()
  foreach ($s in [AdmiraEntrada]::Listar()) {
    $p = $s.Split('|')
    $clave = ''
    $mm = [regex]::Match($p[5], 'DISPLAY#([^#]+)#([^#]+)#')
    if ($mm.Success) { $clave = ('DISPLAY\' + $mm.Groups[1].Value + '\' + $mm.Groups[2].Value + '_0').ToUpper() }
    $tech = if ($con.ContainsKey($clave)) { $con[$clave] } else { -1 }
    $lista += [pscustomobject]@{ dev=$p[0]; x=[int]$p[1]; y=[int]$p[2]; w=[int]$p[3]; h=[int]$p[4]; hw=$clave; modelo=$(if ($nombres.ContainsKey($clave)) { $nombres[$clave] } else { '' }); tech=$tech; lado='' }
  }
  $lista = @($lista | Sort-Object x, y)
  $doble = $Pc -in @('02','04')
  $i = 0
  foreach ($m in $lista) {
    if ($m.h -gt $m.w) { $m.lado = 'vertical' }
    elseif ($doble) { $m.lado = $(if ($i -eq 0 -and $lista.Count -ge 1) { if ($lista.Count -eq 1) { if ($m.x -lt 0) { 'izq' } else { 'der' } } else { 'izq' } } else { 'der' }) }
    else { $m.lado = 'principal' }
    $i++
  }
  return $lista
}

function Esperados { return 2 }

function Revisar([string]$lado, [bool]$forzar, [hashtable]$intentos) {
  $mons = @(Monitores)
  $res = @(); $cambio = $false; $fallo = $false
  foreach ($m in $mons) {
    if ($lado -ne 'todos' -and $m.lado -ne $lado) { continue }
    $esp = EsperadaPorConexion $m.tech
    $act = [AdmiraEntrada]::Leer($m.dev)
    $etq = '{0} {1} ({2})' -f $m.lado, $m.modelo, (NombreConexion $m.tech)
    if ($esp -lt 0) { $res += ($etq + ': conexion sin entrada conocida'); continue }
    if ($act -lt 0) { $res += ($etq + ': no responde a DDC/CI'); if ($forzar) { $fallo = $true }; continue }
    $na = NombreEntradaDe $act
    if ($act -eq $esp) { $res += ($etq + ': ya esta en ' + $na); if ($intentos) { $intentos.Remove($m.hw) }; continue }
    if ($Conocidas -notcontains $act) { $res += ($etq + ': entrada actual ' + $na + ' no reconocida; no se toca'); continue }
    $k = $m.hw
    if (-not $forzar -and $intentos -and $intentos.ContainsKey($k) -and $intentos[$k] -ge $MaxIntentos) { $res += ($etq + ': en ' + $na + ', limite de ' + $MaxIntentos + ' intentos alcanzado'); $fallo = $true; continue }
    if ($intentos) { $intentos[$k] = 1 + [int]$intentos[$k] }
    $ok = [AdmiraEntrada]::Escribir($m.dev, $esp)
    Start-Sleep -Seconds 4
    $desp = [AdmiraEntrada]::Leer($m.dev)
    $bien = $desp -eq $esp
    if ($bien) { $cambio = $true; if ($intentos) { $intentos.Remove($k) } } else { $fallo = $true }
    $linea = $etq + ': estaba en ' + $na + '; cambio a ' + $NombreEntrada[$esp] + ' enviado=' + $ok + ', ahora ' + (NombreEntradaDe $desp)
    $res += $linea
    Log $linea
  }
  if ($lado -ne 'todos' -and -not ($mons | Where-Object { $_.lado -eq $lado })) {
    $res += ($lado + ': Windows no ve ese monitor; desde el PC no se le puede mandar DDC/CI')
    $fallo = $true
    Log ($lado + ': monitor no enumerado por Windows; no alcanzable por DDC/CI')
  }
  return [pscustomobject]@{ ok = (-not $fallo); cambio = $cambio; monitores = $mons.Count; detalle = ($res -join ' | ') }
}

function Foto {
  @(Monitores) | ForEach-Object {
    $a = [AdmiraEntrada]::Leer($_.dev)
    [pscustomobject]@{ lado=$_.lado; modelo=$_.modelo; conexion=(NombreConexion $_.tech); entrada=$(if ($a -lt 0) { 'sin DDC' } else { NombreEntradaDe $a }); ok=($a -ge 0) }
  }
}

if ($Estado -or (-not $Cambiar -and -not $Escuchar)) {
  [pscustomobject]@{ ok=$true; pc=$Pc; monitores=@(Foto) } | ConvertTo-Json -Compress -Depth 4
  exit 0
}
if ($Cambiar) {
  $r = Revisar $Lado $true $null
  Log ('manual ' + $Lado + ': ' + $r.detalle)
  $r | ConvertTo-Json -Compress
  exit 0
}

# ---- Escuchar ----
if ((Get-Process -Id $PID).SessionId -eq 0) { Log 'debe correr en la sesion del escritorio'; exit 1 }
$mutex = New-Object Threading.Mutex($false, 'Local\AdmiraNeXTEntradaMonitor')
try { if (-not $mutex.WaitOne(0)) { exit 0 } } catch [Threading.AbandonedMutexException] {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = 'https://www.admira.live'
$script:Cookie = ''; $script:CookieT = [datetime]::MinValue
function Http([string]$metodo, [string]$ruta, [string]$cuerpo = $null, [string]$tipo = 'application/json') {
  $r = [Net.HttpWebRequest]::Create($Base + $ruta); $r.Method = $metodo; $r.Timeout = 10000; $r.ReadWriteTimeout = 10000
  $r.AllowAutoRedirect = $false; $r.UserAgent = 'admiranext-entrada-monitor/1'
  if ($script:Cookie) { $r.Headers['Cookie'] = $script:Cookie }
  try {
    if ($metodo -ne 'GET' -and $cuerpo) { $b = [Text.Encoding]::UTF8.GetBytes($cuerpo); $r.ContentType = $tipo; $r.ContentLength = $b.Length; $s = $r.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close() }
    try { $resp = $r.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response; if (-not $resp) { return @{ st = 0 } } }
    $st = [int]$resp.StatusCode; $sc = $resp.Headers['Set-Cookie']
    $sr = New-Object IO.StreamReader($resp.GetResponseStream()); $txt = $sr.ReadToEnd(); $sr.Close(); $resp.Close()
    return @{ st = $st; txt = $txt; setCookie = $sc }
  } catch { return @{ st = 0 } }
}
function Entrar {
  try {
    $k = [IO.File]::ReadAllText((Join-Path $Dir 'dispositivo.key')).Trim()
    if ($k -notmatch '^[A-Za-z0-9_-]{32,200}$') { return $false }
    $script:Cookie = ''
    $b = 'pc=' + $Pc + '&k=' + [Uri]::EscapeDataString($k) + '&a=' + [Uri]::EscapeDataString('/windows95/')
    $k = $null
    $r = Http 'POST' '/puerta/dispositivo' $b 'application/x-www-form-urlencoded'
    if ($r.setCookie -match '(__Host-admira_puerta=[^;,\s]+)') { $script:Cookie = $Matches[1]; $script:CookieT = Get-Date; return $true }
  } catch {}
  return $false
}
function Pedir([string]$m, [string]$ruta, $o = $null) {
  if (-not $script:Cookie -or ((Get-Date) - $script:CookieT).TotalHours -gt 6) { if (-not (Entrar)) { return $null } }
  $b = $null; if ($o -ne $null) { $b = ConvertTo-Json -InputObject $o -Compress -Depth 4 }
  $r = Http $m $ruta $b
  if ($r.st -eq 401 -or $r.st -eq 403) { if (Entrar) { $r = Http $m $ruta $b } }
  if ($r.st -ne 200) { $script:UltimoEstado = $r.st; return $null }
  try { return ($r.txt | ConvertFrom-Json) } catch { return $null }
}

$intentos = @{}
$hechas = New-Object System.Collections.Generic.List[string]
$ultimaAuto = [datetime]::MinValue; $ultimoLatido = [datetime]::MinValue; $firmaAntes = ''; $soloUnoDesde = $null
Log ('agente de entrada de monitores iniciado en AdmiraNeXT' + $Pc)
try {
 while ($true) {
  try {
   if (((Get-Date) - $ultimaAuto).TotalSeconds -ge 20) {
    $ultimaAuto = Get-Date
    $mons = @(Monitores)
    $firma = ($mons | ForEach-Object { $_.hw + '@' + $_.x }) -join ','
    if ($mons.Count -lt (Esperados)) {
     if (-not $soloUnoDesde) { $soloUnoDesde = Get-Date; Log ('Windows ve ' + $mons.Count + ' monitor(es) de ' + (Esperados) + ' esperados') }
    } else { if ($soloUnoDesde) { Log ('Windows vuelve a ver ' + $mons.Count + ' monitores') }; $soloUnoDesde = $null; if ($firma -ne $firmaAntes) { $intentos = @{} } }
    $firmaAntes = $firma
    $r = Revisar 'todos' $false $intentos
    if ($r.cambio) { Log ('automatico: ' + $r.detalle) }
    if (((Get-Date) - $ultimoLatido).TotalMinutes -ge 5 -or $r.cambio) {
     $foto = @(Foto)
     if (Pedir 'POST' '/api/win95/entrada-monitor' @{ tipo='latido'; monitores=$foto }) { $ultimoLatido = Get-Date }
     elseif ($ultimoLatido -eq [datetime]::MinValue) { Log ('latido no aceptado por admira.live (HTTP ' + $script:UltimoEstado + ')'); $ultimoLatido = (Get-Date).AddMinutes(-4) }
    }
   }
   $q = Pedir 'GET' '/api/win95/entrada-monitor?cola=1'
   if ($q -and [string]$q.pc -eq $Pc -and $q.orden) {
    $o = $q.orden; $id = [string]$o.id
    if (-not $hechas.Contains($id)) {
     $lado = [string]$o.lado; if (@('izq','der','principal','vertical','todos') -notcontains $lado) { $lado = 'todos' }
     $r = Revisar $lado $true $null
     $hechas.Add($id); while ($hechas.Count -gt 30) { $hechas.RemoveAt(0) }
     Log ('orden ' + $id + ' ' + $lado + ' ok=' + $r.ok + ': ' + $r.detalle)
     [void](Pedir 'POST' '/api/win95/entrada-monitor' @{ tipo='resultado'; id=$id; ok=[bool]$r.ok; detalle=[string]$r.detalle })
     $ultimoLatido = [datetime]::MinValue
    }
   }
  } catch { Log ('error: ' + $_.Exception.GetType().Name + ' ' + $_.Exception.Message) }
  if ($UnaVez) { break }
  Start-Sleep -Seconds 5
 }
} finally { $mutex.ReleaseMutex() }
