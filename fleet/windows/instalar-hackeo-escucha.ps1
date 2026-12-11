# Instala (o -Desinstalar) la escucha del hackeo (t1320u) en AdmiraNeXT01-05: tarea «AdmiraNeXT-HackeoEscucha»
# al iniciar sesion del usuario de la pantalla, interactiva, sin ventana (wscript -> powershell oculto). Deja el script en C:\ProgramData\AdmiraNeXT.
param([switch]$Desinstalar, [string]$Origen = $PSScriptRoot)
$d = 'C:\ProgramData\AdmiraNeXT'; $tn = 'AdmiraNeXT-HackeoEscucha'
$ps1 = Join-Path $d 'hackeo-escucha.ps1'; $vbs = Join-Path $d 'hackeo-escucha.vbs'
function Parar { Stop-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'hackeo-escucha\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
Parar
if ($Desinstalar) { Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue; Remove-Item $ps1, $vbs -Force -ErrorAction SilentlyContinue; 'desinstalado'; exit 0 }
Copy-Item (Join-Path $Origen 'hackeo-escucha.ps1') $ps1 -Force
# Si el admiranext-modo.ps1 instalado aun no admite -Hackeo y no se puede sobrescribir sin elevar, deja una copia al lado.
if (-not (Select-String -LiteralPath (Join-Path $d 'admiranext-modo.ps1') -SimpleMatch '[switch]$Hackeo' -Quiet -ErrorAction SilentlyContinue)) {
  New-Item -ItemType Directory -Force (Join-Path $d 'hackeo') | Out-Null
  Copy-Item (Join-Path $Origen 'admiranext-modo.ps1') (Join-Path $d 'hackeo\admiranext-modo.ps1') -Force
  'admiranext-modo.ps1 instalado no admite -Hackeo: copia en C:\ProgramData\AdmiraNeXT\hackeo'
}
Set-Content -LiteralPath $vbs -Encoding ASCII -Value ('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""' + $ps1 + '""", 0, False')
$consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WCh -Namespace HackInst -PassThru)::WTSGetActiveConsoleSessionId()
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
"instalado para $u · proceso: " + [bool](Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'hackeo-escucha\.ps1' })
