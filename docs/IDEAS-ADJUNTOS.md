# Ideas del Consejo · 📎 Adjuntos (pt1585u)

Pedido de Carlos (12-dic-2026 23:55): cuando un consejero estudia una idea con #idea, que deje 3 ficheros
adjuntos con lo que ha **mirado** y lo que ha **creado**, que salgan al pulsar un icono 📎 y que desde ahí se pueda
**encargar el proyecto a los DeepAgents**.

## Qué se guarda
Cada plan de «Ideas del Consejo» (el mismo estado del KV donde ya viven los planes, sin nada nuevo) lleva ahora
`plan.adjuntos`:

- `miro`: hasta 3 piezas del Stock (vídeo o imagen) parecidas a la idea, con motivo y enlace. Nunca la propia idea.
- `creo`: 3 láminas (Sueño · Plan · Hacer) firmadas por el consejero responsable.
- `consejero`, `creado`, `v` y `ia` (el estado del gancho de IA, siempre apagado).

Los planes ya hechos (por ejemplo «Análisis sentimiento — Creator Riley») se completan solos en la siguiente pasada
del escaneo. Las copias de «Nuevas Ideas» reciben los enlaces de lo que miró; su texto no se reescribe por si Carlos lo editó.

## Diseño: 3 tarjetas = 3 ficheros
Cada tarjeta junta **una lámina creada** (lo que el consejero ha entendido que hay que hacer) y **una pieza del Stock
mirada** (de dónde sale esa idea). Así son exactamente los «3 ficheros» que pidió Carlos y, si el Stock no tiene tres
piezas parecidas, la tarjeta lo dice en vez de rellenar con piezas sin relación.

## Sin coste (obligatorio)
- Las láminas son SVG dibujados en el momento con reglas fijas (estilo Win95, texto claro, firmadas). No hay modelo de IA, ni API de imagen o vídeo, ni binding nuevo.
- Las piezas parecidas se eligen con reglas fijas: palabras raras que comparten (peso por rareza), etiquetas y texto del plan; umbral mínimo; se descartan las palabras comunes.
- `GET /api/win95/ideas-tag?adjunto=<stockId>&n=1..3` devuelve la lámina (solo con sesión; `&descargar=1` para guardarla). Cabeceras: `image/svg+xml`, `nosniff` y CSP `default-src 'none'`.

## Gancho de IA de pago (APAGADO)
`win95-idea-adjuntos-lib.mjs` exporta `IA_ACTIVA = false` y `generarConIA()`, que no hace ninguna llamada y devuelve
`{ ok: false, motivo: "desactivado" }`. **Para generar vídeo o imagen con IA de pago hace falta el sí expreso de Carlos**
(todo gasto lo aprueba él antes). Hasta entonces el flag no se toca.

## Pantalla
- «Ideas del Consejo»: la fila con adjuntos lleva 📎; pulsarla (o «📎 Ver los 3 ficheros adjuntos» / «📎 Adjuntos») abre las 3 tarjetas: vista previa de la lámina, Abrir, Guardar, y lo que miró con enlace al Stock.
- «Nuevas Ideas»: las copias de un plan llevan 📎 y abren «Ideas del Consejo» directamente en esos adjuntos.
- **Encargar a los DeepAgents**: elige DeepAgent, máquina e interfaz y reutiliza el mismo encargo real de «Convertir en misión» (`/api/win95/arquitecto`). Solo se envía al pulsar el botón (con doble clic protegido), se ve antes el texto exacto y no se abre ninguna app sola. El número de encargo queda en `plan.encargos` (`op: "encargado"`).

## Fuera de alcance
La web del Stock (stock.html en admira.studio, repo csilvasantin/admira-studio) no se toca aquí.
