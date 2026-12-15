<#
  Omarchy en vivo · VM de Hyper-V en el AdmiraNeXT03 (Carlos, 15-dic-2026).
  Crea la máquina virtual donde corre el Omarchy real que se ve en Win95 (admira.live → Ejecutar → «omarchy real»).
  La instalación de Omarchy dentro de la VM es a mano (pide usuario y frase de cifrado). Guía: docs/OMARCHY-STREAMING.md.

  SIN PROBAR EN EL 03: escrito desde la nube; revísalo antes de lanzarlo. No activa Hyper-V ni reinicia nada por su cuenta.

  Uso (PowerShell como administrador):
    .\omarchy-vm.ps1 -Estado                                   # qué hay: Hyper-V, VM, memoria libre (no toca nada)
    .\omarchy-vm.ps1 -Crear -Iso C:\ruta\omarchy-X.Y.Z.iso     # crea la VM y la deja lista para instalar
    .\omarchy-vm.ps1 -Crear -Iso … -Sha256 <hash de omarchy.org>   # comprobando antes la ISO
    .\omarchy-vm.ps1 -Arrancar                                 # arranca la VM y abre su consola
#>
[CmdletBinding()]
param(
  [switch]$Estado, [switch]$Crear, [switch]$Arrancar,
  [string]$Iso, [string]$Sha256,
  [string]$Nombre = 'Omarchy-Vivo',
  [int]$MemoriaGB = 8, [int]$Cpus = 6, [int]$DiscoGB = 80,
  [string]$Carpeta = 'C:\ProgramData\AdmiraNeXT\omarchy-vivo',
  [string]$Conmutador = 'Default Switch'
)
$ErrorActionPreference = 'Stop'

function Es-Admin { ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) }
function HyperV-Listo {
  if (-not (Get-Command Get-VM -ErrorAction SilentlyContinue)) { return $false }
  try { Get-VMHost | Out-Null; return $true } catch { return $false }
}

if (-not (Es-Admin)) { Write-Error 'Hay que lanzarlo en PowerShell como administrador.'; exit 1 }

if (-not (HyperV-Listo)) {
  Write-Host 'Hyper-V no está disponible en este equipo.' -ForegroundColor Yellow
  Write-Host '  · Hace falta Windows Pro, Education o Enterprise (Home no lo trae).'
  Write-Host '  · Para activarlo (PIDE REINICIAR: hazlo cuando el 03 no esté emitiendo):'
  Write-Host '      Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All'
  exit 2
}

$vm = Get-VM -Name $Nombre -ErrorAction SilentlyContinue

if ($Estado -or (-not $Crear -and -not $Arrancar)) {
  $libre = [math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB, 1)
  Write-Host "Hyper-V: listo · memoria libre: $libre GB · conmutador «$Conmutador»: $([bool](Get-VMSwitch -Name $Conmutador -ErrorAction SilentlyContinue))"
  if ($vm) { Write-Host "VM «$Nombre»: $($vm.State) · $([math]::Round($vm.MemoryStartup/1GB)) GB · $($vm.ProcessorCount) CPU" } else { Write-Host "VM «$Nombre»: no existe" }
  exit 0
}

if ($Crear) {
  if ($vm) { Write-Error "La VM «$Nombre» ya existe. No se toca."; exit 3 }
  if (-not $Iso -or -not (Test-Path -LiteralPath $Iso)) { Write-Error 'Falta -Iso con la ruta de la ISO de Omarchy (descárgala de https://omarchy.org).'; exit 4 }
  if ($Sha256) {
    $h = (Get-FileHash -LiteralPath $Iso -Algorithm SHA256).Hash
    if ($h -ne $Sha256.Trim().ToUpper()) { Write-Error "La ISO no coincide con el SHA-256 dado ($h)."; exit 5 }
    Write-Host 'ISO comprobada (SHA-256 correcto).'
  } else { Write-Host 'Aviso: sin -Sha256 no se comprueba la ISO.' -ForegroundColor Yellow }
  if (-not (Get-VMSwitch -Name $Conmutador -ErrorAction SilentlyContinue)) { Write-Error "No existe el conmutador «$Conmutador»."; exit 6 }
  $libre = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB
  if ($libre -lt ($MemoriaGB + 4)) { Write-Error "Memoria libre insuficiente ($([math]::Round($libre,1)) GB) para una VM de $MemoriaGB GB sin ahogar al 03."; exit 7 }

  New-Item -ItemType Directory -Force -Path $Carpeta | Out-Null
  $vhd = Join-Path $Carpeta "$Nombre.vhdx"
  New-VM -Name $Nombre -Generation 2 -MemoryStartupBytes ($MemoriaGB * 1GB) -NewVHDPath $vhd -NewVHDSizeBytes ($DiscoGB * 1GB) -SwitchName $Conmutador -Path $Carpeta | Out-Null
  Set-VM -Name $Nombre -ProcessorCount $Cpus -StaticMemory -CheckpointType Disabled -AutomaticStartAction Nothing -AutomaticStopAction ShutDown
  Set-VMFirmware -VMName $Nombre -EnableSecureBoot Off          # Omarchy no arranca con Secure Boot
  Add-VMDvdDrive -VMName $Nombre -Path $Iso
  # Disco primero: vacío cae a la ISO, y una vez instalado arranca solo del disco.
  $disco = Get-VMHardDiskDrive -VMName $Nombre; $dvd = Get-VMDvdDrive -VMName $Nombre
  Set-VMFirmware -VMName $Nombre -BootOrder $disco, $dvd
  Set-VMVideo -VMName $Nombre -HorizontalResolution 1920 -VerticalResolution 1080 -ResolutionType Single
  Write-Host "VM «$Nombre» creada ($MemoriaGB GB, $Cpus CPU, $DiscoGB GB). Siguiente: .\omarchy-vm.ps1 -Arrancar e instalar Omarchy." -ForegroundColor Green
  exit 0
}

if ($Arrancar) {
  if (-not $vm) { Write-Error "No existe la VM «$Nombre». Créala con -Crear."; exit 8 }
  if ($vm.State -ne 'Running') { Start-VM -Name $Nombre }
  Start-Process vmconnect.exe -ArgumentList 'localhost', $Nombre
  Write-Host 'Consola abierta. En cada arranque hay que teclear ahí la frase de cifrado del disco.'
  exit 0
}
