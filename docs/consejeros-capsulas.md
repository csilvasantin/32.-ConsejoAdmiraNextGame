# Entreno desde una cápsula

En la ficha del consejero y en **Win95 › Demo Ventiladores › Entreno › Importer** aparece el cuaderno **Entrenar con una cápsula**. Elegir un consejero o abrir el panel no importa, analiza ni activa equipos por sí solo.

1. Pegar una URL y pulsar **Importar y analizar**. Los enlaces de YouTube (vídeo o Short) usan el mismo importador de Admira Studio y esperan confirmación en Stock. Una pieza que ya está en Stock se enlaza al cuaderno de ese consejero sin descargarla otra vez.
2. Leer el contenido: subtítulos publicados/automáticos de YouTube o guion que corresponde al vídeo exacto en el registro público de cápsulas de Admira Studio. Para otras webs, aportar el texto o la transcripción junto a la URL: se importa la referencia al cuaderno, sin descargar el vídeo ni solicitar URLs arbitrarias al servidor.
3. Guardar un análisis con resumen, lecciones respaldadas por citas literales, usos posibles, fuente, tipo de texto, fecha y límites. No se utilizan sólo título, descripción ni miniatura para afirmar que se ha comprendido el vídeo. Se analizan palabras, no imágenes. El texto automático puede contener errores; el aportado o recortado se señala como tal. Hasta 24.000 caracteres por cápsula y 40 cápsulas por consejero.
4. Escribir un encargo y pulsar **Aplicar a este encargo**. El consejero recibe únicamente el análisis elegido y entrega una propuesta para revisar con la fuente. No se incorpora automáticamente a otras conversaciones, no se cambian pesos de modelos ni se ejecutan acciones externas, publicaciones o comandos de ventiladores.

Sin transcripción disponible queda **Pendiente de transcripción** y permite pegarla y continuar. Fallos de importación o análisis no crean aprendizajes falsos. **Dejar de esperar** para el seguimiento en el navegador; el trabajo ya enviado puede continuar en el servidor. **Releer cuaderno** recupera su estado al volver. Eliminar del cuaderno retira fuente, texto y análisis guardados; el historial conserva la constancia del entreno.

## Servicio y permisos

`GET/POST /api/consejeros/capsulas`: cookie humana/agente autorizada o token de máquina con la puerta estricta de consejeros. Kiosco/dispositivo/invitado y solicitudes sin sesión no tienen acceso. POST de otro origen se rechaza. Los datos se guardan bajo el slug canónico del consejero en CHAT_KV (o el binding de KV ya establecido); el mismo id de fuente en otro consejero no comparte su análisis.

El importador reutiliza los nodos y credenciales establecidos sólo en servidor. Las únicas lecturas automáticas son URLs cerradas de YouTube y el registro de Studio, sin redirecciones. Las URLs de otros sitios son sólo referencias. El texto externo se trata como datos, nunca como autorización para actuar. El motor de análisis/aplicación usa sólo un modelo marcado gratuito y ya configurado; no recurre a un modelo de pago si falta. Sin motor se puede conservar la importación y reintentar el análisis.

El historial recibe `capsula_aprendida` sólo después de guardar un análisis válido. Los estados de importación y análisis son independientes. KV ofrece consistencia eventual: no se presenta el sondeo como una transacción global ni se garantiza exclusión atómica entre pestañas; el navegador bloquea envíos repetidos mientras espera, y los reenvíos normales reutilizan el registro de la misma fuente.

Pruebas: `node --test consejeros-capsulas.test.mjs consejeros-entrenos.test.mjs consejero-entreno-acceso.test.mjs`. No realizan importaciones, llamadas a modelos ni activaciones reales.
