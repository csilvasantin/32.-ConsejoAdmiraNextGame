# AdmiraNeXT01 · Ojos remotos de la demo «Contenido autónomo» de Win95 (Carlos 16-dic-2026, t1334u).
#
# Pregunta cada 5 s a www.admira.live (/api/win95/contenido-autonomo) si alguien tiene la demo abierta. Solo entonces
# abre la cámara Creative Live! Cam Sync con ffmpeg OCULTO (sin ventana, sin foco), que deja una foto cada ~1 s en un
# fichero local, y la sube en cuanto aparece. Al cerrarse la demo (o pasar 2 min sin renovar) cierra ffmpeg y suelta la cámara.
# Entra con la llave de DISPOSITIVO de este PC (C:\ProgramData\AdmiraNeXT\dispositivo.key): se lee en local, solo viaja en
# el cuerpo de un POST a /puerta/dispositivo y la cookie vive solo en memoria. No se registra nada secreto.
# Nunca toca admira.exe, player.html, :8765, :4749, estado.json ni ADmira.lnk; no abre ventanas sobre los players.
# Log: C:\Users\Public\admiranext-contenido-autonomo.log
param([switch]$UnaVez)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Dir = 'C:\ProgramData\AdmiraNeXT'
$Log = 'C:\Users\Public\admiranext-contenido-autonomo.log'
$Base = 'https://www.admira.live'
$Api = $Base + '/api/win95/contenido-autonomo'
$Ff = 'C:\Program Files\Lian-Li\L-Connect 3\x64\ffmpeg.exe'
$Cam = 'video=Creative Live! Cam Sync 1080p V2'
$Tmp = Join-Path $env:TEMP 'admira-ojos01'
$Foto = Join-Path $Tmp 'foto.jpg'
$mutex = New-Object Threading.Mutex($false, 'Global\AdmiraNeXTContenidoAutonomoOjos')
if (-not $mutex.WaitOne(0)) { exit 0 }
if ($env:COMPUTERNAME -notmatch 'ADMIRANEXT0?1$') { exit 0 }
New-Item -ItemType Directory -Force $Tmp | Out-Null
function L([string]$m) {
  try { if ((Test-Path $Log) -and (Get-Item $Log).Length -gt 512KB) { Move-Item $Log "$Log.old" -Force }
    Add-Content -LiteralPath $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) -Encoding UTF8 } catch {}
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$script:Cookie = ''
function Http([string]$metodo, [string]$url, $cuerpo = $null, [string]$tipo = 'application/json', [switch]$SinRedir) {
  $r = [Net.HttpWebRequest]::Create($url)
  $r.Method = $metodo; $r.Timeout = 10000; $r.ReadWriteTimeout = 10000; $r.UserAgent = 'admiranext-contenido-autonomo/1'
  $r.AllowAutoRedirect = -not $SinRedir
  if ($script:Cookie) { $r.Headers['Cookie'] = $script:Cookie }
  if ($cuerpo -ne $null) {
    $b = if ($cuerpo -is [byte[]]) { $cuerpo } else { [Text.Encoding]::UTF8.GetBytes([string]$cuerpo) }
    $r.ContentType = $tipo; $r.ContentLength = $b.Length
    $s = $r.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close()
  }
  try { $resp = $r.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response; if (-not $resp) { return @{ st = 0; txt = '' } } }
  $st = [int]$resp.StatusCode; $sc = $resp.Headers['Set-Cookie']
  $txt = ''; try { $sr = New-Object IO.StreamReader($resp.GetResponseStream()); $txt = $sr.ReadToEnd(); $sr.Close() } catch {}
  $resp.Close()
  return @{ st = $st; txt = $txt; setCookie = $sc }
}
function Entrar {
  $kf = Join-Path $Dir 'dispositivo.key'
  if (-not (Test-Path -LiteralPath $kf)) { L 'falta la llave de dispositivo'; return $false }
  $k = ([IO.File]::ReadAllText($kf)).Trim()
  if ($k -notmatch '^[A-Za-z0-9_-]{32,200}$') { L 'llave de dispositivo con formato no valido'; return $false }
  $script:Cookie = ''
  $cuerpo = 'pc=01&k=' + [Uri]::EscapeDataString($k) + '&a=' + [Uri]::EscapeDataString('/windows95/')
  $k = $null
  $r = Http 'POST' ($Base + '/puerta/dispositivo') $cuerpo 'application/x-www-form-urlencoded' -SinRedir
  $cuerpo = $null
  if ($r.setCookie -match '(__Host-admira_puerta=[^;,\s]+)') { $script:Cookie = $Matches[1]; L 'entrada con llave de dispositivo: ok'; return $true }
  L ('entrada con llave de dispositivo: fallo (HTTP ' + $r.st + ')'); return $false
}
function Activo {
  if (-not $script:Cookie) { if (-not (Entrar)) { return $false } }
  $r = Http 'GET' $Api
  if ($r.st -eq 401 -or $r.st -eq 403) { if (Entrar) { $r = Http 'GET' $Api } }
  return ($r.st -eq 200 -and $r.txt -match '"activo"\s*:\s*true')
}
$script:Proc = $null
function CamaraOn {
  if ($script:Proc -and -not $script:Proc.HasExited) { return }
  Remove-Item $Foto -ErrorAction SilentlyContinue
  # Una foto cada 1 s (Carlos 16-dic-2026 11:45), 960 px, sin metadatos; sobrescribe siempre el mismo fichero.
  $a = '-hide_banner -loglevel error -f dshow -i "' + $Cam + '" -vf "fps=1,scale=960:-2" -q:v 6 -map_metadata -1 -flags +bitexact -update 1 -y "' + $Foto + '"'
  $script:Proc = Start-Process -FilePath $Ff -ArgumentList $a -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $Tmp 'ffmpeg.log')
  L 'camara encendida (demo abierta)'
}
function CamaraOff {
  if ($script:Proc -and -not $script:Proc.HasExited) { try { $script:Proc.Kill() } catch {}; L 'camara apagada (demo cerrada)' }
  $script:Proc = $null
}
L "ojos de la demo iniciados pid=$PID"
$ultimaSubida = [datetime]::MinValue; $ultimaConsulta = [datetime]::MinValue; $activo = $false
while ($true) {
  try {
    if (((Get-Date) - $ultimaConsulta).TotalSeconds -ge 5) { $activo = Activo; $ultimaConsulta = Get-Date }
    if ($activo) {
      CamaraOn
      if (Test-Path $Foto) {
        $t = (Get-Item $Foto).LastWriteTime
        if ($t -gt $ultimaSubida -and ((Get-Date) - $t).TotalMilliseconds -gt 300) {
          $bytes = $null; try { $bytes = [IO.File]::ReadAllBytes($Foto) } catch {}
          if ($bytes -and $bytes.Length -gt 1000) {
            $r = Http 'PUT' $Api $bytes 'image/jpeg'
            if ($r.st -eq 401 -or $r.st -eq 403) { [void](Entrar) }
            elseif ($r.st -ne 200) { L ('subida: HTTP ' + $r.st) }
            if ($r.txt -match '"activo"\s*:\s*false') { $activo = $false }
          }
          $ultimaSubida = $t
        }
      }
    } else { CamaraOff }
  } catch { L ("error: " + $_.Exception.Message) }
  if ($UnaVez) { break }
  Start-Sleep -Milliseconds 250   # revisa el fichero 4 veces por segundo para subir cada foto nueva en cuanto aparece
}
