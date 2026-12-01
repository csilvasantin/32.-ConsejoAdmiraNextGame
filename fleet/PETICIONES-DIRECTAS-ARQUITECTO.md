# Peticiones directas del Arquitecto

Carlos (el Arquitecto) puede encargar trabajo a un DeepAgent en su app de escritorio (Codex o Claude), no solo con «Nuevo mensaje» de la Bandeja. Esas peticiones se anotan en la carpeta de ese DeepAgent dentro de «Misiones a DeepAgents» (Correo Admira / Win95) y se marcan como «petición directa del Arquitecto».

## Cómo anotarla

```text
node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
  --encargo "Lo que el Arquitecto acaba de pedir" --estado "en curso"
```

Al terminar, con el `id` que devolvió el alta:

```text
node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
  --id dir-… --estado hecho --resultado "Resumen breve de lo hecho"
```

El script funciona en Windows y en Mac. Lee el token de máquina del propio equipo y nunca lo imprime.

Equivalente curl (no hagas `echo` del token):

```bash
TOK=$(cat "$HOME/.config/admira/consumos-lecturas.token")
curl -sS -X POST https://www.admira.live/api/win95/misiones/directa \
  -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"agente":"Trinity","maquina":"AdmiraNeXT01","origen":"app de escritorio","de":"Arquitecto","encargo":"…","estado":"en curso"}'
```

POST /api/win95/misiones/directa exige sesión de persona o el token de máquina (`X-Council-Token`). Nada es público.
