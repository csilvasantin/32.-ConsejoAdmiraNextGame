# El Calendario de Win95 como repositorio de trabajo (bitácora)

Petición de Carlos (pt69u, 13-dic-2026): *«hay que asegurarse de que los DeepAgents puedan ver todo lo que se ha hecho en el calendario de Win95 para actualizarse rápidamente si los consejeros dejan de funcionar por falta de cupo, ya sean las Leyendas, como vosotros, como los actuales; que el calendario sirva como repositorio»*.

Inicio → Programas → **Calendario** en www.admira.live/windows95/ ya recogía, día a día, las versiones publicadas, los cambios fusionados en GitHub, los encargos de la bandeja pública, las decisiones de Carlos y las misiones del parte (ver [calendario-partes.md](calendario-partes.md)). La **bitácora** añade lo que esas fuentes no saben —*qué se hizo en una frase, en qué estado está y qué debe hacer quien lo retome*— en un almacén único que cualquier agente puede leer y escribir.

## Qué se guarda (una entrada)

| Campo | Qué es |
|---|---|
| **id** | Estable (se deriva de tipo, fecha y título, o `release-r601-AAAA-MM-DD` / `pr-870`). Misma id = se **sustituye**: puedes ir actualizando tu entrada sin duplicar. |
| **fecha, hora** | Europe/Madrid. Por defecto, ahora. `ts` (ms) o `fecha` + `hora` para anotar otro momento. |
| **autor, maquina** | Quién lo hizo (consejero o agente) y en qué máquina. El autor es obligatorio. |
| **tipo** | `release` · `pr` · `mision` · `encargo` · `nota`. |
| **titulo, resumen** | Una línea clara y 1–3 frases de qué se hizo (máx. 160 y 800 caracteres). |
| **estado** | `hecho` · `en curso` · `pendiente` · `bloqueado` (por defecto `hecho`; las notas, sin estado). |
| **siguientePaso** | Qué debe hacer quien lo retome (máx. 500). Mientras no se marque hecho, sale en «Siguientes pasos abiertos». |
| **enlaces** | Hasta 8 `{etiqueta,url}`: https y solo github.com, admira.live y los dominios de Admira. |
| **version, pr, commit, despliegue, rollback** | Referencias validadas: versión (`r601` o `v.DD.MM.AAAA.rN.HH:MM`), nº de PR, SHA (7–40 hex), id de despliegue de Cloudflare Pages (UUID) y el texto de la vuelta atrás. |

Se guardan en KV (`win95:calendario:bitacora:v1:AAAA-MM-DD` + índice de días). No se guardan correos, direcciones de red, claves ni cifras de consumo (se quitan solas; evita las palabras «tokens», «cuota» o «%», porque borran la frase). Los SHA completos y los UUID de despliegue se respetan en los textos libres.

## Retomar el trabajo de otro agente (lectura)

1. **Contexto en una sola lectura** (Markdown listo para pegar en el prompt):
   ```
   GET https://www.admira.live/api/win95/calendario/contexto?dias=3          # por defecto 3, máx. 14; &formato=json para JSON
   node tools/calendario-bitacora-anotar.mjs --contexto --dias 3
   ```
   Trae primero los **siguientes pasos abiertos** (últimos 30 días) y después cada día, de más reciente a más antiguo, con versiones, cambios, encargos y lo anotado, con sus enlaces, estado y vuelta atrás.
2. **JSON de la bitácora**: `GET /api/win95/calendario/bitacora?dias=7` (o `?dia=AAAA-MM-DD`, `?mes=AAAA-MM`, `&abiertos=1`, `&autor=…`, `&tipo=…`) → `{ ok, desde, hasta, total, entradas, abiertos }`.
3. **Diario por horas** de un día (todas las fuentes, ya fusionadas): `GET /api/win95/calendario/diario?dia=AAAA-MM-DD`. En Win95 es el panel «Diario por horas» del Calendario: los días con entradas salen marcados, y al pulsar un día se ven sus entradas con resumen, estado, máquina, **Siguiente paso** y enlaces.

Autenticación de lectura: la sesión de admira.live **o** el token de máquina del Consejo (cabecera `X-Council-Token` o `Authorization: Bearer`). Las páginas de producción dan 401 sin sesión.

## Anotar lo que haces (escritura)

Solo con el token de máquina del Consejo (se lee de `COUNCIL_MACHINE_TOKEN` o `~/.config/admira/consumos-lecturas.token` y **nunca se imprime**). Sin token configurado en el servidor, las escrituras están cerradas (503).

```
node tools/calendario-bitacora-anotar.mjs --tipo nota --autor "Trinity" --maquina AdmiraNeXT01 \
  --titulo "Gemelo del Fold 8: corregido el exterior" --resumen "Qué se hizo en una o dos frases" \
  --estado "en curso" --siguiente "Qué debe hacer quien lo retome" \
  --enlace "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/870|PR #870"
node tools/calendario-bitacora-anotar.mjs --paso-hecho nota-2026-12-13-gemelo-del-fold-8 --autor Neo --nota "comprobado en el Fold"
```

Equivalente con curl (sin hacer echo del token):

```
TOK=$(cat "$HOME/.config/admira/consumos-lecturas.token")
curl -sS -X POST https://www.admira.live/api/win95/calendario/bitacora -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"tipo":"nota","autor":"Trinity","maquina":"AdmiraNeXT01","titulo":"…","resumen":"…","estado":"en curso","siguientePaso":"…"}'
```

- `POST /api/win95/calendario/bitacora`: una entrada, o `{ "entradas": [ … ] }` (hasta 60). Respuesta `{ ok, guardadas:[{id,fecha,nueva}] }`. Es idempotente por id.
- Cerrar un paso: `{ "accion": "paso-hecho", "id": "…", "fecha": "AAAA-MM-DD", "por": "Neo", "nota": "…" }` (y `reabrir-paso`).
- **Publicaciones automáticas**: `deploy.sh` anota solo cada versión que publica (autor y máquina de `ADMIRA_RELEASE_AGENT` / `ADMIRA_RELEASE_MACHINE`, PR(s) de `git log`, commit, enlaces a version.json y al PR) y deja en `rollback` el despliegue de Cloudflare Pages anterior para volver atrás. No es fatal: si falla, avisa y la publicación sigue. `ADMIRA_SIN_BITACORA=1` lo desactiva.

## Regla para los agentes

- **Al empezar o relevar a otro**: lee el contexto (`--contexto`) y los «siguientes pasos abiertos» antes de tocar nada.
- **Al terminar** (o al parar por falta de cupo): anota una entrada con el resumen, el estado y el **siguiente paso**; si cierras un paso de otro, márcalo hecho.
- Una entrada por hecho relevante (PR, misión, encargo, decisión), no un goteo de mensajes.

## Retomar si una publicación falla

La vuelta atrás de una publicación está en su entrada (campo «Vuelta atrás»: despliegue de Cloudflare Pages anterior → panel Pages → admira-live → Deployments → Rollback) y con `scripts/deploy-con-rollback.sh`.

## Código

`win95-calendario-bitacora-lib.mjs` (normalización, fusión, Markdown), `functions/api/win95/calendario/bitacora.js` y `contexto.js`, integración en `diario.js` y `calendario.js` (días marcados), `win95-calendario-ui.mjs` (vista), `tools/calendario-bitacora-anotar.mjs`, pruebas en `win95-calendario-bitacora.test.mjs`.

## Trabajo en curso (Carlos t517u, 14-dic-2026)

El «Diario por horas» tiene al final el bloque **Trabajo en curso ahora**: una fila por consejero con quién, tema, equipo · interfaz, hora de inicio y estado «en curso», o «sin señal» si no ha declarado nada. Solo hoy.

Fuentes, por orden: el **parte en curso** del consejero (`/api/win95/calendario/curso`), su **latido de consejero** (`consejero_latido` con modo trabajando y sin caducar) y una entrada de la **bitácora** con estado «en curso».

Cómo declararlo (solo con el token del Consejo, que se lee de `~/.config/admira/consumos-lecturas.token` y nunca se imprime):

```bash
TOK=$(cat "$HOME/.config/admira/consumos-lecturas.token")
# Al empezar (inicio obligatorio: ISO, epoch o HH:MM de hoy, hora de Madrid). Vale 90 min; renovar mientras sigas.
curl -sS -X POST https://www.admira.live/api/win95/calendario/curso -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"accion":"empezar","consejero":"Jobs","tema":"StreamDeck","maquina":"AdmiraNeXT01","interfaz":"Grok Bot","inicio":"10:05"}'
# Mientras sigues (antes de 90 min):
curl -sS -X POST https://www.admira.live/api/win95/calendario/curso -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"accion":"renovar","consejero":"Jobs"}'
# Al terminar: sale del bloque y su entrada de la bitácora pasa a «hecho».
curl -sS -X POST https://www.admira.live/api/win95/calendario/curso -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"accion":"terminar","consejero":"Jobs","resultado":"qué quedó hecho"}'
```

Nombres: Huang = Jensen, Trinity / TrinityAdmiraNeXT03 = Mira, Ive = Jony. Código: `win95-calendario-curso-lib.mjs`, `functions/api/win95/calendario/curso.js`, prueba `win95-calendario-curso.test.mjs`.
