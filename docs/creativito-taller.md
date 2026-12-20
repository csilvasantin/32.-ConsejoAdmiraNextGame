# Taller de Creativito → Walt Disney

Los encargos libres del taller usan `/api/council/diseno`: la silla Walt Disney de Leyendas, no el modelo directo de `/api/council/ask-one` ni el sustituto Cypher de la herramienta genérica de encargos. Admira y Nike siguen siendo demos locales, identificadas como tales.

El servidor entrega con `target_persona: Disney`, `target_machine: grokbot`, **`grokbot: true`** y la credencial de panel existente, solo en servidor. El contrato de bot-inbox exige esa opción explícita y una petición verificada para no sustituir consejeros no principales por Cypher/Nemotron. La marca privada `[chat-coetaneos]` evita publicar cada diseño en Telegram. Después avisa al webhook ya registrado de Disney mediante `/consejero/despertar`. No registra ni cambia credenciales, rutinas o cuentas.

Wozniak comprobó en el encargo #8317 que Disney tiene un webhook registrado desde el 11-nov. Su última entrega conocida era del 30-nov: tener un registro no demuestra que hoy esté activo. La comprobación de extremo a extremo debe registrar el nuevo número, acuse y dibujo recibido; no atribuir un resultado a GrokBot solo por el nombre del destinatario.

## Seguimiento y límites

POST crea un recibo, GET consulta ese mismo recibo sin volver a generar. La espera del navegador dura como máximo tres minutos; Cancelar espera detiene solo la consulta. Pulsar Diseñar con el mismo texto retoma el recibo conservado en memoria mientras el módulo siga abierto. Recargar la página pierde esa memoria: la bandeja y el Calendario conservan el encargo. Los registros del API caducan a las 24 horas.

No se reenvía automáticamente un POST ambiguo. Reserva, recibo y resultado inicial se guardan en claves diferentes, sin múltiples escrituras inmediatas de una misma clave; consultar no reescribe el registro. La reserva en KV y el bloqueo de la interfaz reducen duplicados; KV no ofrece exclusión atómica entre peticiones concurrentes de distintos centros de datos. No hay reintentos automáticos de creación. El API limita las nuevas altas por identidad a una cada diez segundos.

Se exige identidad de máquina existente o cookie humana válida de Admira 95. Un Origin por sí solo, una cookie de invitado o de agente de solo lectura no autorizan esta nueva ruta. Los recibos pertenecen a la identidad que los creó; no se entregan prompts ni credenciales al consultar. La respuesta se correlaciona con número, Disney y máquina grokbot, se valida como datos vectoriales y no se inserta HTML generado. Se informa la silla asignada; `runtime_confirmado: false` evita convertir un acuse en una prueba inexistente del runtime que respondió.

## También en admira.studio

`admira.studio/imagenes` abre este mismo taller con `/creativito` en su consola ⌘. Allí hay una copia exacta de `win95-asistente-taller.mjs`, `win95-asistente-escena.mjs`, `win95-asistente-diseno.mjs`, `admira-logo-retro.svg` y el icono de la ventana. **Al cambiar cualquiera de ellos, actualiza la copia** en el repositorio admira-studio con `node scripts/creativito-copia.mjs <carpeta de este repositorio>`.

El encargo lo manda el servidor de admira.studio con la cabecera `X-Studio-Vale`: un vale de un minuto que firma tras comprobar la sesión y que aquí se verifica preguntándole a él (`functions/_vale-studio.js`). No hay clave compartida ni se recibe el correo de la persona, solo una huella. El vale no abre ninguna otra ruta. Los recibos de admira.studio no se mezclan con los de Admira 95.

## Vista local

`python3 tools/creativito-preview.py --port 8827` sirve las demos y la escena. El taller nuevo no llama al antiguo motor Codex local: el servidor reenvía exclusivamente POST/GET de `/api/council/diseno` al mismo canal publicado, usando el token de máquina existente solo en servidor. La URL remota es fija, sin redirecciones; Host/Origin locales, tamaños y UUID están acotados, y solo vuelve la lista permitida de campos públicos. Si el servicio rechaza ese acceso, abre https://www.admira.live/taller-preview con tu sesión humana. No cambies cuentas ni copies cookies para probarlo.

## Comprobación y publicación

`node --test win95-creativito-disney.test.mjs win95-asistente-diseno.test.mjs win95-creativito-motor.test.mjs consejo-ask.test.mjs`

La prueba de navegador `win95-creativito-escena.browser.test.mjs` comprueba pensamiento, tamaño del actor frente a la regla de iconos de 32px, cancelación, entrega, límite de espera y movimiento reducido. CI exige Chrome. Las pruebas usan recibos y dibujos simulados; no demuestran una entrega real de Disney.

Antes de publicar se conserva la versión viva y su despliegue en una etiqueta `vuelta-rNNN-…`, fuente que lee Webmaster. Publicar sobre el último main para conservar los cambios de otros agentes. `ADMIRA_REGENERAR_CORPUS=0` omite el corpus opcional durante el despliegue correctivo; no altera el resto del sitio.
