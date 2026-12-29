# ICQGram Live

Instalación en un paso (Windows, recomendado): en Win95, ICQGram, Live, pulsa «Instalar Live (1 paso)». Se copia esta línea; pégala con Win+R y pulsa Intro:

    powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://www.admira.live/windows95/icqgram-live/instalar.ps1 | iex"

El instalador no pide administrador: descarga el conector y lo deja en %LOCALAPPDATA%\AdmiraNeXT\ICQGram-Live, comprueba Python 3.12 (si falta intenta instalarlo con winget para tu usuario), crea su entorno e instala las dependencias, añade un acceso directo «ICQGram Live» en el Escritorio y el autoarranque al iniciar sesión (carpeta Inicio del usuario), y arranca el conector en una ventana minimizada. Se puede repetir para reinstalar o actualizar sin perder lo que ya hubiera en esa carpeta. Al terminar, vuelve a Win95, ICQGram, Live, y pulsa Reintentar. La primera vez el conector pide en su ventana los datos de tu aplicación de Telegram; ábrela desde la barra de tareas.

A mano: en Windows con Python 3.12, descomprime el zip entero (botón derecho, Extraer todo) y ejecuta Iniciar.cmd desde la carpeta extraída. Si lo abres desde dentro del zip, Iniciar.cmd busca icqgram-live.zip en Descargas, lo extrae en %LOCALAPPDATA%\AdmiraNeXT\ICQGram-Live y sigue desde ahí. La primera vez instala las dependencias en un entorno de tu perfil. En otros sistemas instala requirements.txt en un entorno virtual y ejecuta python live.py.

1. Obtén el API ID y el API hash de tu aplicación en https://my.telegram.org, en API development tools. Escríbelos únicamente en la consola local. También se admiten las variables TELEGRAM_API_ID y TELEGRAM_API_HASH.
2. Inicia sesión en Telegram desde la consola. No compartas códigos, contraseñas ni claves. Conserva la ventana mientras uses Live.
3. En admira.live/windows95 abre ICQGram, despliega Live y pulsa Conectar. Permite el acceso local del navegador si lo solicita. Escribe el código local de ocho cifras que muestra la consola. Si no se abre el visor, vuelve a conexión y comprueba el conector y los permisos.
4. Al plegar Live, cerrar o minimizar ICQGram o cambiar de pestaña se elimina la vista privada. Para terminar la sesión del conector usa Ctrl+C. Si se interrumpe de forma inesperada, revisa Dispositivos en Telegram y cierra la sesión ICQGram Live.

El visor muestra hasta 100 conversaciones y los últimos 40 mensajes de cada una. Se actualiza cada 30 segundos. Permite enviar texto y citar un mensaje con Responder. Comprueba el destinatario, el identificador de chat y el texto antes de confirmar. Si el envío queda sin confirmar, actualiza el hilo antes de repetir. No descarga adjuntos ni marca chats como leídos. Al cerrar el visor se descartan los borradores. El código local es válido durante la ejecución del conector. La sesión de Telegram vive en memoria. El servicio solo escucha en 127.0.0.1:17895 y la vista se sirve desde ese origen, aislada del historial de consejeros. El enlace Telegram Web abre el cliente oficial en otra pestaña.
