/* ICQGram: traducción de la interfaz, los estados y los avisos dinámicos.
   El contenido de los mensajes de las personas se conserva tal como se escribió. */
(function (w) {
  'use strict';
  if (w.IcqgramIdioma) return;
  var D = Object.create(null);
  "Leyendas ↔ Actuales|Legends ↔ Current\nLeyendas y Actuales|Legends and Current\nLeyendas|Legends\nActuales|Current\nLeyenda|Legend\nActual|Current\nTodos|All\nTú|You\nTú:|You:\nSala común|Common room\nGrupo DeepAgents|DeepAgents group\nSala común Leyendas ↔ Actuales|Common room Legends ↔ Current\nDeepAgents - Grupo de ICQGram|DeepAgents - ICQGram group\nLeyendas ↔ Actuales - ICQGram|Legends ↔ Current - ICQGram\nGrupo de DeepAgents · Neo, Trinity, Morfeo y Oráculo|DeepAgents group · Neo, Trinity, Morfeo and Oráculo\nSala común de los consejeros leyendas y actuales, conectada a la bandeja entre consejeros|Common room for legendary and current counsellors, connected to the counsellors' inbox\nLeyendas ↔ Actuales · mensajes entre consejeros de los dos bandos y temas de Carlos|Legends ↔ Current · messages between counsellors of both groups and topics from Carlos\nA quién llega el tema que lanzas a la sala|Who receives the topic you start in the room\nAbrir una conversación privada con un consejero en concreto|Open a private conversation with a specific counsellor\nUno en concreto…|One specific counsellor…\nhilo 1:1 de admira.live + sala|1:1 thread from admira.live + common room\nmensajes dirigidos de la sala|direct messages from the common room\nLas imágenes solo se pueden enviar a un consejero con hilo real|Images can only be sent to a counsellor with a live thread\nLa imagen es demasiado grande|The image is too large\nPreparando la imagen…|Preparing the image…\nImagen lista · escribe un mensaje (opcional) y pulsa Enviar|Image ready · write a message (optional) and press Send\nNo se pudo leer la imagen|Could not read the image\nimagen|image\nimagen pegada|pasted image\nAbrir la imagen|Open the image\nAbrir en grande|Open full size\nComprobando la sesión de admira.live…|Checking the admira.live session…\nPara hablar con el Consejo hay que iniciar sesión con Google en admira.live.|Sign in with Google on admira.live to talk to the Council.\nConectando con admira.live…|Connecting to admira.live…\nSin conexión con admira.live|No connection to admira.live\nConectando con la sala común…|Connecting to the common room…\nNo se pudo leer la sala común|Could not read the common room\nescribe y pulsa Enviar|write and press Send\nAbrir su chat real en admira.live|Open their live chat on admira.live\nImportador Stock|Stock importer\nAsistentes Win95|Win95 Assistants\nAsistentes de Win95: envíales vídeos para recortar, adaptar o sacar nuevas versiones|Win95 assistants: send them videos to trim, adapt or create new versions\nAsistente Win95 · recorta y adapta vídeo|Win95 assistant · trims and adapts video\nAsistente Win95 · versiones y formatos|Win95 assistant · versions and aspect ratios\nAsistente Win95 · pruebas de vídeo|Win95 assistant · video testing\nAsistente Win95 · adapta vídeo a pantallas|Win95 assistant · adapts video for screens\nAsistente Win95 · sonido y ritmo de vídeo|Win95 assistant · video audio and pacing\nVer en Stock|View in Stock\nEscribe o pega aquí una URL pública (vídeo, audio o imagen) y la descargo a Stock de admira.studio. Quedará a tu nombre y podrá verse en admira.tv.|Write or paste a public URL here (video, audio or image) and I will download it to Stock on admira.studio. It will be under your name and can be viewed on admira.tv.\nPedido anterior|Previous request\nImportador Stock · pega una URL y pulsa Enviar|Stock importer · paste a URL and press Send\nNecesito una URL (http o https) para pedirla a Stock.|I need a URL (http or https) to request it from Stock.\n📥 Pidiendo la descarga a Stock de admira.studio…|📥 Requesting the download from Stock on admira.studio…\n⚠️ Tu sesión de admira.live ha caducado: vuelve a abrir el contacto para entrar.|⚠️ Your admira.live session has expired: open the contact again to sign in.\n⚠️ No se pudo pedir a Stock|⚠️ Could not send the request to Stock\n⚠️ Sin conexión: el pedido a Stock no salió|⚠️ No connection: the request to Stock was not sent\n· Sigue en Stock › Enlaces.|· Continue in Stock › Links.\nSigue en Stock › Enlaces.|Continue in Stock › Links.\n🖼 Imagen adjunta|🖼 Attached image\nSubiendo la imagen…|Uploading the image…\nEnviando…|Sending…\nEntregado|Delivered\nRecibido|Received\nRespondido|Replied\nEnviado|Sent\nImagen quitada|Image removed\nEspera unos segundos|Please wait a few seconds\nLanzando el tema a la sala…|Sending the topic to the common room…\nRespuesta automática|Automatic reply\nFin de la conversación|End of conversation\nElige una respuesta|Choose a reply\nEscribiendo…|Typing…\nAbriendo…|Opening…\nTodavía no hay mensajes en la sala común.|There are no messages in the common room yet.\nPide a Stock de admira.studio el contenido de una URL|Ask Stock on admira.studio for the content of a URL\nPega una URL y se descarga a Stock de admira.studio · se ve en admira.tv|Paste a URL to download it to Stock on admira.studio · view it on admira.tv\n(sin dato)|(no data)\n(sin dato fresco)|(no recent data)\nsin dato|no data\nGrok Bot semanal|Weekly Grok Bot\nsin línea directa todavía|no direct line yet\nen línea|online\nEn línea|Online\nfuera de línea|offline\nFuera de línea|Offline\nestado desconocido|unknown status\nahora|now\nabierto en app de escritorio|open in the desktop app\nno abierto en app de escritorio|not open in the desktop app\nsin dato de app de escritorio|no desktop app data\nApp de escritorio:|Desktop app:\nSin dato de app de escritorio abierta.|No data on an open desktop app.\nNo abierto en app de escritorio ahora.|Not open in the desktop app right now.\nEn curso:|In progress:\nacusado|acknowledged\nsin acuse|not acknowledged\nSin encargo abierto ahora.|No open assignments right now.\nHechas:|Done:\nSin misiones hechas recientes.|No recent completed missions.\nSin misión en curso en admira.live.|No mission in progress on admira.live.\nSin publicar:|Unpublished:\nÚltima captura:|Latest capture:\nCaptura|Capture\nno ha llegado el censo de apps de escritorio|the desktop app list has not arrived\nsin datos|no data\nsin agente registrado|no registered agent\nsin ruta de control|no control route\nninguna fuente tiene este equipo|no source has this computer\nclic: control remoto (como admira.live/control)|click: remote control (as on admira.live/control)\nFuera de línea (sin dato)|Offline (no data)\nNo ha llegado el estado de los equipos de AdmiraNeXT|The status of AdmiraNeXT computers has not arrived\nSin datos de los equipos ahora|No computer data right now\nfuentes: latidos de presencia|sources: presence heartbeats\nfuentes: latidos de presencia + registro de la flota|sources: presence heartbeats + fleet registry\nlatidos de presencia|presence heartbeats\nregistro de la flota|fleet registry\nRedimensionar|Resize\nAdjuntar fichero (o arrástralo, o pega una imagen)|Attach a file (or drag it, or paste an image)\nStickers de Admirito y Bugito|Admirito and Bugito stickers\nRecientes|Recent\nCaritas|Smileys\nGestos|Gestures\nObjetos|Objects\nAquí aparecerán los emojis que uses|Emojis you use will appear here\nBuscar GIF…|Search GIF…\nBuscar GIF|Search GIF\nSubir mi GIF…|Upload my GIF…\nGIF propios de Admira. Sin proveedor externo de búsqueda.|Admira's own GIFs. No external search provider.\nNingún GIF coincide|No matching GIFs\nNo hay fichero|No file\nEse tipo de fichero no se puede adjuntar|This type of file cannot be attached\nEl fichero supera el límite de 20 MB|The file exceeds the 20 MB limit\nEl fichero está vacío|The file is empty\nNo se pudo cargar el GIF|Could not load the GIF\nNo se pudo cargar el sticker|Could not load the sticker\nQuitar adjunto|Remove attachment\nAdjunto listo · escribe un mensaje (opcional) y pulsa Enviar|Attachment ready · write a message (optional) and press Send\nEntra con tu cuenta de admira.live para adjuntar ficheros|Sign in to admira.live to attach files\nAbre un chat de la sala o de un consejero para adjuntar|Open the common room or a counsellor chat to attach files\nNo se pudo enviar el adjunto|Could not send the attachment\nAdjunto listo · pulsa Enviar|Attachment ready · press Send\nAbre una conversación|Open a conversation\nSubiendo…|Uploading…\nEse tipo de fichero no se puede enviar|This type of file cannot be sent\nSin confirmar. Revisa el hilo antes de repetir.|Not confirmed. Check the conversation before retrying.\nSin conexión|No connection\nMensaje anterior|Previous message\n[Adjunto no compatible]|[Unsupported attachment]\n🎤 Nota de voz|🎤 Voice note\nDescargar|Download\narchivo|file\nHoy|Today\nAyer|Yesterday\nhola|hello\naplausos|applause\nfiesta|party\nestrella|star\nflor-icq|icq-flower\nActualizar|Refresh\nDesconectar|Disconnect\nConectando…|Connecting…\nCargando…|Loading…\nTeléfono con prefijo internacional|Phone number with country code\n✋|✋\nMenú principal de ICQGram|ICQGram main menu\nAñadir contactos, preferencias, cambiar estado…|Add contacts, preferences, change status…\n(Disponible en la versión 99b.)|(Available in version 99b.)\nLegacy ya está abierto en otra pestaña.|Legacy is already open in another tab.\nNo se pudo cargar Legacy. Inténtalo de nuevo.|Could not load Legacy. Try again.\nComprobando tu sesión…|Checking your session…\nCerrando la sesión de Telegram…|Signing out of Telegram…\nTelegram sin configurar|Telegram not configured\nFaltan las credenciales de la aplicación de Telegram en admira.live:|The Telegram application credentials are missing on admira.live:\nSe obtienen en|They can be obtained at\n(API development tools) y se guardan como secretos del proyecto admira-live en Cloudflare Pages.|(API development tools) and are stored as secrets of the admira-live project on Cloudflare Pages.\nConectar mi Telegram|Connect my Telegram\nFalta configurar Telegram|Telegram needs to be configured\nComprobar de nuevo|Check again\nTelegram personal · sin conectar|Personal Telegram · not connected\nOpcional. Conecta tu cuenta para leer y responder tus chats desde Win95.|Optional. Connect your account to read and reply to your chats from Win95.\nBuscar chat…|Search chat…\nBuscar chat|Search chat\nActualizar chats|Refresh chats\nCargando chats…|Loading chats…\nNingún chat coincide.|No matching chats.\nNo hay chats.|No chats.\n¿Cerrar sesión en Telegram y borrarla de este navegador?|Sign out of Telegram and remove the session from this browser?\nSí, desconectar|Yes, disconnect\nVer chats|View chats\nArchivados|Archived\nCargar más|Load more\nSesión borrada aquí, pero Telegram no confirmó el cierre. Ciérrala en Telegram › Ajustes › Dispositivos.|Session removed here, but Telegram did not confirm sign-out. End it in Telegram › Settings › Devices.\nConectar Telegram - Legacy de ICQGram|Connect Telegram - ICQGram Legacy\nLegacy · Telegram personal|Legacy · Personal Telegram\nTeléfono|Phone\nCódigo QR|QR code\nTu teléfono, el código y la contraseña van directos de este navegador a Telegram. La sesión se guarda cifrada solo en este navegador y solo para tu usuario.|Your phone number, code and password go directly from this browser to Telegram. The session is stored encrypted only in this browser and only for your user.\nTeléfono con prefijo|Phone number with country code\nEnviar código|Send code\nEscribe el número con prefijo internacional, p. ej. +34…|Enter the number with the country code, e.g. +34…\nPidiendo el código a Telegram…|Requesting the code from Telegram…\nCódigo enviado|Code sent\nNo lo compartas con nadie.|Do not share it with anyone.\nCódigo de Telegram|Telegram code\nComprobando el código…|Checking the code…\nComprobando la contraseña…|Checking the password…\nVerificación en dos pasos|Two-step verification\nTu cuenta tiene verificación en dos pasos.|Your account has two-step verification.\nCódigo QR para entrar en Telegram|QR code to sign in to Telegram\nEn tu móvil abre Telegram › Ajustes › Dispositivos › Vincular dispositivo y escanea este código.|On your phone, open Telegram › Settings › Devices › Link Device and scan this code.\nGenerando el código QR…|Generating the QR code…\nEsperando a que escanees el código…|Waiting for you to scan the code…\nCódigo escaneado…|Code scanned…\nVolver a empezar|Start again\nNo se pudo guardar la sesión: durará solo mientras siga abierta esta página.|Could not save the session: it will only last while this page remains open.\nMarcar como leído|Mark as read\nCargando mensajes…|Loading messages…\nSolo lectura en este chat|This chat is read-only\nVer mensajes anteriores|View previous messages\nTodavía no hay mensajes.|No messages yet.\nCargando mensajes anteriores…|Loading previous messages…\nNo se pudo comprobar tu sesión de Win95. No se ha enviado.|Could not verify your Win95 session. The message was not sent.\nEnvío sin confirmar. Revisa el chat antes de repetirlo.|Sending not confirmed. Check the chat before retrying.\nChat personal|Personal chat\nGrupo|Group\nCanal|Channel\nTus notas|Your notes\nEse número de teléfono no es válido.|That phone number is not valid.\nTelegram tiene bloqueado ese número.|Telegram has blocked that number.\nDemasiados intentos con ese número. Prueba más tarde.|Too many attempts with that number. Try again later.\nEl código no es correcto.|The code is incorrect.\nEscribe el código.|Enter the code.\nEl código ha caducado. Pide otro.|The code has expired. Request another one.\nLa contraseña no es correcta.|The password is incorrect.\nTelegram rechaza TELEGRAM_API_ID / TELEGRAM_API_HASH. Revisa la configuración.|Telegram rejects TELEGRAM_API_ID / TELEGRAM_API_HASH. Check the configuration.\nTelegram ha limitado esta aplicación (api_id publicado).|Telegram has restricted this application (published api_id).\nEse número no tiene cuenta de Telegram. Créala antes en la app oficial.|That number does not have a Telegram account. Create one first in the official app.\nTelegram pide un paso adicional para este número. Entra con el código QR.|Telegram requires an additional step for this number. Sign in with the QR code.\nTelegram pide empezar de nuevo la conexión.|Telegram requires the connection to start again.\nNo tienes permiso para escribir en este chat.|You do not have permission to write in this chat.\nSolo los administradores pueden escribir aquí.|Only administrators can write here.\nNo puedes escribir a este usuario.|You cannot write to this user.\nTienes bloqueado a este usuario.|You have blocked this user.\nEl mensaje es demasiado largo.|The message is too long.\nActualiza la lista de chats e inténtalo de nuevo.|Refresh the chat list and try again.\nNo se pudo conectar con Telegram. Revisa la conexión.|Could not connect to Telegram. Check your connection.\nLa sesión de Telegram ya no es válida. Vuelve a conectar.|The Telegram session is no longer valid. Connect again.\nTelegram devolvió un error.|Telegram returned an error.\nTe hemos enviado el código a tu app de Telegram.|We sent the code to your Telegram app.\nTe hemos enviado el código a tu correo.|We sent the code to your email.\nTelegram te dictará el código por llamada.|Telegram will read the code to you in a call.\nTe hemos enviado el código por SMS.|We sent the code by SMS.\ntrabajando|working\nen curso|in progress\nterminado|finished\npendiente|pending\nbloqueado|blocked\nMinimizar|Minimise".split('\n').forEach(function (l) {
    var i = l.indexOf('|'); if (i > 0 && l.slice(0, i) !== l.slice(i + 1)) D[l.slice(0, i)] = l.slice(i + 1);
  });
  var meses = {ene:'Jan',feb:'Feb',mar:'Mar',abr:'Apr',may:'May',jun:'Jun',jul:'Jul',ago:'Aug',sep:'Sep',sept:'Sep',oct:'Oct',nov:'Nov',dic:'Dec',
    enero:'January',febrero:'February',marzo:'March',abril:'April',mayo:'May',junio:'June',julio:'July',agosto:'August',septiembre:'September',octubre:'October',noviembre:'November',diciembre:'December'};
  var depth = 0;
  function x(s) { s = String(s); var t = raw(s); return t == null ? s : t; }
  function ago(s) { if (s === 'ahora') return 'just now'; var m = /^hace (\d+) (s|min|h|d)$/.exec(s); return m ? m[1] + ' ' + m[2] + ' ago' : s; }
  function msg(n) { return n + (String(n) === '1' ? ' message' : ' messages'); }
  var R = [
    [/^(.+?) \((sin dato|sin dato fresco)\)$/, function(m){return x(m[1])+(m[2]==='sin dato'?' (no data)':' (no recent data)');}],
    [/^(.+?) \((\d+(?:[.,]\d+)?)\s?% usado\)$/, function(m){return x(m[1])+' ('+m[2]+'% used)';}],
    [/^Conversación privada · solo tú y (.+)$/, function(m){return 'Private conversation · only you and '+m[1];}],
    [/^solo tú y (.+)$/, function(m){return 'only you and '+m[1];}],
    [/^Conectando con la conversación privada con (.+)…$/, function(m){return 'Connecting to the private conversation with '+m[1]+'…';}],
    [/^(.+) - Conversación privada de ICQGram$/, function(m){return m[1]+' - ICQGram private conversation';}],
    [/^Conversación privada con (.+?) · lo que envíes aquí va solo a (.+)$/, function(m){return 'Private conversation with '+m[1]+' · anything you send here goes only to '+m[2];}],
    [/^Sala común Leyendas ↔ Actuales · (\d+) mensajes(?: · bandeja: (.+))?$/, function(m){return 'Common room Legends ↔ Current · '+msg(m[1])+(m[2]?' · inbox: '+x(m[2]):'');}],
    [/^Grupo DeepAgents · (\d+) mensajes(?: · bandeja: (.+))?$/, function(m){return 'DeepAgents group · '+msg(m[1])+(m[2]?' · inbox: '+x(m[2]):'');}],
    [/^Privado con (.+?) · (\d+) mensajes?(?: · (.+))?$/, function(m){return 'Private chat with '+m[1]+' · '+msg(m[2])+(m[3]?' · '+x(m[3]):'');}],
    [/^Inicia sesión en admira\.live para hablar con (.+)$/, function(m){return 'Sign in to admira.live to talk to '+x(m[1]);}],
    [/^Hilo real con (.+?) · escribe y pulsa Enviar$/, function(m){return 'Live thread with '+m[1]+' · write and press Send';}],
    [/^(.+) está fuera de línea · tu mensaje le llegará cuando se conecte$/, function(m){return m[1]+' is offline · your message will reach them when they connect';}],
    [/^(.+) ha respondido · (.+)$/, function(m){return m[1]+' replied · '+m[2];}],
    [/^(.+) está escribiendo… \(puede tardar unos segundos\)$/, function(m){return m[1]+' is typing… (this may take a few seconds)';}],
    [/^(.+) está escribiendo…$/, function(m){return m[1]+' is typing…';}],
    [/^Espera (\d+) s antes del siguiente pedido$/, function(m){return 'Wait '+m[1]+' s before the next request';}],
    [/^Espera (\d+) s antes de enviar otro mensaje$/, function(m){return 'Wait '+m[1]+' s before sending another message';}],
    [/^Entregado solo a (.+?)(?: · encargo #(\S+))?$/, function(m){return 'Delivered only to '+m[1]+(m[2]?' · assignment #'+m[2]:'');}],
    [/^Entregado(?: · encargo #(\S+))? · (.+)$/, function(m){return 'Delivered'+(m[1]?' · assignment #'+m[1]:'')+' · '+x(m[2]);}],
    [/^Enviando solo a (.+)…$/, function(m){return 'Sending only to '+m[1]+'…';}],
    [/^Enviado a (.+?) · entregado a (\d+) de (\d+) consejeros · esperando respuesta…$/, function(m){return 'Sent to '+(m[1]==='la sala'?'the common room':x(m[1]))+' · delivered to '+m[2]+' of '+m[3]+' counsellors · waiting for a reply…';}],
    [/^No se pudo enviar \((\d+)\)(?:: (.+))?$/, function(m){return 'Could not send ('+m[1]+')'+(m[2]?': '+x(m[2]):'');}],
    [/^No se pudo subir la imagen \((\d+)(?:: (.+))?\)$/, function(m){return 'Could not upload the image ('+m[1]+(m[2]?': '+x(m[2]):'')+')';}],
    [/^No se pudo lanzar el tema \((\d+)\)(?:: (.+))?$/, function(m){return 'Could not start the topic ('+m[1]+')'+(m[2]?': '+x(m[2]):'');}],
    [/^no se pudo subir \((\d+)\)$/, function(m){return 'Could not upload ('+m[1]+')';}],
    [/^no se pudo enviar \((\d+)\)$/, function(m){return 'Could not send ('+m[1]+')';}],
    [/^⚠️ No se pudo pedir a Stock(: .+| \(\d+\))$/, function(m){return '⚠️ Could not send the request to Stock'+(m[1].indexOf(': ')===0?': '+x(m[1].slice(2)):m[1]);}],
    [/^Todavía no hay mensajes privados con (.+)\.$/, function(m){return 'There are no private messages with '+m[1]+' yet.';}],
    [/^(\d+) mensajes? sin leer de (.+)$/, function(m){return m[1]+' unread message'+(m[1]==='1'?'':'s')+' from '+m[2];}],
    [/^Cerrar la pestaña de (.+)$/, function(m){return 'Close the tab for '+m[1];}],
    [/^Mensaje automático de (.+):$/, function(m){return 'Automatic message from '+m[1]+':';}],
    [/^(.+) - Conversación de ICQGram$/, function(m){return x(m[1])+' - ICQGram conversation';}],
    [/^(.+) \((Actuales|Leyendas)\) no tiene línea directa todavía\.$/, function(m){return m[1]+' ('+x(m[2])+') has no direct line yet.';}],
    [/^Aún no existe su hilo en (admira\.live\/chat\/.+)\.$/, function(m){return 'Its thread does not yet exist at '+m[1]+'.';}],
    [/^(.+) no está conectado\.$/, function(m){return m[1]+' is not online.';}],
    [/^Tu mensaje se entregará cuando se conecte… allá por 1998\.$/, function(){return 'Your message will be delivered when they connect… sometime back in 1998.';}],
    [/^Adjunto enviado · (.*)$/, function(m){return 'Attachment sent · '+m[1];}],
    [/^Subiendo… (\d+) %$/, function(m){return 'Uploading… '+m[1]+'%';}],
    [/^Subiendo (?!…)(.+)…$/, function(m){return 'Uploading '+(m[1]==='el adjunto'?'the attachment':m[1])+'…';}],
    [/^bandeja: (.+)$/i, function(m){return 'inbox: '+x(m[1]);}],
    [/^(\d+) mensajes?$/, function(m){return msg(m[1]);}],
    [/^encargo #(\S+)$/, function(m){return 'assignment #'+m[1];}],
    [/^vía Telegram$/, function(){return 'via Telegram';}],
    [/^hace (\d+) (?:s|min|h|d)$/, function(m){return ago(m[0]);}],
    [/^respondió (ahora|hace \d+ (?:s|min|h|d))$/, function(m){return 'replied '+ago(m[1]);}],
    [/^última respuesta (ahora|hace \d+ (?:s|min|h|d))$/, function(m){return 'last reply '+ago(m[1]);}],
    [/^\((Leyendas|Actuales)\)$/, function(m){return '('+x(m[1])+')';}],
    [/^\((.+)\)$/, function(m){var t=raw(m[1]);return t!=null?'('+t+')':null;}],
    [/^(\d+|undefined) abiertos$/, function(m){return m[1]+' open';}],
    [/^(\d+|undefined) distintos$/, function(m){return m[1]+' distinct';}],
    [/^(\d+|undefined) instancias$/, function(m){return m[1]+' instances';}],
    [/^DeepAgents \((.+)\)$/, function(m){return 'DeepAgents ('+x(m[1])+')';}],
    [/^DeepAgents en app de escritorio$/, function(){return 'DeepAgents in the desktop app';}],
    [/^abierto en app de escritorio en (.+)$/, function(m){return 'open in the desktop app on '+m[1];}],
    [/^usado ([\d,.]+) %$/, function(m){return m[1].replace(',','.')+'% used';}],
    [/^queda ([\d,.]+) %$/, function(m){return m[1].replace(',','.')+'% remaining';}],
    [/^(\d+) % usado$/, function(m){return m[1]+'% used';}],
    [/^lectura (.+)$/, function(m){return 'read at '+m[1];}],
    [/^renueva (.+)$/, function(m){return 'renews '+m[1];}],
    [/^leído (.+)$/, function(m){return 'read '+ago(m[1]);}],
    [/^hasta (\d+) ([a-záé]+) (\d+:\d+)$/, function(m){return 'until '+m[1]+' '+(meses[m[2]]||m[2])+' '+m[3];}],
    [/^último latido hace (.+)$/, function(m){return 'last heartbeat '+m[1]+' ago';}],
    [/^último: (.+?)(?: \(hace (.+)\))?$/, function(m){return 'last: '+m[1]+(m[2]?' ('+m[2]+' ago)':'');}],
    [/^fuente: (.+)$/, function(m){return 'source: '+m[1].split(' + ').map(x).join(' + ');}],
    [/^control remoto no disponible: (.+)$/i, function(m){return (m[0][0]==='C'?'R':'r')+'emote control unavailable: '+x(m[1]);}],
    [/^Control remoto de (.+)$/, function(m){return 'Remote control of '+m[1];}],
    [/^Fuera de línea (\d+)\/(\d+)$/, function(m){return 'Offline '+m[1]+'/'+m[2];}],
    [/^(\d+(?:\/\d+)?) en línea$/, function(m){return m[1]+' online';}],
    [/^(\d+) de (\d+) equipos de AdmiraNeXT no accesibles(?: \((\d+) sin datos\))?$/, function(m){return m[1]+' of '+m[2]+' AdmiraNeXT computers unreachable'+(m[3]?' ('+m[3]+' with no data)':'');}],
    [/^Pedido (.+)$/, function(m){return 'Request '+x(m[1]);}],
    [/^(.+) \(Miscelánea\)$/, function(m){return x(m[1])+' (Miscellaneous)';}],
    [/^(.+) \(encargo #(\S+)\)$/, function(m){return x(m[1])+' (assignment #'+m[2]+')';}],
    [/^(.+) \(latido\)$/, function(m){return x(m[1])+' (heartbeat)';}],
    [/^(.+) · demasiado grande para abrirlo aquí$/, function(m){return m[1]+' · too large to open here';}],
    [/^Enviar a (.+)$/, function(m){return 'Send to '+m[1];}],
    [/^Último mensaje: (.+)$/, function(m){return 'Last message: '+m[1];}],
    [/^Mensaje para (.+)$/, function(m){return 'Message to '+m[1];}],
    [/^(\d+) mensajes · Intro envía, Mayús\+Intro salta de línea$/, function(m){return msg(m[1])+' · Enter sends, Shift+Enter adds a new line';}],
    [/^Enviando a (.+)…$/, function(m){return 'Sending to '+m[1]+'…';}],
    [/^Enviado a (.+)$/, function(m){return 'Sent to '+x(m[1]);}],
    [/^(.+) - Legacy de ICQGram$/, function(m){return m[1]+' - ICQGram Legacy';}],
    [/^Legacy \((\d+) sin leer\)$/, function(m){return 'Legacy ('+m[1]+' unread)';}],
    [/^Archivados · (.+)$/, function(m){return 'Archived · '+m[1];}],
    [/^Pista: (.+)$/, function(m){return 'Hint: '+m[1];}],
    [/^Telegram pide esperar (.+) antes de reintentar\.$/, function(m){return 'Telegram requires a wait of '+(m[1]==='un rato'?'a while':m[1])+' before retrying.';}],
    [/^Telegram devolvió un error \((.+)\)\.$/, function(m){return 'Telegram returned an error ('+m[1]+').';}],
    [/^(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/, function(m){return m[1]+' '+meses[m[2]];}]
  ];
  function autor(s) {
    var changed = false;
    function mark(v){changed=true;return v;}
    var t = s.replace(/\((Leyenda|Actual)( \d+\/\d+)?\)(?=\s*(?:→|:|$))/g,function(a,b,c){return mark('('+(b==='Leyenda'?'Legend':'Current')+(c||'')+')');});
    t = t.replace(/→ (Leyendas y Actuales|Leyendas|Actuales|Todos)(?=\s*(?:\(|:))/g,function(a,b){return mark('→ '+D[b]);});
    t = t.replace(/^Mensaje automático de /,'Automatic message from ');
    if (t.indexOf('Automatic message from ') === 0) changed = true;
    return changed ? t : null;
  }
  function raw(s) {
    if (!s || depth > 8) return null;
    if (D[s] !== undefined) return D[s];
    depth++;
    try {
      for (var i=0;i<R.length;i++){var m=R[i][0].exec(s);if(m){var t=R[i][1](m);if(t!=null)return t;}}
      if(s.indexOf('\n')>=0){
        var any=false;
        var lines=s.split('\n').map(function(l){var c=l.trim(),t=c?raw(c):null;if(t!=null){any=true;return l.replace(c,function(){return t;});}return l;});
        return any?lines.join('\n'):null;
      }
      if(s.indexOf(' · ')>=0){
        var ch=false;
        var ps=s.split(' · ').map(function(p){var t=raw(p.trim());if(t!=null&&t!==p){ch=true;return t;}return p;});
        if(ch)return ps.join(' · ');
      }
      var edge=/^· (.+)$/.exec(s);
      if(edge){var e=raw(edge[1]);if(e!=null)return '· '+e;}
      return null;
    } finally { depth--; }
  }
  [
    ['Mensajes no leídos','Unread messages'],
    ['Telegram personal · leer y responder','Personal Telegram · read and reply'],
    ['sin dato','no data'],['sin dato fresco','no recent data'],
    ['Enviado','Sent'],['Respondido','Replied']
  ].forEach(function(p){D[p[0]]=p[1];});
  [
    ['estado desconocido','unknown status'],
    ['bandeja entre consejeros',"counsellors' inbox"],
    ['Sala común · bandeja entre consejeros',"Common room · counsellors' inbox"],
    ['Win95 Xperience en admira.live','Win95 Xperience on admira.live'],
    ['Leyendas ↔ Actuales - Sala común de ICQGram','Legends ↔ Current - ICQGram common room']
  ].forEach(function(p){D[p[0]]=p[1];});
  [["Leído y respondido", "Read and replied"], ["Leído", "Read"], ["Leído · bloqueado", "Read · blocked"], ["Cancelado", "Cancelled"], ["No se pudo completar", "Failed"], ["No entregado", "Not delivered"], ["Entrega sin confirmar", "Delivery unconfirmed"], ["Enviando…", "Sending…"], ["Entregado", "Delivered"], ["Último mensaje:", "Last message:"], ["Sin canal privado disponible", "No private channel available"], ["No se pudo subir la imagen", "Could not upload the image"], ["Este contacto no tiene un canal privado disponible", "This contact has no private channel available"], ["falta el destinatario de la conversación privada", "the private conversation has no recipient"]].forEach(function(p){D[p[0]]=p[1];});
  R.unshift(
    [/^(.+) no tiene ahora un canal privado disponible\. No se enviará nada a la Sala común ni a otros contactos\.$/,function(m){return m[1]+' has no private channel available right now. Nothing will be sent to the common room or to other contacts.';}],
    [/^Leído (\d{1,2}:\d{2})$/,function(m){return 'Read '+m[1];}],
    [/^En cola para (.+)$/,function(m){return 'Queued for '+m[1];}]
  );
  [['Grabar nota de voz','Record voice note'],['Detener y enviar la nota de voz','Stop and send the voice note'],['Buscar en este chat','Search in this chat'],['Ir al último mensaje','Go to latest message']].forEach(function(p){D[p[0]]=p[1];});
  var cache=new Map(), reverse=null;
  function en(s,e) {
    s=String(s==null?'':s);
    var core=s.replace(/\s+/g,' ').trim();
    if(!core)return null;
    if(e&&e.closest&&e.closest('.who')){var a=autor(core);if(a!=null)return a;}
    if(e&&e.closest&&enLive(e)&&e.closest('.icqtg-cita')){
      var c=core==='↪ Mensaje anterior'?'↪ Previous message':core.replace(/^↪ Tú: /,'↪ You: ');
      return c!==core?c:null;
    }
    if(e&&e.closest&&enLive(e)&&e.matches('article > b')&&core.indexOf('Tú')===0)return core.replace(/^Tú/,'You');
    var k=s.indexOf('\n')>=0&&s.trim().indexOf('\n')>=0?s.trim():core;
    if(!cache.has(k)){if(cache.size>5000)cache.clear();cache.set(k,raw(k));}
    return cache.get(k);
  }
  function exacto(s) {
    if(D[s]!==undefined)return D[s];
    if(depth>8)return null;
    depth++;
    try{
      for(var i=0;i<R.length;i++){var m=R[i][0].exec(s);if(m){var t=R[i][1](m);if(t!=null)return t;}}
      return null;
    }finally{depth--;}
  }
  function es(s,e) {
    s=String(s==null?'':s).trim();
    if(e&&e.closest&&enLive(e)){
      if(e.matches('article > b')&&/^You(?:\s*·|$)/.test(s))return s.replace(/^You/,'Tú');
      if(e.closest('.icqtg-cita')){
        if(s==='↪ Previous message')return '↪ Mensaje anterior';
        if(s.indexOf('↪ You: ')===0)return s.replace('↪ You: ','↪ Tú: ');
        return null;
      }
    }
    var send=/^Send to (.+)$/.exec(s);if(send&&live)return 'Enviar a '+send[1];
    if(!reverse){reverse=Object.create(null);Object.keys(D).forEach(function(k){if(reverse[D[k]]===undefined)reverse[D[k]]=k;});}
    return reverse[String(s).trim()]||null;
  }
  var system=Object.create(null);
  ['Todavía no hay mensajes en la sala común.','Comprobando la sesión de admira.live…','Para hablar con el Consejo hay que iniciar sesión con Google en admira.live.',
   'Necesito una URL (http o https) para pedirla a Stock.','📥 Pidiendo la descarga a Stock de admira.studio…',
   '⚠️ Tu sesión de admira.live ha caducado: vuelve a abrir el contacto para entrar.','⚠️ Sin conexión: el pedido a Stock no salió',
   '⚠️ No se pudo pedir a Stock','· Sigue en Stock › Enlaces.','Sigue en Stock › Enlaces.','🖼 Imagen adjunta'].forEach(function(k){system[k]=1;if(D[k])system[D[k]]=1;});
  system['To talk to the Council, sign in with Google on admira.live.']=1;
  function sistema(t){return !!system[t]||/^(Todavía no hay mensajes privados con .+|There are no private messages with .+)\.$/.test(t)||/^(⚠️ No se pudo pedir a Stock|⚠️ Could not send the request to Stock)/.test(t);}
  var live=/^\/icqgram-live(?:\/|$)/.test(w.location.pathname);
  function enLive(e) {
    if(live)return true;
    try{return !!e&&/^\/icqgram-live(?:\/|$)/.test(e.ownerDocument.location.pathname);}catch(_){return false;}
  }
  function ambito(e) {
    if(!e||!e.closest)return false;
    if(enLive(e))return true;
    if(e.closest('#icq,#icqc,#icqLegacyW,[class*="iq2-"],[class*="icqtg-"]'))return true;
    var dlg=e.closest('.win.dlg');
    return !!(dlg&&dlg.querySelector('.tb .t')&&dlg.querySelector('.tb .t').textContent==='ICQGram');
  }
  function contenido(e,node) {
    if(!e||!e.closest)return false;
    var t=String(node&&node.nodeValue!=null?node.nodeValue:e.textContent||'').replace(/\s+/g,' ').trim();
    if(sistema(t))return false;
    if(e.closest('.icqtg-fecha,.iq2-editado,.priv-entrega,.priv-sin-canal,#privEntregaResumen,#icq .crow > .iq2-lista-esc'))return false;
    if(e.closest('.icqtg-previa-info b,.icqtg-previa-info small,.icqtg-ficha-info b,.icqtg-ficha-info small'))return true;
    if(e.closest('.icqtg-media,.icqtg-audio,.icqtg-ficha,.icqtg-otro'))return false;
    if(enLive(e)){
      if(e.closest('#quote'))return true;
      if(e.closest('#preview')){
        return !e.ownerDocument.querySelector('#confirm') || !/^(Se cerrará la sesión de Telegram en la nube para todos tus dispositivos\.|This will close your cloud Telegram session on all your devices\.)$/.test(t);
      }
      if(e.closest('#items article')){
        if(e.matches('article'))return true;
        if(e.matches('article > b')&&e.parentElement.matches('.out'))return false;
        if(e.closest('.icqtg-cita')&&/^↪ (Mensaje anterior|Previous message)/.test(t))return false;
        if(e.closest('.icqtg-cita')&&/^↪ (Tú|You): /.test(t))return false;
        return !!e.closest('.icqtg-cita')||e.matches('article > b');
      }
      if(e.closest('#items button.chat,#heading'))return true;
    }
    if(e.closest('#icqHist .tx,#icqLegacyW .tx,.iq2-cita-msg,.icqtg-cita'))return true;
    if(e.closest('.lg-lista .crow > span,.lg-cuenta,.lg-cab > b'))return true;
    if(e.closest('#icq .mis'))return true;
    return false;
  }
  function registrar(a,b){if(a&&b&&D[a]===undefined&&a!==b){D[a]=b;cache.clear();reverse=null;}}
  function pares(){return Object.keys(D).map(function(k){return [k,D[k]];});}

  // Live también puede abrirse sin el escritorio: traducción propia del iframe.
  var textos=new WeakMap(),attrs=new WeakMap();
  function liveLang(){
    try{if(w.parent!==w&&w.parent.AdmiraIdioma)return w.parent.AdmiraIdioma.lang()==='en'?'en':'es';}catch(_){}
    var l=(document.documentElement.lang||'').slice(0,2);
    if(l==='en'||l==='es')return l;
    var q=new URLSearchParams(w.location.search).get('lang');
    return q==='en'?'en':'es';
  }
  function convertir(map,n,v,lang,e){
    var r=map.get(n);
    if(r&&v===r.to&&r.lang===lang)return v;
    var original=r&&v===r.to?r.from:v;
    var m=/^(\s*)([\s\S]*?)(\s*)$/.exec(original),t=null;
    if(m[2])t=lang==='en'?en(m[2],e):es(m[2],e);
    var value=t==null?original:m[1]+t+m[3];
    if(value!==original)map.set(n,{from:original,to:value,lang:lang});else map.delete(n);
    return value;
  }
  var busy=false,timer=null;
  function liveSweep(){
    if(busy||!document.body)return;
    busy=true;
    try{
      var lang=liveLang(),tw=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT),n;
      while((n=tw.nextNode())){
        if(n.nodeType===3){
          var e=n.parentElement;
          if(!e||/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(e.tagName)||contenido(e,n))continue;
          var v=n.nodeValue;
          if(v&&/\p{L}/u.test(v)){var nv=convertir(textos,n,v,lang,e);if(nv!==v)n.nodeValue=nv;}
        }else if(n.nodeType===1){
          var media=/^(IMG|VIDEO)$/.test(n.tagName)&&n.closest('#items,.icqtg-previa');
          var am=attrs.get(n);
          ['title','aria-label','placeholder','alt'].forEach(function(a){
            if(!n.hasAttribute(a)||(media&&a==='alt'))return;
            if(!am){am={};attrs.set(n,am);}
            if(!am[a])am[a]=new WeakMap();
            var old=n.getAttribute(a),next=convertir(am[a],n,old,lang,n);
            if(next!==old)n.setAttribute(a,next);
          });
        }
      }
    }finally{busy=false;}
  }
  function schedule(){if(busy||timer)return;timer=setTimeout(function(){timer=null;liveSweep();},30);}
  if(live){
    w.addEventListener('message',function(ev){
      if(ev.origin!==w.location.origin||ev.source!==w.parent)return;
      if(ev.data&&ev.data.type==='icqgram-live:language'&&(ev.data.lang==='en'||ev.data.lang==='es')){document.documentElement.lang=ev.data.lang;schedule();}
    });
    var start=function(){liveSweep();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt']});};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
  }
  w.IcqgramIdioma={exacto:exacto,en:en,es:es,ambito:ambito,contenido:contenido,registrar:registrar,pares:pares,actualizar:liveSweep,enLive:enLive};
})(window);
