# ICQGram Live - instalador de un solo paso para Windows (sin administrador).
# Uso (Win+R, cmd o PowerShell):
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://www.admira.live/windows95/icqgram-live/instalar.ps1 | iex"
# Descarga el conector, lo deja en %LOCALAPPDATA%\AdmiraNeXT\ICQGram-Live, prepara Python 3.12 y su entorno,
# crea acceso directo y autoarranque del usuario y arranca el conector minimizado.
# Se puede repetir para reinstalar o actualizar: no borra el entorno ni los datos que ya hubiera en la carpeta.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}

$ZipUrl  = 'https://www.admira.live/windows95/icqgram-live.zip'
$Base    = Join-Path $env:LOCALAPPDATA 'AdmiraNeXT'
$Destino = Join-Path $Base 'ICQGram-Live'
$Puerto  = 17895

function Paso($t)  { Write-Host ""; Write-Host ("== " + $t) -ForegroundColor Cyan }
function Bien($t)  { Write-Host ("   OK  " + $t) -ForegroundColor Green }
function Nota($t)  { Write-Host ("   " + $t) -ForegroundColor Yellow }
function Fallo($t) { Write-Host ""; Write-Host ("ERROR: " + $t) -ForegroundColor Red }

function Probar-Python($exe, $extra) {
  if (-not $exe) { return $null }
  try {
    if (-not (Test-Path -LiteralPath $exe)) { if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { return $null } }
    $argv = @()
    if ($extra) { $argv += $extra }
    $argv += @('-c', 'import sys; print(sys.executable); print(sys.version_info[0]*100+sys.version_info[1])')
    $salida = & $exe @argv 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $salida -or $salida.Count -lt 2) { return $null }
    $ruta = [string]$salida[0]
    $ver = [int]$salida[1]
    # El alias de la Microsoft Store no es Python real.
    if ($ruta -like '*\WindowsApps\*') { return $null }
    return @{ Ruta = $ruta; Version = $ver }
  } catch { return $null }
}

function Buscar-Python {
  $candidatos = @(
    @((Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'), $null),
    @($(if ($env:ProgramFiles) { Join-Path $env:ProgramFiles 'Python312\python.exe' } else { $null }), $null),
    @('py', '-3.12'),
    @('py', '-3'),
    @('python', $null),
    @('python3', $null)
  )
  $mejor = $null
  foreach ($c in $candidatos) {
    $p = Probar-Python $c[0] $c[1]
    if ($p -and $p.Version -ge 312) { return $p }
    if ($p -and -not $mejor) { $mejor = $p }
  }
  # Otras versiones 3.12+ instaladas por usuario o para todos.
  foreach ($raiz in @((Join-Path $env:LOCALAPPDATA 'Programs\Python'), $env:ProgramFiles) | Where-Object { $_ }) {
    if ($raiz -and (Test-Path -LiteralPath $raiz)) {
      foreach ($d in Get-ChildItem -LiteralPath $raiz -Directory -Filter 'Python3*' -ErrorAction SilentlyContinue) {
        $p = Probar-Python (Join-Path $d.FullName 'python.exe') $null
        if ($p -and $p.Version -ge 312) { return $p }
      }
    }
  }
  return $mejor
}

function Conector-Escucha {
  try {
    $c = New-Object Net.Sockets.TcpClient
    $a = $c.BeginConnect('127.0.0.1', $Puerto, $null, $null)
    $ok = $a.AsyncWaitHandle.WaitOne(800)
    if ($ok) { $c.EndConnect($a) }
    $c.Close()
    return [bool]$ok
  } catch { return $false }
}

function Conector-EnMarcha {
  if (Conector-Escucha) { return $true }
  try {
    $procs = Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe' OR Name='cmd.exe'" -ErrorAction Stop
    foreach ($p in $procs) {
      if ($p.CommandLine -and $p.CommandLine -like '*ICQGram-Live*' -and ($p.CommandLine -like '*live.py*' -or $p.CommandLine -like '*Iniciar.cmd*')) { return $true }
    }
  } catch {}
  return $false
}

function Crear-Acceso($rutaLnk, $destinoCmd) {
  $ws = New-Object -ComObject WScript.Shell
  $lnk = $ws.CreateShortcut($rutaLnk)
  $lnk.TargetPath = Join-Path $env:SystemRoot 'System32\cmd.exe'
  $lnk.Arguments = '/c ""' + $destinoCmd + '""'
  $lnk.WorkingDirectory = Split-Path -Parent $destinoCmd
  $lnk.WindowStyle = 7
  $lnk.Description = 'ICQGram Live - conector local de Telegram para Win95'
  $icono = Join-Path $env:SystemRoot 'System32\shell32.dll'
  if (Test-Path -LiteralPath $icono) { $lnk.IconLocation = $icono + ',13' }
  $lnk.Save()
}

Write-Host "ICQGram Live - instalacion en un paso" -ForegroundColor White
Write-Host ("Carpeta: " + $Destino)

# 1. Descarga y extraccion ---------------------------------------------------
Paso "Descargando el conector de Live"
New-Item -ItemType Directory -Force -Path $Base | Out-Null
$tmp = Join-Path $env:TEMP ('icqgram-live-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$zip = Join-Path $tmp 'icqgram-live.zip'
try {
  Invoke-WebRequest -Uri $ZipUrl -OutFile $zip -UseBasicParsing
} catch {
  # Sin conexion: vale el zip de Descargas si ya se habia bajado.
  $local = @((Join-Path $env:USERPROFILE 'Downloads\icqgram-live.zip'))
  try { $d = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path; if ($d) { $local += (Join-Path $d 'icqgram-live.zip') } } catch {}
  $hallado = $local | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $hallado) { Fallo ("No se pudo descargar " + $ZipUrl + " y no hay copia en Descargas. Revisa la conexion y vuelve a lanzar la linea."); Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue; return }
  Nota ("Sin descarga; uso la copia " + $hallado)
  Copy-Item -LiteralPath $hallado -Destination $zip -Force
}
$extraido = Join-Path $tmp 'x'
try {
  Expand-Archive -LiteralPath $zip -DestinationPath $extraido -Force
} catch {
  Fallo "El zip descargado no se pudo abrir. Vuelve a lanzar la linea."; Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue; return
}
$origen = Get-ChildItem -LiteralPath $extraido -Recurse -Filter 'live.py' | Select-Object -First 1
if (-not $origen -or -not (Test-Path -LiteralPath (Join-Path $origen.DirectoryName 'requirements.txt'))) {
  Fallo "El zip no contiene el conector (live.py / requirements.txt)."; Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue; return
}
New-Item -ItemType Directory -Force -Path $Destino | Out-Null
# Copia encima solo los ficheros del programa: se conservan venv, registros y cualquier dato ya guardado.
Get-ChildItem -LiteralPath $origen.DirectoryName -File | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $Destino $_.Name) -Force }
Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
Bien ("Conector en " + $Destino)

# 2. Python 3.12 ------------------------------------------------------------
Paso "Comprobando Python 3.12"
$py = Buscar-Python
if (-not $py -or $py.Version -lt 312) {
  if ($py) { Nota ("Hay Python " + [math]::Floor($py.Version/100) + "." + ($py.Version%100) + ", pero hace falta 3.12 o superior.") }
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Nota "Instalando Python 3.12 para tu usuario con winget (puede tardar unos minutos)..."
    try { & winget install -e --id Python.Python.3.12 --scope user --accept-package-agreements --accept-source-agreements --disable-interactivity | Out-Host } catch { Nota ("winget: " + $_.Exception.Message) }
    $py = Buscar-Python
  } else {
    Nota "winget no esta disponible en este equipo."
  }
}
if (-not $py -or $py.Version -lt 312) {
  Fallo "No encuentro Python 3.12 y no he podido instalarlo solo."
  Write-Host "   Instalalo tu desde https://www.python.org/downloads/ (marca 'Add python.exe to PATH')"
  Write-Host "   o con:  winget install -e --id Python.Python.3.12 --scope user"
  Write-Host "   y vuelve a lanzar esta misma linea. Lo ya descargado se conserva."
  return
}
Bien ("Python " + [math]::Floor($py.Version/100) + "." + ($py.Version%100) + " en " + $py.Ruta)

# 3. Entorno virtual y dependencias -----------------------------------------
Paso "Preparando el entorno de Python"
$venv = Join-Path $Destino 'venv'
$vpy = Join-Path $venv 'Scripts\python.exe'
$venvOk = $false
if (Test-Path -LiteralPath $vpy) {
  $chk = Probar-Python $vpy $null
  if ($chk -and $chk.Version -ge 312) { $venvOk = $true } else { Remove-Item -LiteralPath $venv -Recurse -Force -ErrorAction SilentlyContinue }
}
if (-not $venvOk) {
  & $py.Ruta -m venv $venv
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $vpy)) { Fallo "No se pudo crear el entorno de Python en $venv."; return }
}
& $vpy -m pip install --disable-pip-version-check -q -r (Join-Path $Destino 'requirements.txt')
if ($LASTEXITCODE -ne 0) { Fallo "No se pudieron instalar las dependencias (revisa la conexion) y vuelve a lanzar la linea."; return }
Bien "Dependencias instaladas"

# 4. Accesos directos -------------------------------------------------------
Paso "Creando acceso directo y autoarranque"
$iniciar = Join-Path $Destino 'Iniciar.cmd'
try {
  $escritorio = [Environment]::GetFolderPath('Desktop')
  if ($escritorio) { Crear-Acceso (Join-Path $escritorio 'ICQGram Live.lnk') $iniciar; Bien ("Escritorio: " + (Join-Path $escritorio 'ICQGram Live.lnk')) }
} catch { Nota ("No se pudo crear el acceso directo del Escritorio: " + $_.Exception.Message) }
try {
  $inicio = [Environment]::GetFolderPath('Startup')
  if ($inicio) { New-Item -ItemType Directory -Force -Path $inicio | Out-Null; Crear-Acceso (Join-Path $inicio 'ICQGram Live.lnk') $iniciar; Bien "Se abrira solo al iniciar sesion (carpeta Inicio del usuario)" }
} catch { Nota ("No se pudo crear el autoarranque: " + $_.Exception.Message) }

# 5. Arranque ---------------------------------------------------------------
Paso "Arrancando el conector"
if (Conector-EnMarcha) {
  Bien "El conector ya estaba abierto; no abro otro."
} else {
  Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\cmd.exe') -ArgumentList @('/c', ('""' + $iniciar + '""')) -WorkingDirectory $Destino -WindowStyle Minimized
  Start-Sleep -Seconds 4
  Bien "Conector lanzado en una ventana minimizada (icono en la barra de tareas)"
}

Write-Host ""
Write-Host "Listo." -ForegroundColor Green
if (Conector-Escucha) {
  Write-Host "El conector responde en http://127.0.0.1:$Puerto/ . Vuelve a Win95 > ICQGram > Live y pulsa Reintentar."
} else {
  Write-Host "La primera vez, el conector pide en su ventana los datos de tu aplicacion de Telegram (API ID y API hash),"
  Write-Host "tu telefono y el codigo que te llega a Telegram. Abre la ventana minimizada 'ICQGram Live' de la barra de tareas,"
  Write-Host "escribelos solo ahi y, cuando muestre el codigo local, vuelve a Win95 > ICQGram > Live y pulsa Reintentar."
}
