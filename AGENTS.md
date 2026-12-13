# Instrucciones para los DeepAgents de este repo

## Peticiones directas del Arquitecto (Carlos)

Cuando Carlos (firmando como «el Arquitecto») te pida algo en la app de escritorio (Codex o Claude), no lo dejes solo en ese chat. Anótalo en tu carpeta de «Misiones a DeepAgents» en la Bandeja de admira.live/windows95:

1. Al empezar, registra la petición, con el consejero del equipo en copia (el que te la ha pedido, o el de la conversación abierta; no hay una jerarquía fija):
   `node tools/anotar-peticion-directa.mjs --agente <TuNombre> --maquina <EsteEquipo> --encargo "lo que te ha pedido" --estado "en curso" --consejero Jobs`
2. Al terminar, actualiza la misma entrada con el `id` que devolvió el comando:
   `node tools/anotar-peticion-directa.mjs --agente <TuNombre> --maquina <EsteEquipo> --id dir-… --estado hecho --resultado "resumen breve"`

Si eres tú quien pide algo a un consejero, anótalo igual (con `--consejero` de ese consejero) para que quede en la misma carpeta de pareja.

Eso aparece en Com. DeepAgents, en «Arquitecto · tú» y en «ese consejero · tú», con Carlos en CC, y se envía una copia al consejero para que se entere. El script lee el token de máquina de este equipo (`%LOCALAPPDATA%\\AdmiraNeXT\\fleet.token` en los AdmiraNeXT, `~/.config/admira/consumos-lecturas.token` o `COUNCIL_MACHINE_TOKEN`) y nunca lo imprime. No pongas secretos, IPs ni claves en el encargo ni en el resultado.

Carpetas: Trinity, Neo, Oráculo y Morfeo. Detalle en `fleet/PETICIONES-DIRECTAS-ARQUITECTO.md`.

## El Calendario de Win95 es el repositorio de trabajo (Carlos pt69u, 13-dic-2026)
Para retomar el trabajo de otro agente que se quedó sin cupo, lee el **contexto del Calendario** antes de tocar nada: `node tools/calendario-bitacora-anotar.mjs --contexto --dias 3` (o GET /api/win95/calendario/contexto con el token de máquina). Al terminar o al parar, **anota** lo hecho, el estado y el siguiente paso con `node tools/calendario-bitacora-anotar.mjs --titulo … --autor … --siguiente …`. `deploy.sh` ya anota solo cada publicación. Detalle: [docs/calendario-repositorio.md](docs/calendario-repositorio.md).
