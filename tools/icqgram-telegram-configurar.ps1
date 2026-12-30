# ICQGram · configura el bot de Telegram para la Sala común (30-dic-2026, 13:26 CET).
# Ejecutar en AdmiraNeXT03. No muestra ni conserva el token.
$ErrorActionPreference = "Stop"
# Los comandos nativos de Windows PowerShell 5.1 no deben fallar solo por escribir su progreso en stderr.
$Repo = "C:/Users/metav/AdmiraNeXT/32.-ConsejoAdmiraNextGame"
$Webhook = "https://www.admira.live/api/telegram/icqgram"
$Temp = Join-Path $env:TEMP ("icqgram-telegram-" + [guid]::NewGuid().ToString("N") + ".json")
$Work = Join-Path $env:TEMP ("icqgram-telegram-deploy-" + [guid]::NewGuid().ToString("N"))
$Token = $null
$WorkCreado = $false

function Carpeta-Limpiar {
  if (Test-Path -LiteralPath $Temp) { Remove-Item -LiteralPath $Temp -Force }
}
function Telegram-Api([string]$Metodo, [hashtable]$Datos) {
  try {
    $body = [Text.Encoding]::UTF8.GetBytes(($Datos | ConvertTo-Json -Depth 5 -Compress))
    $r = Invoke-RestMethod -Method Post -Uri ("https://api.telegram.org/bot" + $Token + "/" + $Metodo) -ContentType "application/json; charset=utf-8" -Body $body -TimeoutSec 20
    if (-not $r.ok) { throw "fallo" }
    return $r.result
  } catch {
    throw ("Telegram no aceptó la operación " + $Metodo + ". Revisa el token y la conexión.")
  }
}

try {
  Push-Location $Repo
  & npx.cmd wrangler whoami *> $null
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Wrangler necesita iniciar sesión. Se abrirá el acceso de Cloudflare."
    & npx.cmd wrangler login
    if ($LASTEXITCODE -ne 0) { throw "No se pudo iniciar sesión en Wrangler." }
  }

  $c1 = Get-Credential -Message "Bot nuevo de ICQGram. Usuario: BotFather. Contraseña: pega el token del bot nuevo."
  if (-not $c1) { throw "Cancelado." }
  $Token = $c1.GetNetworkCredential().Password.Trim()
  $c1 = $null
  if ($Token -notmatch '^[0-9]+:[A-Za-z0-9_-]{20,}$') { throw "El token no tiene el formato de un token de BotFather." }

  $c2 = Get-Credential -Message "Usuario autorizado. Usuario: Telegram. Contraseña: escribe tu identificador numérico de Telegram."
  if (-not $c2) { throw "Cancelado." }
  $UserId = $c2.GetNetworkCredential().Password.Trim()
  $c2 = $null
  if ($UserId -notmatch '^[1-9][0-9]{0,19}$') { throw "El identificador de Telegram debe ser numérico." }

  $bot = Telegram-Api "getMe" @{}
  if ($bot.username -eq "AdmiraNext2ControlBot") { throw "Ese es el bot que ya usa AdmiraNext. Crea un bot nuevo en BotFather para no interrumpirlo." }
  $info = Telegram-Api "getWebhookInfo" @{}
  if ($info.url -and $info.url -ne $Webhook) { throw "Ese bot ya tiene otro webhook. Crea un bot nuevo en BotFather." }

  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $Secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })

  $datos = @{
    ICQGRAM_TELEGRAM_BOT_TOKEN = $Token
    ICQGRAM_TELEGRAM_USER_ID = $UserId
    ICQGRAM_TELEGRAM_WEBHOOK_SECRET = $Secret
  }
  try {
    [IO.File]::WriteAllText($Temp, ($datos | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding($false)))
    $ErrorActionPreference = "Continue"
    & npx.cmd wrangler pages secret bulk $Temp --project-name admira-live
    $ErrorActionPreference = "Stop"
    if ($LASTEXITCODE -ne 0) { throw "No se pudieron guardar los secretos. Si Wrangler pide acceso, ejecuta npx.cmd wrangler login y repite." }
  } finally {
    Carpeta-Limpiar
    $datos = $null
  }
  Write-Host "Secretos guardados en Cloudflare. Archivo temporal borrado."

  Write-Host "Desplegando admira.live desde AdmiraNeXT03 para activar los secretos. Tarda unos minutos."
  $ErrorActionPreference = "Continue"
  & git -C $Repo fetch origin main
  $ErrorActionPreference = "Stop"
  if ($LASTEXITCODE -ne 0) { throw "No se pudo actualizar el repositorio." }
  $ErrorActionPreference = "Continue"
  & git -C $Repo worktree add --detach $Work origin/main
  $ErrorActionPreference = "Stop"
  if ($LASTEXITCODE -ne 0) { throw "No se pudo preparar el despliegue." }
  $WorkCreado = $true
  $Bash = "C:/Program Files/Git/bin/bash.exe"
  $env:ADMIRA_RELEASE_AGENT = "TrinityAdmiraNeXT03"
  $env:ADMIRA_RELEASE_MACHINE = "AdmiraNeXT03"
  Push-Location $Work
  try {
    & $Bash -lc "bash ./deploy.sh"
    $DeployCode = $LASTEXITCODE
  } finally { Pop-Location }

  $Head = (& git -C $Work rev-parse HEAD).Trim()
  $Vivo = Invoke-RestMethod -Uri ("https://www.admira.live/version.json?_=" + [DateTimeOffset]::Now.ToUnixTimeSeconds()) -TimeoutSec 20
  if ($Vivo.gitFull -ne $Head -and $Vivo.git -ne $Head) {
    throw ("No se ha verificado el nuevo despliegue (código " + $DeployCode + "). Los secretos están guardados; vuelve a ejecutar este script.")
  }
  Write-Host ("Publicado: " + $Vivo.version)

  $null = Telegram-Api "setWebhook" @{
    url = $Webhook
    secret_token = $Secret
    allowed_updates = @("message")
    max_connections = 1
    drop_pending_updates = $false
  }
  $null = Telegram-Api "setMyCommands" @{
    commands = @(
      @{command="actuales";description="Hablar con los consejeros Actuales"},
      @{command="leyendas";description="Hablar con los consejeros Leyendas"},
      @{command="todos";description="Hablar con Actuales y Leyendas"},
      @{command="a";description="Hablar con un consejero: /a Mira hola"},
      @{command="consejeros";description="Ver los nombres de los consejeros"},
      @{command="respuestas";description="Recoger respuestas pendientes"},
      @{command="ayuda";description="Ver instrucciones"}
    )
  }
  $final = Telegram-Api "getWebhookInfo" @{}
  if ($final.url -ne $Webhook) { throw "No se pudo verificar el webhook." }
  Write-Host ("Listo. Bot conectado: @" + $bot.username) -ForegroundColor Green
} finally {
  Carpeta-Limpiar
  $Token = $null
  $Secret = $null
  try { Pop-Location -ErrorAction SilentlyContinue } catch {}
  if ($WorkCreado) { & git -C $Repo worktree remove --force $Work 2>$null }
}
