# admira-win95-contador

Cron (cada minuto) del contador de 1 hora de las sugerencias de misión de la Bandeja de admira.live/windows95
(Carlos t1220u, 29-11-2026). Solo hace `POST https://www.admira.live/api/win95/contador/tick` con su llave.

- Lógica y almacén: `functions/_win95-contador.js` + `win95-contador-lib.mjs` (proyecto Pages admira-live).
- Llave: secreto `WIN95_TICK_SECRET`, el mismo valor en este Worker y en el proyecto Pages. Nunca en el repo.
- Despliegue: `npx wrangler deploy` desde esta carpeta; `npx wrangler secret put WIN95_TICK_SECRET`.
- Pausa sin desplegar: `POST /api/win95/contador {"pausa":true}` con sesión (o el botón «Pausar» del «Nuevo mensaje»).
- Apagado total: `npx wrangler triggers deploy` sin crons, o borrar el Worker.
