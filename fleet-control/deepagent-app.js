'use strict';
/* Acciones del relay para los deepagents. LISTAS CERRADAS: el argumento NO entra en el comando, solo elige una entrada.
 *
 * «deepagentapp» (r233 · Carlos, 21-11-2026 20:34): cerrar o arrancar la app de escritorio de un deepagent en su Mac.
 *   arg = "<abrir|cerrar>:<claude|codex>"   (Neo y Morfeo → claude · Trinity y Oráculo → codex)
 *   La app de Codex puede ser Codex.app o ChatGPT.app: abrir prueba Codex y luego ChatGPT; cerrar cierra las dos.
 *   t1481 (Carlos, 1-dic-2026 20:41): abrir es `open -g` (en segundo plano, SIN robar el foco) y no hace nada si la app
 *   ya está abierta (ni siquiera el «reopen» que crearía una ventana).
 *
 * «deepagentcli» (t1481 · Carlos, 1-dic-2026 20:41): abre la CLI del deepagent (claude o codex) en una sesión tmux NUEVA
 *   y desacoplada, con nombre propio deepagent-<agente>-cli, en su directorio de trabajo. Sin ventana, sin foco.
 *   arg = "abrir:<neo|morfeo|trinity|oraculo>"
 *   Regla «un agente corre en un solo sitio»: si en ese Mac ya existe CUALQUIER sesión tmux con el nombre del agente
 *   (p. ej. «morfeo», «oraculo», «neo-encargos», «trinity») no crea nada ni toca esa sesión: responde «ya hay sesión».
 *   Nunca mata, reinicia, adjunta ni escribe en sesiones existentes. (La comprobación en OTROS equipos la hace
 *   admira.live antes de pedirla, con los latidos de /api/win95/equipos.)
 *   Directorio: ~/.fleet/deepagent-<agente>.dir (una línea) si existe; si no, el primero que exista de su lista; si no, ~.
 *   No abre Terminal: una ventana nueva podría caer en el monitor 1 del MacStudio o activarse; se mira con
 *   `tmux attach -t deepagent-<agente>-cli` cuando Carlos quiera. */
const PATH_MAC = 'export PATH="$HOME/.local/bin:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"; ';

const COMANDOS = {
  'abrir:claude': "if pgrep -xq Claude; then echo 'ya abierta: Claude (no se toca)'; else open -g -a Claude && echo 'abierta en segundo plano: Claude'; fi",
  'cerrar:claude': "if pgrep -xq Claude; then osascript -e 'quit app \"Claude\"' && echo 'cerrada: Claude'; else echo 'no estaba abierta: Claude'; fi",
  'abrir:codex': "if pgrep -xq Codex; then echo 'ya abierta: Codex (no se toca)'; elif pgrep -xq ChatGPT; then echo 'ya abierta: ChatGPT (no se toca)'; else (open -g -a Codex 2>/dev/null && echo 'abierta en segundo plano: Codex') || (open -g -a ChatGPT && echo 'abierta en segundo plano: ChatGPT'); fi",
  'cerrar:codex': "c=0; for a in Codex ChatGPT; do if pgrep -xq \"$a\"; then osascript -e \"quit app \\\"$a\\\"\" && echo \"cerrada: $a\"; c=1; fi; done; [ $c = 1 ] || echo 'no estaba abierta: Codex/ChatGPT'",
};
const APP_DE_AGENTE = { neo: 'claude', morfeo: 'claude', trinity: 'codex', oraculo: 'codex' };
const NOMBRE_AGENTE = { neo: 'Neo', morfeo: 'Morfeo', trinity: 'Trinity', oraculo: 'Oráculo' };
// Directorios de arranque conocidos (fleet/pulso-tokens.py r21) y, si no existen en ese Mac, uno genérico del motor.
const DIRS_AGENTE = {
  neo: ['$HOME/Claude/xpaceos-pub', '$HOME/Claude'],
  morfeo: ['$HOME/Claude'],
  trinity: ['$HOME/Documents/ChatGPT/Yokup.com', '$HOME/Documents/ChatGPT'],
  oraculo: ['$HOME/Documents/ChatGPT', '$HOME/Claude'],
};
// Nombres con los que aparece cada agente en tmux (sin tilde y con ella).
const PATRON_AGENTE = { neo: 'neo', morfeo: 'morfeo', trinity: 'trinity', oraculo: 'or(a|á)culo' };

function deepagentAppCommand(arg) {
  const k = String(arg == null ? '' : arg).trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(COMANDOS, k)) throw new Error('deepagentapp: solo abrir|cerrar de claude|codex');
  return COMANDOS[k];
}

function sesionCli(agente) { return 'deepagent-' + agente + '-cli'; }

function deepagentCliCommand(arg) {
  const k = String(arg == null ? '' : arg).trim().toLowerCase();
  const m = /^abrir:(neo|morfeo|trinity|oraculo)$/.exec(k);
  if (!m) throw new Error('deepagentcli: solo abrir:<neo|morfeo|trinity|oraculo>');
  const ag = m[1], bin = APP_DE_AGENTE[ag], nom = NOMBRE_AGENTE[ag], ses = sesionCli(ag);
  const dirs = DIRS_AGENTE[ag].map((d) => '"' + d + '"').join(' ');
  return PATH_MAC +
    'T=$(command -v tmux) || { echo "sin tmux en este Mac: no se abre la CLI de ' + nom + '"; exit 3; }; ' +
    'B=$(command -v ' + bin + ') || { echo "sin ' + bin + ' en este Mac: no se abre la CLI de ' + nom + '"; exit 4; }; ' +
    'Y=$("$T" ls -F "#S" 2>/dev/null | grep -Ei "(^|[^a-z])' + PATRON_AGENTE[ag] + '([^a-z]|$)" | tr "\\n" " "); ' +
    'if [ -n "$Y" ]; then echo "ya hay sesión de ' + nom + ' en este Mac: ${Y% } (no se abre otra ni se toca)"; exit 0; fi; ' +
    'D=""; F="$HOME/.fleet/deepagent-' + ag + '.dir"; [ -f "$F" ] && D=$(head -n1 "$F" | sed "s#^~#$HOME#"); ' +
    '[ -n "$D" ] && [ -d "$D" ] || { D="$HOME"; for c in ' + dirs + '; do [ -d "$c" ] && { D="$c"; break; }; done; }; ' +
    '"$T" new-session -d -s ' + ses + ' -c "$D" && "$T" send-keys -t ' + ses + ' "$B" Enter && ' +
    'echo "abierta: CLI de ' + nom + ' (' + bin + ') en tmux ' + ses + ' · $(printf %s "$D" | sed "s#^$HOME#~#") · mirar: tmux attach -t ' + ses + '"';
}

module.exports = { COMANDOS, APP_DE_AGENTE, NOMBRE_AGENTE, DIRS_AGENTE, deepagentAppCommand, deepagentCliCommand, sesionCli };
