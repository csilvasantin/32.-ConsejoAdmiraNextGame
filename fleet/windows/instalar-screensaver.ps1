param([switch]$Desinstalar)
$d = 'C:\ProgramData\AdmiraNeXT'; $tn = 'AdmiraNeXT-Screensaver'
$ps1 = Join-Path $d 'screensaver-escucha.ps1'; $vbs = Join-Path $d 'screensaver-escucha.vbs'
Stop-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'screensaver-escucha\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
if ($Desinstalar) { Unregister-ScheduledTask -TaskName $tn -Confirm:$false -ErrorAction SilentlyContinue; 'desinstalado'; exit 0 }
Set-Content -LiteralPath $vbs -Encoding ASCII -Value ('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""' + $ps1 + '""", 0, False')
$consola = (Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint WTSGetActiveConsoleSessionId();' -Name WSs -Namespace SsInst -PassThru)::WTSGetActiveConsoleSessionId()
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
Start-Sleep -Seconds 5
"instalado para $usuario · proceso: " + [bool](Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'screensaver-escucha\.ps1' })
