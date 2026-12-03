# Tras el arranque en modo trabajo, vigila unos 3 minutos y minimiza el player si aparece.
# No cierra admira.exe, no toca el atajo ADmira.lnk, no mueve otras ventanas ni roba el foco.
# Si modo.json pasa a kiosko, termina sin tocar el player.
param(
  [int]$Segundos = 180,
  [int]$Cada = 3,
  [switch]$DryRun
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$log = 'C:\Users\Public\admiranext-modo.log'
function W($s) { try { Add-Content $log ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' vigila ' + $s) -Encoding UTF8 } catch {} }

Add-Type -Namespace AdmiraVigila -Name W -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr wp, IntPtr lp);
public static bool MinNoActivate(IntPtr h) {
  SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
  return PostMessage(h, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
}
'@

function Get-Modo {
  $modo = 'trabajo'
  $cfg = 'C:\ProgramData\AdmiraNeXT\modo.json'
  try {
    if (Test-Path $cfg) {
      $j = Get-Content $cfg -Raw | ConvertFrom-Json
      if ($j.ultimo -in 'kiosko', 'trabajo') { $modo = [string]$j.ultimo }
    }
  } catch {}
  return $modo
}

function Get-PlayerHandles {
  @(Get-Process -Name admira -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowTitle -eq 'player' -and $_.MainWindowHandle -ne [IntPtr]::Zero } |
    ForEach-Object { $_.MainWindowHandle })
}

W ("inicio segundos=$Segundos cada=$Cada dry=$([bool]$DryRun)")
$fin = (Get-Date).AddSeconds($Segundos)
$n = 0
while ((Get-Date) -lt $fin) {
  if ((Get-Modo) -ne 'trabajo') { W 'sale: modo ya no es trabajo'; break }
  foreach ($h in Get-PlayerHandles) {
    if ([AdmiraVigila.W]::IsIconic($h)) { continue }
    if ($DryRun) { W ('dry-run veria minimizar h=' + $h.ToInt64()); $n++ }
    else {
      [void][AdmiraVigila.W]::MinNoActivate($h)
      Start-Sleep -Milliseconds 300
      if ([AdmiraVigila.W]::IsIconic($h)) { W 'minimizado player'; $n++ } else { W 'no se minimizo el player' }
    }
  }
  Start-Sleep -Seconds $Cada
}
W ("fin minimizados=$n")
