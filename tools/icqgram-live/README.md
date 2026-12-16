# ICQGram Live

En Windows con Python 3.12, ejecuta Iniciar.cmd. La primera vez instala las dependencias en un entorno de tu perfil. En otros sistemas instala requirements.txt en un entorno virtual y ejecuta python live.py.

1. Obtén el API ID y el API hash de tu aplicación en https://my.telegram.org, en API development tools. Escríbelos únicamente en la consola local. También se admiten las variables TELEGRAM_API_ID y TELEGRAM_API_HASH.
2. Inicia sesión en Telegram desde la consola. No compartas códigos, contraseñas ni claves. Conserva la ventana mientras uses Live.
3. En admira.live/windows95 abre ICQGram, despliega Live y pulsa Conectar. Permite el acceso local del navegador si lo solicita. Escribe el código local de ocho cifras que muestra la consola. Si no se abre el visor, vuelve a conexión y comprueba el conector y los permisos.
4. Al plegar Live, cerrar o minimizar ICQGram o cambiar de pestaña se elimina la vista privada. Para terminar la sesión del conector usa Ctrl+C. Si se interrumpe de forma inesperada, revisa Dispositivos en Telegram y cierra la sesión ICQGram Live.

El visor muestra hasta 100 conversaciones y los últimos 40 mensajes de cada una. Se actualiza cada 30 segundos. Permite enviar texto y citar un mensaje con Responder. Comprueba el destinatario, el identificador de chat y el texto antes de confirmar. Si el envío queda sin confirmar, actualiza el hilo antes de repetir. No descarga adjuntos ni marca chats como leídos. Al cerrar el visor se descartan los borradores. El código local es válido durante la ejecución del conector. La sesión de Telegram vive en memoria. El servicio solo escucha en 127.0.0.1:17895 y la vista se sirve desde ese origen, aislada del historial de consejeros. El enlace Telegram Web abre el cliente oficial en otra pestaña.
