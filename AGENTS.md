# Instrucciones para los DeepAgents de este repo

## Peticiones directas del Arquitecto (Carlos)

Cuando Carlos (firmando como «el Arquitecto») te pida algo en la app de escritorio (Codex o Claude), no lo dejes solo en ese chat. Anótalo en tu carpeta de «Misiones a DeepAgents» en la Bandeja de admira.live/windows95:

1. Al empezar, registra la petición:
   `node tools/anotar-peticion-directa.mjs --agente <TuNombre> --maquina <EsteEquipo> --encargo "lo que te ha pedido" --estado "en curso"`
2. Al terminar, actualiza la misma entrada con el `id` que devolvió el comando:
   `node tools/anotar-peticion-directa.mjs --agente <TuNombre> --maquina <EsteEquipo> --id dir-… --estado hecho --resultado "resumen breve"`

El script lee el token de máquina de este equipo (`%LOCALAPPDATA%\\AdmiraNeXT\\fleet.token` en los AdmiraNeXT, `~/.config/admira/consumos-lecturas.token` o `COUNCIL_MACHINE_TOKEN`) y nunca lo imprime. No pongas secretos, IPs ni claves en el encargo ni en el resultado.

Carpetas: Trinity, Neo, Oráculo y Morfeo. Detalle en `fleet/PETICIONES-DIRECTAS-ARQUITECTO.md`.
