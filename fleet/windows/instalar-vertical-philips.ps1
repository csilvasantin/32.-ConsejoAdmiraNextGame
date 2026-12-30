# Instala el control exclusivo del Philips vertical en AdmiraNeXT01, 03 y 05 para el usuario actual.
# No requiere administrador, no cambia la energia del monitor y no oculta el cursor.
$ErrorActionPreference='Stop'
if($env:COMPUTERNAME -notmatch '^ADMIRANEXT0?[135]$'){throw 'Solo para AdmiraNeXT01, 03 y 05.'}
$d=Join-Path $env:LOCALAPPDATA 'AdmiraNeXT'
New-Item -ItemType Directory -Force -Path $d | Out-Null
$ps1=Join-Path $d 'vertical-philips.ps1'
$vbs=Join-Path $d 'vertical-philips.vbs'
$origen=Join-Path $PSScriptRoot 'vertical-philips.ps1'
$tokens=$null;$errores=$null
[void][Management.Automation.Language.Parser]::ParseFile($origen,[ref]$tokens,[ref]$errores)
if($errores.Count){throw ('El script contiene errores: '+$errores[0].Message)}
$tn='AdmiraNeXT-VerticalPhilips'
if(Get-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue){Stop-ScheduledTask -TaskName $tn -ErrorAction SilentlyContinue}
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object {
 $_.ProcessId -ne $PID -and $_.CommandLine -like ('*'+$ps1+'*') -and $_.CommandLine -match '-Escuchar'
} | ForEach-Object {Stop-Process -Id $_.ProcessId -Force}
if([IO.Path]::GetFullPath($origen) -ne [IO.Path]::GetFullPath($ps1)){Copy-Item -LiteralPath $origen -Destination $ps1 -Force}
$content='CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""'+$ps1+'"" -Escuchar", 0, False'
Set-Content -LiteralPath $vbs -Encoding ASCII -Value $content
$u=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$a=New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B //Nologo "'+$vbs+'"')
try{
 $t=New-ScheduledTaskTrigger -AtLogOn -User $u
 $p=New-ScheduledTaskPrincipal -UserId $u -LogonType Interactive -RunLevel Limited
 $s=New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
 Register-ScheduledTask -TaskName $tn -Action $a -Trigger $t -Principal $p -Settings $s -Force -ErrorAction Stop | Out-Null
 Start-ScheduledTask -TaskName $tn
 "instalado como tarea $tn"
}catch{
 $startup=[Environment]::GetFolderPath('Startup')
 Copy-Item -LiteralPath $vbs -Destination (Join-Path $startup 'AdmiraNeXTVerticalPhilips.vbs') -Force
 Start-Process wscript.exe -ArgumentList ('//B //Nologo "'+$vbs+'"')
 "instalado en el inicio del usuario"
}
