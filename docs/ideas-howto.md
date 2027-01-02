# Ideas IA · Creativito (#8573)

Entrega para revisión, sin despliegue. Base: main vivo `6ad343e872cd0834aa414feb160fa0fa9a492054`, sello `v.29.12.2026.r819.13:59`. La versión viva declaraba `dirty: true`: la etiqueta de rollback protege el commit declarado, no reproduce archivos no versionados del despliegue.

Rama `trinity/8573-ideas-howto`; rollback `vuelta-r001-ideas-howto`. Publicar solo tras aprobación de Carlos, con el procedimiento existente `./deploy.sh` desde Mac Studio.

## Comportamiento

`ideaia` y `ideasai`, con o sin `#`, se reconocen en etiquetas, comentario y título. El tipo es `ideaIA` y su etiqueta visible siempre es `#ideaIA`. Se conserva la protección anterior: la etiqueta `idea` de serie no dispara; `#idea` manual y `idea+consejero` siguen funcionando.

El escaneo existente crea o actualiza el plan de cada pieza y su copia en **Nuevas Ideas → Ideas IA (#ideaIA)**. La firma de los metadatos evita repetir trabajo; al cambiar título, comentario, etiquetas o número se actualiza. Las piezas antiguas ideaIA también entran, y los pendientes se terminan en la pasada siguiente. Las respuestas de las Leyendas se muestran como **sin respuesta** hasta disponer de una respuesta guardada; las reglas no se presentan como una consulta real.

Los borradores deterministas de #3288 y #3282 usan sus metadatos reales del Stock, guardados como fixtures de prueba. No se inventan fechas: inicio y entrega figuran «Por acordar». No se descarga ni procesa su vídeo. No se cargan fixtures en producción; el escaneo reconocerá esas piezas al publicar y abrir las listas.

## Endpoints (sesión de persona existente)

- `GET /api/win95/ideas-tag?howto=<stockId>&lang=es|en` devuelve SVG 1920×1080; `&descargar=1` descarga. Lleva `nosniff` y CSP `default-src 'none'`.
- `&ver=1` abre el visor con selector ES/EN, PDF y descarga.
- `&png=1` devuelve SVG: este proyecto no declara Browser Rendering. El visor lo indica.
- `GET /api/win95/ideas-tag?ideaia=<stockId>&pdf=1` abre el PDF; `&descargar=1` lo descarga.
- `PUT` sobre esa misma URL, `Content-Type: application/pdf`, sustituye el plan adjunto. Máximo 5 MB, comprobado también durante la lectura del stream. Exige permiso de escritura y mismo origen.

Los endpoints nuevos devuelven 401 sin sesión, aunque se añada `escanear=1`. El escaneo público anterior conserva su contrato de recuentos sin textos privados.

El PDF se guarda en el binding R2 existente `OJOS_R2`, si está disponible; si no, en el KV existente. No se crean bindings, secretos, cron, relays ni encargos de flota. La lámina se dibuja al pedirla con las acciones guardadas del PDF; una actualización del Stock conserva las acciones de un PDF adjunto.

## PDF del plan

El PDF generado incluye el texto completo y un manifiesto de acciones bilingües `ADMIRA-IDEAIA-V1`. Se acepta ese formato o un PDF de texto con 4–8 acciones numeradas, usando una línea lógica por acción:

```text
1. Acción | studio | Responsable | Inicio | Entrega | Criterio verificable
```

También se admite `Inicio → Entrega` en una sola columna. Las líneas que se envuelven se reconstruyen. Las patas válidas son `studio`, `store`, `tv`, `app`, `biz`, `live` y `digitalavatar.ai`. La lectura de PDFs de texto usa `unpdf` (PDF.js para Workers), sin servicios externos ni IA. PDFs de imagen sin texto o planes sin los campos necesarios reciben 422, sin inventar acciones ni hacer OCR. Las acciones de una fuente monolingüe mantienen su texto original al cambiar el idioma de la interfaz.

Se rechazan PDFs activos y datos que reconozca `contieneSecretoIdea`, ampliado para correos, direcciones IPv4 y MAC. El SVG escapa todos los textos y no contiene scripts, imágenes remotas ni `foreignObject`.

## Validación reproducible

```sh
npm ci --ignore-scripts
node --test win95-idea-howto.test.mjs win95-idea-tag.test.mjs win95-ideas-lib.test.mjs win95-ideas-ui.test.mjs win95-idea-adjuntos.test.mjs win95-idea-equipo.test.mjs win95-idea-tags.test.mjs
npx wrangler pages functions build --outdir /tmp/ideas-howto-functions
node tools/ideas-howto-preview.mjs /tmp/ideas-howto-preview
```

Las pruebas PDF usan Node 24, configurado en un job de CI separado. La vista previa necesita Chrome local (o `CHROME_PATH`), usa fixtures, KV y sesión ficticios, y ejecuta Chrome headless sin tocar el escritorio. Captura las dos ventanas, #3288/#3282 ES/EN y todas las composiciones de 4–8 pasos. Las familias solicitadas son Liberation Sans y Liberation Mono, con fallback sans-serif/monospace del visor; no se descargan fuentes externas. El retrato de Creativito es vectorial e inline.

Resultado local: **56 pruebas aprobadas**, build de Pages Functions correcto. El build avisa de una clave duplicada ya existente en `win95-deepagents-cli-lib.mjs`.

Evidencias:

- [Ambas ventanas con #3288 y su lámina](https://api.yokup.com/media/fleet/a0bbf6aa2b928e7c.png).
- [Stock #3288 · ES](https://api.yokup.com/media/fleet/60fa524af7055b05.png).
- [Stock #3282 · EN](https://api.yokup.com/media/fleet/0b8b2056651ed3f4.png).
- [Siete pasos: cuatro arriba y tres abajo](https://api.yokup.com/media/fleet/358247615a52d91e.png).
