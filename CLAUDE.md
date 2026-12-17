# Proyecto 32 — ConsejoAdmiraNextGame

> Panel de control del equipo AdmiraNext reimaginado como aventura gráfica point-and-click al estilo LucasArts 16-bit.

## Contexto

Interfaz alternativa para la gestión del equipo AdmiraNext, construida como aventura gráfica SCUMM. Los verbos del juego (MIRAR, LEER, USAR) interactúan con datos reales del equipo. Incluye inventario contextual por verbo con LLM y overlays de video sobre imágenes retro (Apple II, Mac 128K).

## 1 2 3 basico

1. leer el estado actual de los verbos implementados;
2. avanzar sin romper los overlays de video ni el inventario LLM;
3. cerrar con demo en vivo verificable en GitHub Pages.

## Rutina handoff

Cuando el usuario escriba `handoff`:

1. actualizar `/HANDOFF.md` como fuente canónica para retomar desde otro ordenador;
2. incluir siempre URL pública, versión visible, commit actual, foco de trabajo, últimos cambios, riesgos abiertos y siguientes pasos;
3. hacer commit + push del handoff sin pedir confirmación adicional;
4. enviar también Telegram con:
   - URL pública del Consejo
   - versión visible
   - URL directa del `HANDOFF.md`
   - commit del handoff
5. responder con la URL pública del Consejo, la URL del handoff y el commit del handoff.

## Rutina de publicación

Al publicar una mejora:

1. actualizar la versión visible con formato `Admira v.AA.MM.DD.rN`;
2. commit + push a `main`;
3. verificar GitHub Pages con URL cache-busted (`?_v=<commit-o-timestamp>`);
4. enviar Telegram al chat `AdmiraXP` (`TELEGRAM_CHAT_ID=-1003841065210`) con URL pública cache-busted, versión visible y commit;
5. responder al usuario con la URL pública verificada, versión visible y commit.

El `HANDOFF.md` es preferible al diario para continuidad operativa rápida. El diario queda para cierre del día o sesiones largas.

## Peticiones directas del Arquitecto (Carlos)

Cuando Carlos (el Arquitecto) o un consejero te pida algo en la app de escritorio (Codex o Claude), anótalo al empezar con `tools/anotar-peticion-directa.mjs` y `--consejero` (el consejero del equipo o el de la conversación abierta; no hay jerarquía fija) y actualízalo al terminar. Si le pides tú algo a un consejero, anótalo igual. Queda en Com. DeepAgents (Arquitecto · tú y consejero · tú), con Carlos en CC, y el consejero recibe una copia. El script lee el token de máquina y nunca lo imprime. Instrucción completa: `AGENTS.md` y `fleet/PETICIONES-DIRECTAS-ARQUITECTO.md`.

## El Calendario de Win95 es el repositorio de trabajo (Carlos pt69u, 13-dic-2026)
Para retomar el trabajo de otro agente que se quedó sin cupo, lee el **contexto del Calendario** antes de tocar nada: `node tools/calendario-bitacora-anotar.mjs --contexto --dias 3` (o GET /api/win95/calendario/contexto con el token de máquina). Al terminar o al parar, **anota** lo hecho, el estado y el siguiente paso con `node tools/calendario-bitacora-anotar.mjs --titulo … --autor … --siguiente …`. `deploy.sh` ya anota solo cada publicación. Detalle: [docs/calendario-repositorio.md](docs/calendario-repositorio.md).
