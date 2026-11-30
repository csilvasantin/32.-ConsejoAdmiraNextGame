import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Ronda 23 (#8014): el icono del contador se queda en la bandeja con la próxima misión que saldrá sola.
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const pick = (n) => html.match(new RegExp('function ' + n + '\\([\\s\\S]*?\\n}\\n'))[0];
const cuenta = html.match(/function cuentaAtras\(ms\)\{.*\}\n/)[0];
const corto = html.match(/function tituloCorto95\(s\)\{.*\}\n/)[0];
const { cntProxima, cntProxTitulo } = new Function(cuenta + corto + pick('cntProxima') + pick('cntProxTitulo') + '\nreturn {cntProxima,cntProxTitulo};')();

const T = Date.parse('2026-11-30T15:50:00Z');
const ag = (para, agente, tanda) => ({ para, agente, tanda });
const agentes = [
  ag('trinity-macstudio', 'Trinity', { estado: 'abierta', vence: T + 10 * 60e3, horaVence: '17:00', primera: 'Mejora del AMP' }),
  ag('morfeo-macmini', 'Morfeo', { estado: 'abierta', vence: T + 5 * 60e3 + 30e3, horaVence: '16:45', primera: 'Ronda de interfaz 24 de la Bandeja de Win95 con un título muy largo' }),
  ag('neo-macstudio', 'Neo', { estado: 'abierta', vence: T + 60e3, horaVence: '16:51', primera: 'x', pausa: true }),
  ag('oraculo-macmini', 'Oráculo', null),
];

test('#8014: elige la tanda abierta que vence antes, sin pausadas ni vacías', () => {
  const p = cntProxima(agentes, T);
  assert.equal(p.para, 'morfeo-macmini');
  assert.equal(p.horaVence, '16:45');
  assert.equal(cntProxima([], T), null);
  assert.equal(cntProxima([ag('a', 'A', { estado: 'lanzada', vence: T + 1 })], T), null);
  assert.equal(cntProxima([ag('a', 'A', { estado: 'abierta', vence: T - 10 * 60e3 })], T), null);
});

test('#8014: el title cuenta atrás y recorta el título', () => {
  const t = cntProxTitulo(cntProxima(agentes, T), T, false);
  assert.match(t, /^Próxima misión sola: Morfeo a las 16:45 \(dentro de 05:30\) · «Ronda de interfaz 24 de la Bandeja de W…» · clic para elegir tú$/);
  assert.match(cntProxTitulo({ agente: 'Neo', vence: T - 1, horaVence: '16:50', primera: '' }, T, false), /\(saliendo ahora\) · clic para elegir tú$/);
  assert.equal(cntProxTitulo(null, T, false), '');
  assert.match(cntProxTitulo(null, T, true), /^Contador en pausa/);
});

test('#8014: la bandeja guarda los agentes del GET y el clic abre el compositor con ese DeepAgent', () => {
  assert.match(html, /CNT\.agentes=Array\.isArray\(j\.agentes\)\?j\.agentes:\[\]/);
  assert.match(html, /if\(!a\|\|!a\.visible\)\{ el\.className=''; el\.hidden=true; cntProxPintar\(\); return; \}/);
  assert.match(html, /ico\.addEventListener\('pointerenter',cntProxPintar\)/);
  assert.match(html, /sel\.value=CNT\.prox\.para/);
  assert.match(html, /<svg class="ico-prox"/);
  assert.match(html, /#trayCnt\.prox \.ico-prox\{display:block\}/);
});
