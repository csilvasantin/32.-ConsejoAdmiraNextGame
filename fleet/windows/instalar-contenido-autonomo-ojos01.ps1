# Instala (o -Desinstalar) los ojos remotos de la demo «Contenido autónomo» (t1334u) SOLO en AdmiraNeXT01:
# tarea «AdmiraNeXT-ContenidoAutonomoOjos» al iniciar sesion del usuario de la pantalla, sin ventana (wscript -> powershell oculto).
# La camara solo se abre mientras alguien tiene la demo abierta en Win95. Deja el script en C:\ProgramData\AdmiraNeXT.
param([switch]$Desinstalar, [string]$Origen = $PSScriptRoot)
if ($env:COMPUTERNAME -notmatch 'ADMIRANEXT0?1$') { 'solo para AdmiraNeXT01'; exit 0 }
$d = 'C:\ProgramData\AdmiraNeXT'; $tn = 'AdmiraNeXT-ContenidoAutonomoOjos'
$ps1 = Join-Path $d 'contenido-autonomo-ojos01.ps1'; $vbs = Join-Path $d 'contenido-autonomo-ojos01.vbs'
function Parar { Stop-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'contenido-autonomo-ojos01\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='ffmpeg.exe'" | Where-Object { $_.CommandLine -match 'admira-ojos01' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
Parar
if ($Desinstalar) { Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue; Remove-Item $ps1, $vbs -Force -ErrorAction SilentlyContinue; 'desinstalado'; exit 0 }
Copy-Item (Join-Path $Origen 'contenido-autonomo-ojos01.ps1') $ps1 -Force
Set-Content -LiteralPath $vbs -Encoding ASCII -Value ('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""' + $ps1 + '""", 0, False')
$consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WCa -Namespace OjosInst -PassThru)::WTSGetActiveConsoleSessionId()
$ex = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Where-Object { $_.SessionId -eq $consola } | Select-Object -First 1
$u = ''; try { $u = (Invoke-CimMethod -InputObject $ex -MethodName GetOwner).User } catch {}
if (-not $u) { $u = $env:USERNAME }
$usuario = "$env:COMPUTERNAME\$u"
$a = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B //Nologo "' + $vbs + '"')
$t = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$p = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $tn -Action $a -Trigger $t -Principal $p -Settings $s -Force | Out-Null
Start-ScheduledTask -TaskName $tn
Start-Sleep -Seconds 4
"instalado para $u · proceso: " + [bool](Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'contenido-autonomo-ojos01\.ps1' })
