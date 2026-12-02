import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseRunCommand, parseCrtCommand, applyCrtCommand, HELP_TEXT, CRT_RUN_HIDDEN,
} from './win95-experto-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(join(raiz, rel), 'utf8');
const html = src('windows95/index.html');
const js = src('assets/win95-crt.js');
const css = src('assets/win95-crt.css');

function fakeApi(state) {
  return {
    isOn: (f) => !!state[f],
    set: (f, on) => { state[f] = !!on; },
  };
}

test('el logo nuevo de Winamp está referenciado y el archivo existe con transparencia', () => {
  const amp = join(raiz, 'windows95/icons/amp.png');
  const badge = join(raiz, 'windows95/icons/amp-badge.png');
  const logo = join(raiz, 'windows95/icons/amp-logo.png');
  assert.ok(existsSync(amp), 'falta windows95/icons/amp.png');
  assert.ok(existsSync(badge), 'falta windows95/icons/amp-badge.png');
  assert.ok(existsSync(logo), 'falta windows95/icons/amp-logo.png');
  assert.match(html, /amp:'icons\/amp\.png/);
  assert.match(html, /icons\/amp-badge\.png/);
  assert.match(html, /class="alogo"/);
  assert.doesNotMatch(html, /class="alogo"[^>]*>W</);
  assert.match(html, /image-rendering:'\+render\+/);

  const buf = readFileSync(amp);
  assert.equal(buf.slice(0, 8).toString('binary'), '\x89PNG\r\n\x1a\n');
  // IHDR + color type 6 (RGBA) somewhere in the first chunks is typical;
  // also require a tRNS or actual 8-bit RGBA: look for IHDR color type byte.
  const ihdr = buf.indexOf(Buffer.from('IHDR'));
  assert.ok(ihdr >= 0, 'PNG sin IHDR');
  // After 'IHDR' come width(4), height(4), bitDepth(1), colorType(1). 6 = RGBA.
  const ct = buf[ihdr + 13];
  assert.equal(ct, 6, 'amp.png debe ser RGBA (color type 6)');
  assert.ok(buf.length > 8 * 1024, 'el logo nuevo no puede ser el icono pixel 32×32 antiguo');
});

test('las 4 cajas cuadradas Monitor/Computer/Extended/Entrelazado ya no se muestran', () => {
  assert.doesNotMatch(js, /mon\.id = "crt-monitor-toggle"/);
  assert.doesNotMatch(js, /comp\.id = "crt-computer-toggle"/);
  assert.doesNotMatch(js, /ext\.id = "crt-extended-toggle"/);
  assert.doesNotMatch(js, /ent\.id = "crt-entrelazado-toggle"/);
  assert.doesNotMatch(js, /ui\.appendChild\(mon\)/);
  assert.doesNotMatch(js, /ui\.appendChild\(comp\)/);
  assert.doesNotMatch(js, /ui\.appendChild\(ext\)/);
  assert.doesNotMatch(js, /ui\.appendChild\(ent\)/);
  assert.doesNotMatch(html, /id="crt-monitor-toggle"/);
  assert.doesNotMatch(html, /id="crt-computer-toggle"/);
  assert.doesNotMatch(html, /id="crt-extended-toggle"/);
  assert.doesNotMatch(html, /id="crt-entrelazado-toggle"/);
  assert.match(css, /#crt-monitor-toggle/);
  assert.match(css, /#crt-computer-toggle/);
  assert.match(css, /#crt-extended-toggle/);
  assert.match(css, /#crt-entrelazado-toggle/);
  assert.match(css, /display:\s*none\s*!important/);
  // La lógica real se conserva.
  assert.match(js, /function aplicar\(/);
  assert.match(js, /function aplicarExtended\(/);
  assert.match(js, /function aplicarEntrelazado\(/);
  assert.match(js, /function apagarEquipo\(/);
  assert.match(js, /win95CrtSet/);
  assert.match(js, /win95ExtendedSet/);
  assert.match(js, /win95EntrelazadoSet/);
  assert.match(js, /win95ComputerSet/);
});

test('Ejecutar explica los 9 asistentes y mantiene la etiqueta Ejecutar: en lugar de Abrir:', () => {
  assert.match(html, /asistente de Admira/);
  assert.match(html, /Por defecto no sale ninguno/);
  assert.match(html, /<b>admirito<\/b> — Admirito, anfitrión de las demos/);
  assert.match(html, /<b>luna<\/b> — Luna, anfitriona web más humana/);
  assert.match(html, /<b>asistente neo<\/b> — Neo, MetaHuman/);
  assert.match(html, /<b>bugito<\/b> — Bugito, rompe un player virtual/);
  assert.match(html, /<b>arquitecto<\/b> — El Arquitecto, crea y reforma Xpacios/);
  assert.match(html, /<b>creativo<\/b> — El Creativo, ideas y piezas/);
  assert.match(html, /<b>comercial<\/b> — El Comercial, cierra la conversación/);
  assert.match(html, /<b>angelito<\/b> — Angelito, el contrapunto bueno de Bugito/);
  assert.match(html, /<b>supervisor<\/b> — El Supervisor, vigila y abre incidencias/);
  assert.match(html, /<b>asistentes<\/b> — abre la lista para elegir/);
  assert.match(html, /<b>asistente cerrar<\/b> — oculta el asistente/);
  assert.match(html, /Otros: <b>demo<\/b>, <b>matrix<\/b>, <b>deus<\/b>, <b>win95<\/b>, <b>ayuda<\/b>/);
  assert.doesNotMatch(html, /Ejecuta <b>Computer<\/b> o <b>Entrelazado<\/b>\./);
  assert.doesNotMatch(html, /Ejecuta <b>Monitor<\/b>, <b>Computer<\/b>, <b>Extended<\/b> o <b>Entrelazado<\/b>\./);
  assert.match(html, /<span class="run-open-lbl"><u>E<\/u>jecutar:<\/span>/);
  assert.doesNotMatch(html, /<u>A<\/u>brir:/);
});

test('ejecutar computer y entrelazado invierte el estado actual; monitor y extended ya no salen en Ejecutar', () => {
  const defaults = { monitor: true, computer: true, extended: false, entrelazado: true };
  const variants = {
    computer: ['computer', '/computer', 'Computer'],
    entrelazado: ['entrelazado', '/Entrelazado', 'ENTRELazado'],
  };
  for (const hidden of CRT_RUN_HIDDEN) {
    for (const raw of [hidden, '/' + hidden, hidden.toUpperCase(), hidden + ' on', hidden + ' off']) {
      const parsed = parseRunCommand(raw);
      assert.equal(parsed.ok, false, raw);
      assert.equal(parsed.action, 'unknown', raw);
      assert.match(parsed.message, /Configuración → Pantalla/, raw);
      assert.equal(parsed.feature, hidden, raw);
    }
    // La API de Configuración (parseCrtCommand sin fromRun) sigue aplicando el mismo efecto.
    const state = { ...defaults };
    const parsed = parseCrtCommand(hidden, hidden);
    assert.equal(parsed.ok, true, hidden);
    assert.equal(parsed.action, 'crt', hidden);
    const before = state[hidden];
    const out = applyCrtCommand(parsed, fakeApi(state));
    assert.equal(state[hidden], !before, hidden);
    assert.equal(out.ok, true, hidden);
  }

  for (const [feature, raws] of Object.entries(variants)) {
    for (const raw of raws) {
      const parsed = parseRunCommand(raw);
      assert.equal(parsed.ok, true, raw);
      assert.equal(parsed.action, 'crt', raw);
      assert.equal(parsed.feature, feature, raw);
      assert.equal(parsed.mode, 'toggle', raw);
      const state = { ...defaults };
      const before = state[feature];
      const out = applyCrtCommand(parsed, fakeApi(state));
      assert.equal(out.ok, true, raw);
      assert.equal(state[feature], !before, raw + ' debe invertir');
      assert.equal(out.on, !before, raw);
      assert.match(out.message, new RegExp('^(Monitor|Computer|Extended|Entrelazado): (ON|OFF)$'), raw);
      assert.equal(out.message.endsWith(out.on ? 'ON' : 'OFF'), true, raw);
    }
    // Segundo toggle devuelve al original
    const state = { ...defaults };
    applyCrtCommand(parseRunCommand(feature), fakeApi(state));
    applyCrtCommand(parseRunCommand(feature), fakeApi(state));
    assert.equal(state[feature], defaults[feature], feature + ' ida y vuelta');
  }
});

test('computer/entrelazado on-off desde Ejecutar; monitor/extended solo vía parseCrtCommand; ayuda los sitúa en Configuración', () => {
  const state = { monitor: true, computer: true, extended: false, entrelazado: true };
  const api = fakeApi(state);
  let out = applyCrtCommand(parseCrtCommand('monitor off'), api);
  assert.equal(state.monitor, false);
  assert.equal(out.message, 'Monitor: OFF');
  out = applyCrtCommand(parseCrtCommand('monitor on'), api);
  assert.equal(state.monitor, true);
  assert.equal(out.message, 'Monitor: ON');
  out = applyCrtCommand(parseCrtCommand('extended on'), api);
  assert.equal(state.extended, true);
  assert.equal(out.message, 'Extended: ON');
  out = applyCrtCommand(parseRunCommand('entrelazado off'), api);
  assert.equal(state.entrelazado, false);
  assert.equal(out.message, 'Entrelazado: OFF');
  out = applyCrtCommand(parseRunCommand('computer off'), api);
  assert.equal(state.computer, false);
  assert.equal(out.message, 'Computer: OFF');

  assert.match(HELP_TEXT, /PANTALLA \(alternan ON\/OFF\)/);
  assert.doesNotMatch(HELP_TEXT, /^\s+monitor\b/m);
  assert.match(HELP_TEXT, /^\s+computer\b/m);
  assert.doesNotMatch(HELP_TEXT, /^\s+extended\b/m);
  assert.match(HELP_TEXT, /^\s+entrelazado\b/m);
  assert.match(HELP_TEXT, /Inicio → Configuración → Pantalla/);
  const help = parseRunCommand('ayuda');
  assert.equal(help.action, 'help');
  assert.match(help.text, /Configuración → Pantalla/);
  assert.match(help.text, /entrelazado/);
  assert.doesNotMatch(help.text, /^\s+monitor\b/m);
});

test('index.html despacha los toggles de Ejecutar a la lógica real de win95-crt.js', () => {
  assert.match(html, /r\.action==='crt'/);
  assert.match(html, /function crtRuntime\(/);
  assert.match(html, /win95CrtSet/);
  assert.match(html, /win95ExtendedSet/);
  assert.match(html, /win95EntrelazadoSet/);
  assert.match(html, /win95ComputerSet/);
  assert.match(html, /applyCrtCommand/);
  assert.match(html, /fb\.classList\.add\('run-ok'\)/);
  assert.match(js, /window\.win95ComputerSet/);
  assert.match(js, /window\.win95ComputerOn/);
  assert.match(js, /function encenderEquipo\(/);
});
