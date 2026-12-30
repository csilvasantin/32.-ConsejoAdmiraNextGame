# AdmiraNeXT04: lanza el player admira.tv en Chrome --kiosk, sin barra de titulo.
# Mismo perfil y misma URL de siempre. Lo usan los dos vigilantes y sala_player.py.
$ErrorActionPreference = 'Continue'
$mx = New-Object Threading.Mutex($false, 'Global\AdmiraNeXT04CanalKiosk')
$got = $false
try { $got = $mx.WaitOne(5000) } catch [Threading.AbandonedMutexException] { $got = $true }
try {
  $existing = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object {
    $_.CommandLine -and $_.CommandLine -notmatch '--type=' -and
    (($_.CommandLine.Replace('"','') + ' ') -like '*--user-data-dir=C:\AdmiraNeXT\signage04-chrome *')
  })
  if ($existing.Count -gt 0) { Write-Output 'chrome signage04 ya estaba en marcha'; exit 0 }
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();' -Name Dpi -Namespace Admira04 -EA 0
  [void][Admira04.Dpi]::SetProcessDPIAware()
  $wide = @([Windows.Forms.Screen]::AllScreens | Where-Object { $_.Bounds.Width -ge $_.Bounds.Height } | Sort-Object { $_.Bounds.X })
  if ($wide.Count -gt 0) { $b = $wide[0].Bounds } else { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds }
  $url = 'https://admira.tv/canal.html?embed=mupi&screen=admiranext04-a&circuit=planeta7-portaventura&muted=1'
  $chromeArgs = @(
    '--user-data-dir=C:\AdmiraNeXT\signage04-chrome',
    ('--user-agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 AdmiraWindowsPlayer/1.0"'),
    '--kiosk', "--app=$url",
    "--window-position=$($b.X),$($b.Y)", "--window-size=$($b.Width),$($b.Height)",
    '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--disable-session-crashed-bubble'
  )
  Start-Process -FilePath 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList $chromeArgs -ErrorAction Stop
  # Dar tiempo a que el proceso aparezca antes de que otro vigilante compruebe.
  for ($i=0; $i -lt 10; $i++) {
    Start-Sleep -Milliseconds 300
    $c = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -EA 0 | Where-Object { $_.CommandLine -like '*signage04-chrome*' }
    if ($c) { break }
  }
  Write-Output 'chrome signage04 iniciado en modo kiosk'
} finally {
  if ($got) { $mx.ReleaseMutex() }
  $mx.Dispose()
}
