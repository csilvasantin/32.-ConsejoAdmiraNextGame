# ICQGram: escribir a los consejeros desde Telegram

Inicio de la misión: 30-dic-2026, 13:26 CET.

Puente en el servidor entre un bot nuevo de Telegram y la Sala común de ICQGram. No depende de un navegador abierto.

1. Crear un bot **nuevo** con @BotFather → /newbot. No reutilizar @AdmiraNext2ControlBot: sustituiría su webhook.
2. En @BotFather → /setprivacy → elegir el bot → Disable.
3. Obtener el identificador numérico de Carlos escribiendo a @userinfobot en Telegram.
4. En AdmiraNeXT03, ejecutar desde PowerShell:

```powershell
& { $f="$env:TEMP/icqgram-telegram-configurar.ps1"; git -C "C:/Users/metav/AdmiraNeXT/32.-ConsejoAdmiraNextGame" fetch origin main; $s=(git -C "C:/Users/metav/AdmiraNeXT/32.-ConsejoAdmiraNextGame" show origin/main:tools/icqgram-telegram-configurar.ps1) -join "`n"; try { [IO.File]::WriteAllText($f,$s,(New-Object Text.UTF8Encoding($true))); powershell -NoProfile -ExecutionPolicy Bypass -File $f } finally { Remove-Item $f -Force -ErrorAction SilentlyContinue } }
```

El script pide el token y el identificador en ventanas de credenciales, guarda los secretos con `wrangler pages secret bulk`, borra el archivo temporal, despliega admira.live desde AdmiraNeXT03 y registra el webhook.

5. Crear dos grupos, «Consejo · Actuales» y «Consejo · Leyendas», añadir el bot y enviar /start en cada grupo. Solo deben estar Carlos y el bot.

Uso:
- Grupo «Consejo · Actuales»: Actuales. Grupo «Consejo · Leyendas»: Leyendas.
- Chat privado con el bot: /actuales, /leyendas o /todos.
- Un consejero: /a Mira mensaje o Mira: mensaje. /consejeros muestra los nombres.
- @Mira mensaje al principio sigue funcionando, pero Telegram puede avisar a otro bot público llamado @Mira.
- Cada consejero responde desde su propio bot si está incluido en el secreto ICQGRAM_TELEGRAM_CONSEJEROS_TOKENS (mapa JSON de persona a token). Estos bots solo envían y no tienen webhook; únicamente el bot principal lee mensajes.
- Si un consejero no tiene bot propio, el bot principal envía su retrato con el texto «Nombre:».
- Si un consejero no responde en un minuto, el motor del Consejo de admira.live genera una respuesta automática, identificada como tal.
- En Win95, los mensajes de Carlos vía Telegram muestran su retrato, servido solo a sesiones autorizadas.

Seguridad:
- /api/telegram/icqgram exige la cabecera X-Telegram-Bot-Api-Secret-Token y el identificador de ICQGRAM_TELEGRAM_USER_ID.
- Sin configuración no acepta mensajes. Los grupos solo admiten a Carlos, el bot principal y los bots registrados de los consejeros de ese grupo; si entra cualquier otro participante, las respuestas van al chat privado de Carlos.
- Los encargos se crean por la misma función que la Sala común y se registran como vía Telegram.
- workers/icqgram-telegram-cron recoge cada minuto las respuestas pendientes. Las respuestas directas también se envían al momento.
- Límite de 300 caracteres por mensaje y un mensaje cada 20 segundos por sala, como en Win95. Los mensajes siguientes desde Telegram quedan en cola.
