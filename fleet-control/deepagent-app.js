'use strict';
/* Acciones del relay para los deepagents. LISTAS CERRADAS: el argumento NO entra en el comando, solo elige una entrada.
 *
 * «deepagentapp» (r233 · Carlos, 21-11-2026 20:34): cerrar o arrancar la app de escritorio de un deepagent en su Mac.
 *   arg = "<abrir|cerrar>:<claude|codex>"   (Neo y Morfeo → claude · Trinity y Oráculo → codex)
 *   La app de Codex puede ser Codex.app o ChatGPT.app: abrir prueba Codex y luego ChatGPT; cerrar cierra las dos.
 *   t1481 (Carlos, 1-dic-2026 20:41): abrir es `open -g` (en segundo plano, SIN robar el foco) y no hace nada si la app
 *   ya está abierta (ni siquiera el «reopen» que crearía una ventana).
 *
 * «deepagentcli»: conserva las sesiones del agente. Carlos, 20-dic-2026:
 *   abre Terminal visible solamente con consola propia desbloqueada y 120 s sin teclado/ratón.
 *   Con actividad o datos desconocidos conserva la CLI en segundo plano. No mueve ventanas,
 *   no mata sesiones ni cambia cuentas. La presencia en otros equipos se comprueba antes en Live.
 */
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

// Se ejecuta en el Mac destino, nunca se deduce la inactividad del navegador del remitente.
function cliVisiblePermitida(actividad) {
  return actividad?.onConsole === true && actividad?.locked === false &&
    Number.isFinite(actividad.idleSeconds) && actividad.idleSeconds >= 120;
}
function mostrarCliDestino(tmux, session, permiso = cliVisiblePermitida) {
  const { execFileSync } = require('node:child_process');
  const fs = require('node:fs');
  const run = (bin, args) => execFileSync(bin, args, { encoding: 'utf8', timeout: 5000, stdio: ['pipe', 'pipe', 'pipe'] });
  const actividad = () => {
    try {
      const hid = run('/usr/sbin/ioreg', ['-c', 'IOHIDSystem', '-d', '1']);
      const match = /"HIDIdleTime"\s*=\s*(\d+)/.exec(hid);
      const plist = run('/usr/sbin/ioreg', ['-a', '-n', 'Root', '-d', '1']);
      const users = JSON.parse(execFileSync('/usr/bin/plutil', ['-extract', 'IOConsoleUsers', 'json', '-o', '-', '-'], {
        input: plist, encoding: 'utf8', timeout: 5000, stdio: ['pipe', 'pipe', 'pipe']
      }));
      const locked = JSON.parse(execFileSync('/usr/bin/plutil', ['-extract', 'IOConsoleLocked', 'json', '-o', '-', '-'], {
        input: plist, encoding: 'utf8', timeout: 5000, stdio: ['pipe', 'pipe', 'pipe']
      }));
      const user = users.find(u => u.kCGSSessionUserIDKey === process.getuid() && u.kCGSSessionOnConsoleKey === true);
      return { idleSeconds: match ? Number(match[1]) / 1e9 : null,
        onConsole: !!user, locked };
    } catch { return {}; }
  };
  if (!permiso(actividad())) {
    console.log('CLI en segundo plano: equipo en uso, bloqueado o inactividad sin confirmar.'); return;
  }
  let dir;
  try {
    const attached = run(tmux, ['display-message', '-p', '-t', '=' + session, '#{session_attached}']).trim();
    if (attached !== '0') { console.log('La sesión ya tiene un cliente: no se abre otra ventana.'); return; }
    dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'admira-cli-'));
    fs.chmodSync(dir, 0o700);
    const file = require('node:path').join(dir, 'abrir.command');
    const quote = value => "'" + value.replace(/'/g, "'\\''") + "'";
    fs.writeFileSync(file, '#!/bin/sh\n/bin/rm -f -- "$0"\n/bin/rmdir -- ' + quote(dir) +
      '\nexec ' + quote(tmux) + ' attach-session -t ' + quote('=' + session) + '\n', { mode: 0o700 });
    // Volver a medir inmediatamente antes de abrir, por si alguien ha vuelto al teclado.
    if (!permiso(actividad())) { fs.rmSync(dir, { recursive: true }); console.log('Actividad detectada: CLI conservada en segundo plano.'); return; }
    run('/usr/bin/open', ['-a', 'Terminal', file]);
    console.log('Apertura de Terminal solicitada para ' + session + ' (equipo inactivo y desbloqueado).');
  } catch {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    console.log('No se pudo abrir Terminal; la sesión CLI se conserva.');
  }
}
function shellQuote(value) { return "'" + value.replace(/'/g, "'\\''") + "'"; }
function visibleCommand() {
  const program = '(' + mostrarCliDestino.toString() + ')(process.argv[1], process.argv[2], ' + cliVisiblePermitida.toString() + ')';
  return 'if command -v node >/dev/null 2>&1; then node -e ' + shellQuote(program) + ' "$T" "$S"; else echo "CLI en segundo plano: sin comprobación local de actividad"; fi';
}

function deepagentCliCommand(arg) {
  const k = String(arg == null ? '' : arg).trim().toLowerCase();
  const m = /^abrir:(neo|morfeo|trinity|oraculo)$/.exec(k);
  if (!m) throw new Error('deepagentcli: solo abrir:<neo|morfeo|trinity|oraculo>');
  const ag = m[1], bin = APP_DE_AGENTE[ag], nom = NOMBRE_AGENTE[ag], ses = sesionCli(ag);
  const dirs = DIRS_AGENTE[ag].map((d) => '"' + d + '"').join(' ');
  return PATH_MAC +
    'T=$(command -v tmux) || { echo "sin tmux en este Mac: no se abre la CLI de ' + nom + '"; exit 3; }; ' +
    'B=$(command -v ' + bin + ') || { echo "sin ' + bin + ' en este Mac: no se abre la CLI de ' + nom + '"; exit 4; }; ' +
    'Y=$("$T" ls -F "#S" 2>/dev/null | grep -Ei "(^|[^a-z])' + PATRON_AGENTE[ag] + '([^a-z]|$)"); ' +
    'if [ -n "$Y" ]; then C=$(printf "%s\\n" "$Y" | wc -l | tr -d " "); if [ "$C" -ne 1 ]; then echo "varias sesiones: no se elige ni se abre otra"; exit 0; fi; S="$Y"; ' + visibleCommand() + '; exit 0; fi; ' +
    'D=""; F="$HOME/.fleet/deepagent-' + ag + '.dir"; [ -f "$F" ] && D=$(head -n1 "$F" | sed "s#^~#$HOME#"); ' +
    '[ -n "$D" ] && [ -d "$D" ] || { D="$HOME"; for c in ' + dirs + '; do [ -d "$c" ] && { D="$c"; break; }; done; }; ' +
    '"$T" new-session -d -s ' + ses + ' -c "$D" /usr/bin/env "$B" || exit 5; S=' + ses + '; ' + visibleCommand() + '; ' +
    'echo "abierta: CLI de ' + nom + ' (' + bin + ') en tmux ' + ses + ' · $(printf %s "$D" | sed "s#^$HOME#~#") · mirar: tmux attach -t ' + ses + '"';
}

module.exports = { COMANDOS, APP_DE_AGENTE, NOMBRE_AGENTE, DIRS_AGENTE, deepagentAppCommand, deepagentCliCommand, sesionCli, cliVisiblePermitida, mostrarCliDestino };
