# AdmiraNeXT01, 03 y 05 · Control exclusivo del Philips vertical (Carlos, 30-dic-2026).
#   -Accion estado|encender|apagar [-Escuchar]
# SICP por LAN si existe %LOCALAPPDATA%\AdmiraNeXT\vertical-philips.json; si no, DDC/CI del Philips activo.
# Nunca apaga el PC ni toca el monitor ultrawide. Nunca oculta el cursor.
param(
  [ValidateSet('estado','encender','apagar')][string]$Accion='estado',
  [switch]$Escuchar,
  [switch]$UnaVez
)
$ErrorActionPreference='Continue'
$ProgressPreference='SilentlyContinue'
if ($env:COMPUTERNAME -notmatch '^ADMIRANEXT0?([135])$') { '{"ok":false,"detalle":"Este control solo funciona en AdmiraNeXT01, 03 y 05."}'; exit 1 }
$Pc='0'+$Matches[1]
if ((Get-Process -Id $PID).SessionId -eq 0) { '{"ok":false,"detalle":"El control debe ejecutarse en la sesion del escritorio de Windows."}'; exit 1 }
$Local=Join-Path $env:LOCALAPPDATA 'AdmiraNeXT'
if(-not (Test-Path $Local)){New-Item -ItemType Directory -Force -Path $Local | Out-Null}
$Cfg=Join-Path $Local 'vertical-philips.json'
$Log=Join-Path $Local 'vertical-philips.log'
function Log([string]$t){try{
 if((Test-Path $Log) -and (Get-Item $Log).Length -gt 512KB){Move-Item $Log ($Log+'.old') -Force}
 Add-Content -LiteralPath $Log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss')+' '+$t) -Encoding UTF8
}catch{}}

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class AdmiraPhilipsVertical {
 [StructLayout(LayoutKind.Sequential)] public struct POINT{public int X,Y;}
 [StructLayout(LayoutKind.Sequential)] public struct RECT{public int L,T,R,B;}
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] public struct MI{
  public int cb; public RECT rc,work; public uint flags;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string dev;
 }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] public struct DD{
  public int cb;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string name;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string desc;
  public int flags;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string id;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string key;
 }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] public struct PM{
  public IntPtr h;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string d;
 }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] public struct NAME{
  public uint type,size,lo; public int hi; public uint id;
  public uint flags,tech; public ushort make,product; public uint connector;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=64)] public string friendly;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string path;
 }
 delegate bool CB(IntPtr h,IntPtr dc,ref RECT r,IntPtr l);
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
 [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr clip,CB cb,IntPtr l);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h,ref MI m);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevices(string d,uint i,ref DD x,uint f);
 [DllImport("dxva2.dll")] static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr h,ref uint n);
 [DllImport("dxva2.dll",CharSet=CharSet.Unicode)] static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr h,uint n,[Out] PM[] m);
 [DllImport("dxva2.dll")] static extern bool GetVCPFeatureAndVCPFeatureReply(IntPtr h,byte c,IntPtr t,ref uint v,ref uint max);
 [DllImport("dxva2.dll")] static extern bool SetVCPFeature(IntPtr h,byte c,uint v);
 [DllImport("dxva2.dll")] static extern bool DestroyPhysicalMonitor(IntPtr h);
 [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint f,out uint p,out uint m);
 [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint f,ref uint p,IntPtr paths,ref uint m,IntPtr modes,IntPtr t);
 [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo(ref NAME n);
 [DllImport("user32.dll")] public static extern int SetDisplayConfig(uint np,IntPtr p,uint nm,IntPtr m,uint flags);

 static bool EsPhilips(string id){return id!=null && (id.IndexOf("DISPLAY#PHL",StringComparison.OrdinalIgnoreCase)>=0);}
 static List<IntPtr> Philips(){
  var found=new List<IntPtr>();
  EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,delegate(IntPtr h,IntPtr dc,ref RECT r,IntPtr l){
   var m=new MI();m.cb=Marshal.SizeOf(typeof(MI));
   if(!GetMonitorInfo(h,ref m))return true;
   int total=0;bool ph=false;
   for(uint j=0;j<8;j++){var d=new DD();d.cb=Marshal.SizeOf(typeof(DD));if(!EnumDisplayDevices(m.dev,j,ref d,1))break;
    if((d.flags&1)!=0){total++;if(EsPhilips(d.id))ph=true;}}
   if(ph && total==1 && (m.flags&1)==0)found.Add(h);
   return true;
  },IntPtr.Zero);
  return found;
 }
 public static string Modelo(out bool activo){
  activo=false; string modelo="";
  uint p,m; if(GetDisplayConfigBufferSizes(1,out p,out m)!=0)return modelo;
  IntPtr pp=Marshal.AllocHGlobal((int)Math.Max(1,p)*72),mm=Marshal.AllocHGlobal((int)Math.Max(1,m)*64);
  try{
   if(QueryDisplayConfig(1,ref p,pp,ref m,mm,IntPtr.Zero)!=0)return modelo;
   for(int i=0;i<p;i++){
    IntPtr x=new IntPtr(pp.ToInt64()+i*72);
    int avail=Marshal.ReadInt32(x,60),flags=Marshal.ReadInt32(x,68);
    if(avail==0&&(flags&1)==0)continue;
    var n=new NAME();n.type=2;n.size=(uint)Marshal.SizeOf(typeof(NAME));
    n.lo=unchecked((uint)Marshal.ReadInt32(x,20));n.hi=Marshal.ReadInt32(x,24);n.id=unchecked((uint)Marshal.ReadInt32(x,28));
    if(DisplayConfigGetDeviceInfo(ref n)!=0)continue;
    if(EsPhilips(n.path)){
      modelo=String.IsNullOrEmpty(n.friendly)?"Philips":n.friendly;
      if((flags&1)!=0){activo=true;return modelo;}
    }
   }
  }finally{Marshal.FreeHGlobal(pp);Marshal.FreeHGlobal(mm);}
  return modelo;
 }
 public static bool Duplicado(){var hs=Philips();return hs.Count!=1;}
 public static int Ddc(){
  var hs=Philips(); if(hs.Count!=1)return -1;
  uint n=0;if(!GetNumberOfPhysicalMonitorsFromHMONITOR(hs[0],ref n)||n==0)return -1;
  var a=new PM[n];if(!GetPhysicalMonitorsFromHMONITOR(hs[0],n,a))return -1;
  try{if(n!=1)return -1;uint v=0,max=0;return GetVCPFeatureAndVCPFeatureReply(a[0].h,0xD6,IntPtr.Zero,ref v,ref max)?(int)v:-1;}
  finally{foreach(var p in a)DestroyPhysicalMonitor(p.h);}
 }
 public static bool CambiarDdc(bool on){
  // Solo si el propio Philips informa de que admite el control de energia.
  if(Ddc()<1)return false;
  var hs=Philips();if(hs.Count!=1)return false;
  uint n=0;if(!GetNumberOfPhysicalMonitorsFromHMONITOR(hs[0],ref n)||n==0)return false;
  var a=new PM[n];if(!GetPhysicalMonitorsFromHMONITOR(hs[0],n,a))return false;
  try{return n==1 && SetVCPFeature(a[0].h,0xD6,on?1u:4u);}
  finally{foreach(var p in a)DestroyPhysicalMonitor(p.h);}
 }
 public static int Extender(){return SetDisplayConfig(0,IntPtr.Zero,0,IntPtr.Zero,0x00000004|0x00000080);}
}
'@
try{[void][AdmiraPhilipsVertical]::SetThreadDpiAwarenessContext([IntPtr](-4))}catch{}

function EdidNombre([byte[]]$e){
 if(-not $e -or $e.Length -lt 128){return ''}
 foreach($o in 54,72,90,108){if($e[$o] -eq 0 -and $e[$o+1] -eq 0 -and $e[$o+3] -eq 252){return [Text.Encoding]::ASCII.GetString($e,$o+5,13).Trim()}}
 return ''
}
function Config {
 try{
  if(-not(Test-Path -LiteralPath $Cfg)){return $null}
  $c=Get-Content -LiteralPath $Cfg -Raw | ConvertFrom-Json
  if([string]$c.host -notmatch '^192\.168\.\d{1,3}\.\d{1,3}$' -and [string]$c.host -notmatch '^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$' -and [string]$c.host -notmatch '^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$'){return $null}
  $ip=$null;if(-not [Net.IPAddress]::TryParse([string]$c.host,[ref]$ip)){return $null}
  return $c
 }catch{return $null}
}
function Sicp($c,[byte]$cmd,[byte[]]$data=@()){
 if(-not $c){return $null}
 $t=New-Object Net.Sockets.TcpClient
 try{
  $ar=$t.BeginConnect([string]$c.host,5000,$null,$null)
  if(-not $ar.AsyncWaitHandle.WaitOne(1500)){return $null}
  $t.EndConnect($ar)
  $s=$t.GetStream();$s.ReadTimeout=1800;$s.WriteTimeout=1800
  $id=1;if($c.monitorId -ge 1 -and $c.monitorId -le 26){$id=[int]$c.monitorId}
  $b=New-Object System.Collections.Generic.List[byte]
  $b.Add([byte](5+$data.Length));$b.Add([byte]$id);$b.Add(0);$b.Add($cmd)
  foreach($v in $data){$b.Add($v)}
  $x=0;foreach($v in $b){$x=$x -bxor $v};$b.Add([byte]$x)
  $a=$b.ToArray();$s.Write($a,0,$a.Length);$s.Flush()
  $len=$s.ReadByte();if($len -lt 5 -or $len -gt 100){return $null}
  $r=New-Object byte[] $len;$r[0]=[byte]$len
  for($i=1;$i -lt $len;$i++){$v=$s.ReadByte();if($v -lt 0){return $null};$r[$i]=[byte]$v}
  $x=0;foreach($v in $r){$x=$x -bxor $v};if($x -ne 0){return $null}
  return ,$r
 }catch{return $null}finally{$t.Close()}
}
function SicpEstado($c){
 $r=Sicp $c 0x19
 if($r -and $r.Length -ge 6 -and $r[3] -eq 0x19){return [int]$r[4]}
 return -1
}
function Estado {
 $activo=$false;$modelo=[AdmiraPhilipsVertical]::Modelo([ref]$activo)
 $ddc=-1;if($activo){$ddc=[AdmiraPhilipsVertical]::Ddc()}
 $duplicado=$false;if($activo){$duplicado=[AdmiraPhilipsVertical]::Duplicado()}
 $c=Config;$s=-1;if($c){$s=SicpEstado $c}
 return [pscustomobject]@{presente=[bool]$modelo;activo=$activo;duplicado=$duplicado;modelo=$modelo;ddc=$ddc;sicp=($s -ge 0);sicpEstado=$s}
}
function Res([bool]$ok,[bool]$verificado,[string]$detalle){return [pscustomobject]@{ok=$ok;verificado=$verificado;detalle=$detalle}}
function Aplicar([string]$a){
 $c=Config;$e=Estado
 if($a -eq 'estado'){return $e}
 if($a -eq 'encender'){
  if($e.activo -and $e.duplicado){[void][AdmiraPhilipsVertical]::Extender();Start-Sleep -Seconds 2;$e=Estado}
  if($e.activo -and ($e.ddc -eq 1 -or ($e.ddc -lt 1 -and $e.sicpEstado -ne 1 -and $e.sicpEstado -ne 3 -and $e.sicpEstado -ne 4))){
   return Res $true ($e.ddc -eq 1 -or $e.sicpEstado -eq 2) ("V$Pc (Philips "+$e.modelo+") ya esta activo como pantalla extendida en Windows.")
  }
  if($c){
   $r=Sicp $c 0x18 ([byte[]](2))
   if(-not $r -and $c.mac -match '^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$'){
    $hex=([string]$c.mac -replace '[:-]','');$mac=for($i=0;$i -lt 12;$i+=2){[Convert]::ToByte($hex.Substring($i,2),16)}
    $p=New-Object System.Collections.Generic.List[byte]
    1..6 | % {$p.Add(255)};1..16 | % {foreach($v in $mac){$p.Add([byte]$v)}}
    $u=New-Object Net.Sockets.UdpClient
    try{$u.EnableBroadcast=$true;$bytes=$p.ToArray();[void]$u.Send($bytes,$bytes.Length,'255.255.255.255',9)}finally{$u.Close()}
   }
  }elseif($e.activo -and $e.ddc -ge 2){[void][AdmiraPhilipsVertical]::CambiarDdc($true)}
  for($i=0;$i -lt 8;$i++){
   $e=Estado
   if($e.presente -and -not $e.activo){[void][AdmiraPhilipsVertical]::Extender();Start-Sleep -Seconds 2;$e=Estado}
   if($e.activo){
    if($e.ddc -ge 2){[void][AdmiraPhilipsVertical]::CambiarDdc($true);Start-Sleep 1;$e=Estado}
    if($c){
      if($e.sicpEstado -eq 2){return Res $true $true ("V$Pc encendido por SICP y activo como pantalla extendida.")}
    }elseif($e.ddc -eq 1){return Res $true $true ("V$Pc encendido por DDC/CI y activo como pantalla extendida.")}
   }
   if(-not $c -and -not $e.presente){break}
   Start-Sleep -Seconds 2
  }
  if(-not $e.presente){return Res $false $false ("Windows no detecta V$Pc (Philips en reposo o sin senal) y no hay control SICP disponible. Enciendelo con el mando IR.")}
  return Res $false $false ("No se ha podido confirmar el encendido de V$Pc. Enciendelo con el mando IR o revisa el ajuste de pantalla extendida.")
 }
 if($a -eq 'apagar'){
  if($c -and $e.sicp){
   [void](Sicp $c 0x18 ([byte[]](1)))
   Start-Sleep -Seconds 3
   $n=SicpEstado $c
   if($n -eq 1){return Res $true $true ("V$Pc apagado por SICP. El PC sigue encendido.")}
   return Res $false $false ("V$Pc no confirmo el apagado por SICP.")
  }
  if($e.activo -and $e.ddc -ge 1){
   if([AdmiraPhilipsVertical]::CambiarDdc($false)){
    Start-Sleep -Seconds 2;$n=Estado
    if($n.ddc -ge 2){return Res $true $true ("V$Pc apagado por DDC/CI. El PC sigue encendido.")}
    return Res $false $false ("Se envio el apagado por DDC/CI a V$Pc, pero no se pudo verificar.")
   }
  }
  return Res $false $false ("V$Pc no responde ni por SICP ni por DDC/CI; no se ha cambiado nada. Apagalo con el mando IR.")
 }
}
function Refrescar-PlayerVertical {
 # WinForms puede conservar la lista de monitores de antes de encender el Philips.
 # Reiniciar solo su vigilante conserva la eleccion entre admira.tv y el player clasico.
 $base='C:\AdmiraNeXT\vertical-b'
 $vbs=Join-Path $base 'vertical-b.vbs'
 $scriptV=Join-Path $base 'vertical-b.ps1'
 if(-not(Test-Path -LiteralPath $vbs) -or -not(Test-Path -LiteralPath $scriptV)){return}
 try{
  $j=Get-Content -LiteralPath (Join-Path $base 'estado.json') -Raw -ErrorAction Stop | ConvertFrom-Json
  if([string]$j.modo -ne 'canal'){return}
  $sesion=(Get-Process -Id $PID).SessionId
  $chrome=@(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object {
   $_.SessionId -eq $sesion -and $_.CommandLine -like ('*'+(Join-Path $base 'chrome-perfil')+'*')
  })
  if($chrome.Count){return}
  if(Get-Process -Name ('AdmiraVertical'+$Pc+'b') -ErrorAction SilentlyContinue){return}
  $watchers=@(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object {
   ($_.SessionId -eq $sesion) -and (($_.CommandLine -replace '"','') -like ('*-File '+$scriptV+'*'))
  })
  foreach($w in $watchers){Stop-Process -Id $w.ProcessId -Force -ErrorAction Stop;Wait-Process -Id $w.ProcessId -Timeout 5 -ErrorAction SilentlyContinue}
  Start-Process wscript.exe -ArgumentList ('//B //Nologo "'+$vbs+'"')
  Log 'vigilante del player vertical reiniciado tras detectar el Philips'
 }catch{Log ('no se pudo reiniciar el vigilante vertical: '+$_.Exception.GetType().Name)}
}

if(-not $Escuchar){
 $r=Aplicar $Accion
 $r | ConvertTo-Json -Compress
 exit 0
}

$mutex=New-Object Threading.Mutex($false,('Local\AdmiraNeXTVerticalPhilips'))
try{if(-not $mutex.WaitOne(0)){exit 0}}catch [Threading.AbandonedMutexException]{}
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$Base='https://www.admira.live'
$script:Cookie='';$script:CookieT=[datetime]::MinValue
function Http([string]$metodo,[string]$ruta,[string]$cuerpo=$null,[string]$tipo='application/json'){
 $r=[Net.HttpWebRequest]::Create($Base+$ruta);$r.Method=$metodo;$r.Timeout=10000;$r.ReadWriteTimeout=10000
 $r.AllowAutoRedirect=$false;$r.UserAgent='admiranext-vertical-philips/1'
 if($script:Cookie){$r.Headers['Cookie']=$script:Cookie}
 try{
  if($metodo -ne 'GET' -and $cuerpo -ne $null -and $cuerpo -ne ''){$b=[Text.Encoding]::UTF8.GetBytes($cuerpo);$r.ContentType=$tipo;$r.ContentLength=$b.Length;$s=$r.GetRequestStream();$s.Write($b,0,$b.Length);$s.Close()}
  try{$resp=$r.GetResponse()}catch [Net.WebException]{$resp=$_.Exception.Response;if(-not $resp){return @{st=0}}}
  $st=[int]$resp.StatusCode;$sc=$resp.Headers['Set-Cookie']
  $sr=New-Object IO.StreamReader($resp.GetResponseStream());$txt=$sr.ReadToEnd();$sr.Close();$resp.Close()
  return @{st=$st;txt=$txt;setCookie=$sc}
 }catch{return @{st=0}}
}
function Entrar{
 try{
  $kf='C:\ProgramData\AdmiraNeXT\dispositivo.key'
  $k=[IO.File]::ReadAllText($kf).Trim()
  if($k -notmatch '^[A-Za-z0-9_-]{32,200}$'){return $false}
  $script:Cookie=''
  $b='pc='+$Pc+'&k='+[Uri]::EscapeDataString($k)+'&a='+[Uri]::EscapeDataString('/windows95/')
  $k=$null
  $r=Http 'POST' '/puerta/dispositivo' $b 'application/x-www-form-urlencoded'
  if($r.setCookie -match '(__Host-admira_puerta=[^;,\s]+)'){$script:Cookie=$Matches[1];$script:CookieT=Get-Date;return $true}
 }catch{}
 return $false
}
function Pedir([string]$m,[string]$ruta,$o=$null){
 if(-not $script:Cookie -or ((Get-Date)-$script:CookieT).TotalHours -gt 6){if(-not(Entrar)){return $null}}
 $b=$null;if($o -ne $null){$b=ConvertTo-Json -InputObject $o -Compress}
 $r=Http $m $ruta $b
 if($r.st -eq 401 -or $r.st -eq 403){if(Entrar){$r=Http $m $ruta $b}}
 if($r.st -ne 200){return $null}
 try{return ($r.txt | ConvertFrom-Json)}catch{return $null}
}
$conectado=$false
$activoAntes=$false
$firma='';$hechas=New-Object System.Collections.Generic.List[string]
$resultados=@{};$latido=[datetime]::MinValue;$lectura=[datetime]::MinValue;$pendiente=$null
Log 'control de Philips vertical iniciado'
try{
 while($true){
  try{
   if($pendiente){
    $ack=Pedir 'POST' '/api/win95/verticales-philips' $pendiente
    if($ack -or ((Get-Date)-$pendienteT).TotalMinutes -gt 4){$pendiente=$null;$lectura=[datetime]::MinValue}
   }
   if(((Get-Date)-$lectura).TotalSeconds -ge 30){
    $e=Estado;$lectura=Get-Date
    if($e.activo -and -not $activoAntes){
     if($e.duplicado){[void][AdmiraPhilipsVertical]::Extender();Log 'escritorio extendido para el Philips'}
     else{Refrescar-PlayerVertical}
    }
    $activoAntes=[bool]$e.activo
    $f="$($e.presente)|$($e.activo)|$($e.modelo)|$($e.ddc)|$($e.sicp)"
    if($f -ne $firma -or ((Get-Date)-$latido).TotalMinutes -ge 20){
     $ok=Pedir 'POST' '/api/win95/verticales-philips' @{tipo='latido';presente=[bool]$e.activo;modelo=[string]$e.modelo;ddc=[int]$e.ddc;sicp=[bool]$e.sicp}
     if($ok){if(-not $conectado){Log 'latido recibido por admira.live';$conectado=$true};$firma=$f;$latido=Get-Date}
    }
   }
   if(-not $pendiente){
    $q=Pedir 'GET' '/api/win95/verticales-philips?cola=1'
    if($q -and [string]$q.pc -eq $Pc -and $q.orden){
     $o=$q.orden;$id=[string]$o.id
     if($hechas.Contains($id)){$resultado=$resultados[$id]}
     else{
      if([string]$o.monitor -ne ('V'+$Pc)){$resultado=Res $false $false 'La orden corresponde a otro monitor.'}
      elseif([string]$o.accion -eq 'encender_vertical'){$resultado=Aplicar 'encender'}
      elseif([string]$o.accion -eq 'apagar_vertical'){$resultado=Aplicar 'apagar'}
      else{$resultado=Res $false $false 'Orden no valida.'}
      $hechas.Add($id);$resultados[$id]=$resultado
      while($hechas.Count -gt 30){$old=$hechas[0];$hechas.RemoveAt(0);$resultados.Remove($old)}
      Log ($id+' '+$o.accion+' ok='+$resultado.ok)
     }
     $pendiente=@{tipo='resultado';id=$id;ok=[bool]$resultado.ok;verificado=[bool]$resultado.verificado;detalle=[string]$resultado.detalle}
     $pendienteT=Get-Date
     $ack=Pedir 'POST' '/api/win95/verticales-philips' $pendiente
     if($ack){$pendiente=$null}
     $lectura=[datetime]::MinValue
    }
   }
  }catch{Log ('error: '+$_.Exception.GetType().Name)}
  if($UnaVez){break}
  Start-Sleep -Seconds 5
 }
}finally{$mutex.ReleaseMutex()}
