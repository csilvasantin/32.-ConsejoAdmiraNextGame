# Peticiones directas del Arquitecto

Carlos (el Arquitecto) puede encargar trabajo a un DeepAgent en su app de escritorio (Codex o Claude), no solo con «Nuevo mensaje» de la Bandeja. Esas peticiones se anotan en la carpeta de ese DeepAgent dentro de «Misiones a DeepAgents» (Correo Admira / Win95) y se marcan como «petición directa del Arquitecto».

## Cómo anotarla

```text
node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
  --encargo "Lo que el Arquitecto acaba de pedir" --estado "en curso" --consejero Jobs
```

Al terminar, con el `id` que devolvió el alta:

```text
node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
  --id dir-… --estado hecho --resultado "Resumen breve de lo hecho"
```

El script funciona en Windows y en Mac. Lee el token de máquina del propio equipo (en los AdmiraNeXT, `%LOCALAPPDATA%\\AdmiraNeXT\\fleet.token`, el mismo del aviso de encendido) y nunca lo imprime.

Equivalente curl (no hagas `echo` del token):

```bash
TOK=$(cat "${LOCALAPPDATA:-$HOME/AppData/Local}/AdmiraNeXT/fleet.token" 2>/dev/null || cat "$HOME/.config/admira/consumos-lecturas.token")
curl -sS -X POST https://www.admira.live/api/win95/misiones/directa \
  -H "content-type: application/json" -H "X-Council-Token: $TOK" \
  -d '{"agente":"Trinity","maquina":"AdmiraNeXT01","origen":"app de escritorio","de":"Arquitecto","encargo":"…","estado":"en curso"}'
```

Con `--consejero Jobs` (o Elon, Huang, etc., el de la conversación, sin jerarquía fija) la petición aparece también en la subcarpeta «Jobs · Trinity» de Com. DeepAgents y se envía una copia al consejero para que se entere. Carlos queda siempre en CC.

POST /api/win95/misiones/directa exige sesión de persona, el token de Consejo o el token de flota (`X-Council-Token` o `Authorization: Bearer`). Nada es público.

## Encargos oficiales de un consejero (encargo #8107/#8135, 4-dic-2026)

Si un consejero te manda un encargo por `agente_encargar` (tiene número del bot-inbox), **no** abras una
petición directa: sale como CLI (`[entrega] … modo=cli`, lo sella el MCP) y se cierra en el mismo número:

    node tools/anotar-peticion-directa.mjs --agente Neo --maquina MacStudio \
      --encargo-id 8135 --estado hecho --resultado "Resumen breve de lo hecho"

Lo de Carlos (Arquitecto) desde la app de escritorio sigue como petición directa «Arquitecto · Desktop App».
