# Conexión Mira → Smith desde AdmiraNeXT03 (Carlos t499u, 3-dic-2026)

Regla: cuando Mira le encargue algo a **Smith** (Grok CLI, equipo de Jobs), se abre su **CLI** en la mitad inferior del
**columna derecha** (el tercio derecho de la pantalla) de la ultrawide del **AdmiraNeXT03** para que se vea el encargo, y todo queda
registrado en **Win95** (admira.live/windows95 → Correo Admira → Misiones a DeepAgents → Smith).

## Invocación (en el 03)
```
powershell -NoProfile -ExecutionPolicy Bypass -File C:\ProgramData\AdmiraNeXT\encargo-smith.ps1 -Titular "Titular corto" -Encargo "Texto del encargo"
powershell ... encargo-smith.ps1 -Prueba          # encargo mínimo e inocuo («responde OK con la hora»)
powershell ... encargo-smith.ps1 -SoloVentana     # solo abre/recoloca la CLI de Smith
powershell ... encargo-smith.ps1 -Estado          # enlace, ventana, player, token (no toca nada)
```
Última línea de salida = JSON (`ok`, `id`, `estado`, `inicio`, `win95`, `ventana`, `respuesta`).

## Piezas
- `ops/admiranext03/encargo-smith.ps1` (→ `C:\ProgramData\AdmiraNeXT\`): registra el encargo (POST `/api/win95/misiones/directa`
  con el token de flota del equipo, agente `smith`, equipo `AdmiraNeXT03`, origen «CLI de Smith (subSmith)…», hora de inicio
  en Madrid), abre/reutiliza la ventana, entrega el encargo, espera la respuesta y cierra el registro (hecho/bloqueado)
  con la respuesta saneada (sin claves, correos ni IP).
- `ops/admiranext03/smith-visor.ps1`: terminal de solo lectura (Windows Terminal → `ssh … ver` → `tmux attach -r -t smith-win95`).
- `ops/admiranext03/smith-mbp16/` (→ `~/.fleet/` del MacBookPro16): `smith-gate.sh` (puerta SSH restringida: solo `ver`,
  `encargo <id>`, `estado <id>`) y `smith-win95.sh` (sesión tmux `smith-win95` con `grok -p` vía `grok-go.sh`, cola `~/.fleet/smith-encargos/`).
- Clave SSH dedicada del 03: `%LOCALAPPDATA%\AdmiraNeXT\smith\id_ed25519` (solo ese usuario); en el MBP16 va en
  `authorized_keys` como `restrict,pty,command="…/smith-gate.sh"`: sin shell, sin reenvíos, solo los tres verbos.

## Dónde corre Smith
Grok CLI en el **MacBookPro16** (equipo de casa de Smith en `CASA_AGENTE`). La sesión `smith` clásica del MBP16 es un espejo de
`smith@grokbotbox` y Smith está en modo ahorro (`~/.config/admiranext/relajados`); por eso los encargos desde el 03 usan su
propia sesión `smith-win95` y no pasan por la bandeja bot-inbox. El 03 solo lo muestra y lo registra.

## Layout
Ultrawide 3840×1080 (área de trabajo 3840×1032), reparto 25/50/25 del modo trabajo: Grok Bot x=0 (960 px), Chrome x=960
(1920 px), y la columna derecha x=2880 (960 px) partida en dos: **Codex arriba** (y=0, 960×516) y **la CLI de Smith abajo**
(x=2880, y=516, 960×516). Sin solapes (t500u, 3-dic-2026; antes la CLI iba en x=2560, 1280 px, y tapaba la mitad de Codex y parte de Chrome).
`admiranext-modo.ps1 -Modo trabajo` también recoloca la CLI si está abierta.
Se coloca con `SetWindowPos` + `SWP_NOACTIVATE`, se sube por encima sin activarla (topmost y de vuelta a normal), devuelve el foco
a la ventana anterior, se mantiene a la vista mientras espera la respuesta, no toca el ratón y no abre nada si el player
(Admira / Admira Signage / Chrome del show) está visible. Si luego Carlos activa otra ventana, esa vuelve a taparla (comportamiento normal de Windows);
`encargo-smith.ps1 -SoloVentana` la vuelve a subir.

## Huecos conocidos
- Smith no pasa por el vigilante de bot-inbox: sus encargos de Mira no cuentan en consumos/highscore (solo en Win95).
- La carpeta «Arquitecto · Smith» de Com. DeepAgents no existe; la anotación sale en Misiones a DeepAgents → Smith.
- Si la ventana del player está visible, no se abre la CLI (se avisa en el JSON).
- La sesión `smith-win95` y la clave SSH no arrancan solas tras reiniciar el MBP16: la puerta la levanta al primer `ver`/`encargo`.
- Smith ejecuta con `grok -p` (un turno, máx. 4 turnos de agente), no con la TUI interactiva.
