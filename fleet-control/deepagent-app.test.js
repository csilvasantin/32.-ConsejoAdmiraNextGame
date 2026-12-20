'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { cliVisiblePermitida, mostrarCliDestino, deepagentCliCommand } = require('./deepagent-app');

test('Terminal solo con consola propia, desbloqueada y al menos 120 segundos inactiva', () => {
  const ok = { onConsole: true, locked: false, idleSeconds: 120 };
  assert.equal(cliVisiblePermitida(ok), true);
  for (const bad of [{}, { ...ok, idleSeconds: 119 }, { ...ok, idleSeconds: NaN },
    { ...ok, idleSeconds: null }, { ...ok, onConsole: false }, { ...ok, locked: true },
    { ...ok, locked: undefined }]) assert.equal(cliVisiblePermitida(bad), false);
});
function simulate({ idle = [121,121], locked = false, uid = 501, attached = '0', fail = '', } = {}) {
  const calls = [], writes = [], logs = [];
  const fs = {
    mkdtempSync: () => '/tmp/test-cli', chmodSync() {},
    writeFileSync: (...args) => writes.push(args), rmSync: (...args) => calls.push(['cleanup',args]),
  };
  const execute = (bin, args) => {
    calls.push([bin,args]);
    if (bin === fail) throw Error('unavailable');
    if (bin === '/usr/sbin/ioreg') return args.includes('IOHIDSystem') ? '"HIDIdleTime" = ' + idle.shift() * 1e9 : '<plist/>';
    if (bin === '/usr/bin/plutil' && args.includes('IOConsoleLocked')) return JSON.stringify(locked);
    if (bin === '/usr/bin/plutil') return JSON.stringify([{kCGSSessionUserIDKey:uid,kCGSSessionOnConsoleKey:true,CGSSessionScreenIsLocked:locked}]);
    if (bin === '/mock/tmux') return attached;
    return '';
  };
  const requireFake = name => name === 'node:child_process' ? { execFileSync: execute } : name === 'node:fs' ? fs : require(name);
  vm.runInNewContext('(' + mostrarCliDestino.toString() + ')("/mock/tmux", "deepagent-oraculo-cli", ' + cliVisiblePermitida.toString() + ')', {
    require: requireFake, process: { getuid: () => 501 }, console: { log: t => logs.push(t) },
  });
  return { calls, writes, logs, opened: calls.some(([bin]) => bin === '/usr/bin/open') };
}
test('Mac inactivo: solicita Terminal con archivo privado y adjunta la sesión exacta', () => {
  const result = simulate();
  assert.equal(result.opened,true);
  const [file,script,options] = result.writes[0];
  assert.equal(options.mode,0o700);
  assert.match(script,/attach-session -t '=deepagent-oraculo-cli'/);
  assert.match(script,/rm -f -- "\$0"/);
  assert.deepEqual(Array.from(result.calls.find(([bin]) => bin === '/usr/bin/open')[1]),['-a','Terminal',file]);
});
test('No abre Terminal con actividad, bloqueo, otro usuario, error o cliente conectado', () => {
  for (const scenario of [{idle:[12]}, {locked:true}, {locked:undefined,uid:502}, {uid:502},
    {attached:'1'}, {attached:''}, {fail:'/usr/sbin/ioreg'}, {fail:'/usr/bin/plutil'}])
    assert.equal(simulate(scenario).opened,false,JSON.stringify(scenario));
});
test('Si vuelve alguien al teclado entre la comprobación y la apertura, limpia sin abrir', () => {
  const result = simulate({idle:[121,0]});
  assert.equal(result.opened,false);
  assert.ok(result.calls.some(([bin]) => bin === 'cleanup'));
});
test('Comandos cerrados, shell válida y ninguna escritura o destrucción de sesiones existentes', () => {
  for (const agent of ['neo','morfeo','trinity','oraculo']) {
    const command = deepagentCliCommand('abrir:'+agent);
    execFileSync('/bin/sh',['-n'],{input:command});
    assert.doesNotMatch(command,/send-keys|kill-session|kill-server|osascript/);
  }
  for (const arg of ['abrir:neo; touch /tmp/bad','abrir:claude','cerrar:neo',null])
    assert.throws(() => deepagentCliCommand(arg));
});

test('Reutiliza exactamente una sesión también bajo zsh, sin expansión de palabras', () => {
  const command = deepagentCliCommand('abrir:oraculo');
  const start = command.indexOf('if [ -n "$Y" ]');
  const end = command.indexOf('D="";', start);
  const selection = command.slice(start,end).replace(/if command -v node[\s\S]*?; fi;/, 'printf "SESION=<%s>" "$S";');
  for (const shell of ['/bin/sh', ...(process.platform === 'darwin' ? ['/bin/zsh'] : [])]) {
    const one = execFileSync(shell,['-c',selection],{env:{...process.env,Y:'oraculo trabajos'},encoding:'utf8'});
    assert.equal(one,'SESION=<oraculo trabajos>');
    const many = execFileSync(shell,['-c',selection],{env:{...process.env,Y:'oraculo\noraculo-extra'},encoding:'utf8'});
    assert.match(many,/varias sesiones/);
    assert.doesNotMatch(many,/SESION=/);
  }
});
