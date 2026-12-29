# ICQGram · grupo Legacy (Telegram personal)

Grupo opcional de ICQGram (Win95) para leer y responder los chats personales de Telegram.

## Arquitectura
- Cliente MTProto en el navegador (mtcute 0.32.9) sobre WebSocket directo a `*.web.telegram.org`. GramJS está archivado; la Bot API no ve chats personales.
- Fuente del adaptador: `src/icqgram-legacy/adaptador.mjs`. Regenerar el paquete: `bash src/icqgram-legacy/construir.sh`.
- Interfaz: `win95-icqgram-legacy-ui.mjs` y `win95-icqgram-legacy-lib.mjs`. Grupo y ventana propios, aislados del historial de consejeros.

## Seguridad
- `/icqgram-legacy/*` está en la Zona Superprotegida. `POST /icqgram-legacy/config` solo acepta la cookie firmada de tipo `persona`.
- El servidor no recibe teléfono, código, contraseña, mensajes ni sesión de Telegram.
- La sesión se guarda cifrada (AES-256-GCM) en el navegador. La clave es distinta para cada usuario, se deriva en el servidor y solo se entrega con su sesión de Win95. Cada navegador se conecta por separado.
- `api_hash` llega al navegador de las personas autorizadas: es inevitable en cualquier cliente web de Telegram.

## Configuración
1. Crear una aplicación en https://my.telegram.org/apps.
2. Guardar como secretos de producción del proyecto Pages `admira-live`:
   `npx wrangler pages secret put TELEGRAM_API_ID --project-name admira-live`
   `npx wrangler pages secret put TELEGRAM_API_HASH --project-name admira-live`
3. Volver a desplegar.
Opcional: `ICQGRAM_LEGACY_KEY` (32+ caracteres) como base de las claves por usuario; si falta se usa `PUERTA_FIRMA` con separación de dominio. Cambiarla obliga a reconectar Telegram.
