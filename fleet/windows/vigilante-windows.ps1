# Vigilante de máquina de admira.live · Windows (puente de máquinas de Win95, Carlos 31-12-2026 11:51).
#   -Instalar -Maquina AdmiraNeXT03 -Codigo XXXXXXXX   da de alta y registra la tarea «AdmiraNeXT-VigilanteMaquina»
#   -Bucle                                            lo lanza la tarea programada en la sesión del escritorio
#   -Estado
# Consulta admira.live cada pocos segundos con su token propio, ejecuta los trabajos en cola y devuelve
# stdout, stderr y código. Nunca reinicia, nunca oculta el cursor y nunca borra datos.
param(
  [switch]$Instalar,
  [switch]$Bucle,
  [switch]$Estado,
  [string]$Maquina = '',
  [string]$Codigo = ''
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = 'https://www.admira.live/api/win95/maquinas'
$Version = '1.0'
$Dir = 'C:\ProgramData\AdmiraNeXT\vigilante'
$TokenF = Join-Path $Dir 'token'
$ConfF = Join-Path $Dir 'maquina.txt'
$Log = Join-Path $Dir 'vigilante.log'
$Tarea = 'AdmiraNeXT-VigilanteMaquina'
New-Item -ItemType Directory -Force -Path $Dir | Out-Null

function Log([string]$t) { try {
  if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 512KB) { Move-Item $Log ($Log + '.old') -Force }
  Add-Content -LiteralPath $Log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $t) -Encoding UTF8
} catch {} }

function Prohibido([string]$c, [string]$m) {
  $reglas = @(
    @('\brm\s+(?:-[a-z]*\s+)*-[a-z]*r', 'borrado recursivo (rm -r)'),
    @('\bremove-item\b[^|;&]*-recurse|\b(?:ri|del|erase|rd|rmdir)\b[^|;&]*\s-recurse\b', 'borrado recursivo (Remove-Item -Recurse)'),
    @('(?:^|[\s;&|(])(?:rd|rmdir)\s+/s\b|(?:^|[\s;&|(])del\s+/[a-z]*s\b', 'borrado recursivo'),
    @('\bformat(?:-volume)?\s+[a-z]:|(?:^|[\s;&|(])format\s+[a-z]:', 'formateo de disco'),
    @('\b(?:clear-disk|initialize-disk|remove-partition|diskpart|mkfs)\b|\bcipher\s+/w', 'borrado o formateo de disco'),
    @('\bgit\s+clean\b[^|;&]*-[a-z]*f', 'borrado de ficheros (git clean)'),
    @('cursor\s*:\s*none|showcursor\s*\(\s*(?:false|0)|\bunclutter\b|hidecursor|hide[-_ ]?cursor|ocultar[-_ ]?cursor|setsystemcursor', 'ocultar el cursor del ratón'),
    @('\.(?:env|pem|key|p12|pfx)\b|\bid_(?:rsa|ed25519|ecdsa|dsa)\b', 'lectura de ficheros de claves'),
    @('credential|secret|\btokens?\b|api[_-]?key|password|passwd|contrase', 'lectura de claves, tokens o secretos'),
    @('\bprintenv\b|\benv:|\bget-childitem\s+env:|(?:^|[\s;&|(])(?:env|set)\s*(?:$|[|;&)])|\$(?:env:)?[A-Za-z_]*(?:token|secret|key|pass)', 'volcado de variables de entorno'),
    @('\b(?:cmdkey|vaultcmd)\b|\bwrangler\s+secret\b|dispositivo\.key', 'lectura de credenciales'),
    @('vigilante[\\/]token', 'lectura del token del vigilante'),
    @('carlos-silva-info|carlossilva\.info|/consejeros?(?:\.html|/|\b)', 'zona superprotegida')
  )
  foreach ($r in $reglas) { if ($c -match $r[0]) { return $r[1] } }
  if ($c -match '\b(?:shutdown|reboot|restart-computer|stop-computer|halt|poweroff)\b') {
    if ($m -eq 'MacStudio' -or $m -eq 'MacMini' -or $c -match 'mac\s*-?\s*(?:studio|mini)') { return 'apagado o reinicio de un pilar (Mac Studio / Mac Mini)' }
  }
  return $null
}

function Pedir([string]$metodo, [string]$ruta, $obj = $null) {
  $h = @{ Authorization = ('Bearer ' + ((Get-Content -LiteralPath $TokenF -Raw).Trim())) }
  try {
    if ($null -ne $obj) {
      $b = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $obj -Compress -Depth 5))
      return Invoke-RestMethod -Method $metodo -Uri ($Base + $ruta) -Headers $h -Body $b -ContentType 'application/json; charset=utf-8' -TimeoutSec 40
    }
    return Invoke-RestMethod -Method $metodo -Uri ($Base + $ruta) -Headers $h -TimeoutSec 40
  } catch { Log ('peticion ' + $metodo + ' ' + $ruta + ' fallo: ' + $_.Exception.Message); return $null }
}

function Ejecutar([string]$cmd, [int]$timeout) {
  $id = [guid]::NewGuid().ToString('N')
  $fo = Join-Path $Dir ('t-' + $id + '.ps1'); $so = Join-Path $Dir ('t-' + $id + '.out'); $se = Join-Path $Dir ('t-' + $id + '.err')
  $pre = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; $OutputEncoding = [Text.Encoding]::UTF8; $ErrorActionPreference = ''Continue''' + [char]13 + [char]10
"
  [IO.File]::WriteAllText($fo, $pre + $cmd, (New-Object Text.UTF8Encoding $true))
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $fo + '"')) -NoNewWindow -PassThru -RedirectStandardOutput $so -RedirectStandardError $se
  $null = $p.Handle
  if (-not $p.WaitForExit($timeout * 1000)) {
    try { & taskkill.exe /T /F /PID $p.Id 2>&1 | Out-Null } catch {}
    $cod = 124
    Add-Content -LiteralPath $se -Value ('Tiempo agotado (' + $timeout + ' s).')
  } else { $cod = $p.ExitCode }
  Start-Sleep -Milliseconds 200
  $o = ''; $e = ''
  try { $o = [IO.File]::ReadAllText($so, [Text.Encoding]::UTF8) } catch {}
  try { $e = [IO.File]::ReadAllText($se, [Text.Encoding]::UTF8) } catch {}
  if ($o.Length -gt 24000) { $o = $o.Substring($o.Length - 24000) }
  if ($e.Length -gt 6000) { $e = $e.Substring($e.Length - 6000) }
  foreach ($f in @($fo, $so, $se)) { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue }
  return @{ codigo = [int]$cod; stdout = $o; stderr = $e }
}

if ($Instalar) {
  if (-not $Maquina -or -not $Codigo) { 'Uso: -Instalar -Maquina AdmiraNeXT03 -Codigo XXXXXXXX'; exit 2 }
  $self = $MyInvocation.MyCommand.Path
  $dst = Join-Path $Dir 'vigilante-windows.ps1'
  if ($self -ne $dst) { Copy-Item -LiteralPath $self -Destination $dst -Force }
  $cuerpo = ConvertTo-Json -Compress -InputObject @{ accion = 'canjear'; codigo = $Codigo; maquina = $Maquina; os = 'windows'; hostname = $env:COMPUTERNAME }
  try {
    $r = Invoke-RestMethod -Method Post -Uri $Base -Body ([Text.Encoding]::UTF8.GetBytes($cuerpo)) -ContentType 'application/json; charset=utf-8' -TimeoutSec 30
  } catch { 'No se pudo dar de alta el vigilante: ' + $_.Exception.Message; exit 1 }
  if (-not $r.ok -or -not $r.token) { 'Alta rechazada: ' + $r.error; exit 1 }
  [IO.File]::WriteAllText($TokenF, [string]$r.token)
  [IO.File]::WriteAllText($ConfF, [string]$r.maquina)
  try {
    $acl = Get-Acl -LiteralPath $TokenF
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($id in @('NT AUTHORITY\SYSTEM', 'BUILTIN\Administrators', [Security.Principal.WindowsIdentity]::GetCurrent().Name)) {
      $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($id, 'FullControl', 'Allow')))
    }
    Set-Acl -LiteralPath $TokenF -AclObject $acl
  } catch { Log 'no se pudo restringir el ACL del token' }
  $vbs = Join-Path $Dir 'vigilante.vbs'
  Set-Content -LiteralPath $vbs -Encoding ASCII -Value ('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""' + $dst + '"" -Bucle", 0, False')
  $consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WSv -Namespace SvInst -PassThru)::WTSGetActiveConsoleSessionId()
  $ex = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Where-Object { $_.SessionId -eq $consola } | Select-Object -First 1
  $u = ''; try { $u = (Invoke-CimMethod -InputObject $ex -MethodName GetOwner).User } catch {}
  if (-not $u) { $u = $env:USERNAME }
  $usuario = "$env:COMPUTERNAME\\$u"
  Stop-ScheduledTask -TaskName $Tarea -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'vigilante-windows\.ps1.*-Bucle' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  $a = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B //Nologo "' + $vbs + '"')
  $t = New-ScheduledTaskTrigger -AtLogOn -User $usuario
  $pp = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
  $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
  Register-ScheduledTask -TaskName $Tarea -Action $a -Trigger $t -Principal $pp -Settings $s -Force | Out-Null
  Start-ScheduledTask -TaskName $Tarea
  Start-Sleep -Seconds 6
  $vivo = [bool](Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'vigilante-windows\.ps1.*-Bucle' })
  'Vigilante instalado en ' + $r.maquina + ' para ' + $usuario + ' · tarea ' + $Tarea + ' en marcha: ' + $vivo + ' · token guardado solo en este equipo'
  Log ('instalado en ' + $r.maquina)
  exit 0
}

if ($Estado) {
  'máquina: ' + $(if (Test-Path $ConfF) { Get-Content $ConfF } else { 'sin alta' })
  Get-ScheduledTask -TaskName $Tarea -ErrorAction SilentlyContinue | Select-Object TaskName, State | Format-Table -AutoSize | Out-String
  Get-Content $Log -Tail 5 -ErrorAction SilentlyContinue
  exit 0
}

if ($Bucle) {
  if (-not (Test-Path $TokenF) -or -not (Test-Path $ConfF)) { Log 'sin alta'; exit 1 }
  $maq = (Get-Content -LiteralPath $ConfF -Raw).Trim()
  $mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXT-VigilanteMaquina')
  if (-not $mutex.WaitOne(0)) { exit 0 }
  Log ('vigilante iniciado en ' + $maq)
  $hechas = New-Object System.Collections.Generic.List[string]
  $ultimoLatido = [datetime]::MinValue
  try {
    while ($true) {
      try {
        if (((Get-Date) - $ultimoLatido).TotalSeconds -ge 20) {
          if (Pedir 'POST' '' @{ tipo = 'latido'; os = 'windows'; hostname = $env:COMPUTERNAME; version = $Version; usuario = $env:USERNAME }) { $ultimoLatido = Get-Date }
        }
        $q = Pedir 'GET' '?cola=1'
        if ($q -and $q.trabajo -and $q.trabajo.id) {
          $tr = $q.trabajo; $id = [string]$tr.id
          if (-not $hechas.Contains($id)) {
            $hechas.Add($id); while ($hechas.Count -gt 100) { $hechas.RemoveAt(0) }
            $cmd = [string]$tr.comando
            $motivo = Prohibido $cmd $maq
            if ($motivo) {
              [void](Pedir 'POST' '' @{ tipo = 'resultado'; id = $id; denegado = $true; motivo = $motivo; codigo = 126; stdout = ''; stderr = ('Denegado por el vigilante: ' + $motivo) })
              Log ('trabajo ' + $id + ' denegado: ' + $motivo)
            } else {
              $to = 60; try { $to = [int]$tr.timeout } catch {}
              $res = Ejecutar $cmd $to
              [void](Pedir 'POST' '' @{ tipo = 'resultado'; id = $id; codigo = $res.codigo; stdout = $res.stdout; stderr = $res.stderr })
              Log ('trabajo ' + $id + ' terminado código ' + $res.codigo)
            }
            $ultimoLatido = [datetime]::MinValue
          }
        }
      } catch { Log ('error: ' + $_.Exception.GetType().Name + ' ' + $_.Exception.Message) }
      Start-Sleep -Seconds 3
    }
  } finally { $mutex.ReleaseMutex() }
}
