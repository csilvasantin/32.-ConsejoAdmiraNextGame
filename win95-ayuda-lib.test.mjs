import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fechaMadridDe, quienDe, novedadesDe, normalizarRelease, mergeReleases,
  selloOrden, actualDe, pintarAyuda, textoNovedades, cargarReleases,
} from './win95-ayuda-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');
const deploy = readFileSync(join(raiz, 'deploy.sh'), 'utf8');
const puerta = readFileSync(join(raiz, 'functions/_puerta.js'), 'utf8');

test('fechaMadridDe usa Europe/Madrid y también el sello', () => {
  assert.equal(fechaMadridDe({ deployedAt: '2026-11-30T08:38:20Z' }), '30-11-2026 09:38');
  assert.equal(fechaMadridDe({ version: 'v.29.11.2026.r379.20:29' }), '29-11-2026 20:29');
  assert.equal(fechaMadridDe({ version: 'v.29.11.2026.r379.2029' }), '29-11-2026 20:29');
});

test('quienDe y novedadesDe', () => {
  assert.equal(quienDe({ deployer: 'LucasGrokBot', machine: 'GrokBotBox' }), 'LucasGrokBot · GrokBotBox');
  assert.equal(quienDe({ signature: 'Elon · MacStudio' }), 'Elon · MacStudio');
  assert.deepEqual(novedadesDe({ novedades: ['A', '', 'B'] }), ['A', 'B']);
  assert.equal(textoNovedades(['Pegar imágenes']), '· Pegar imágenes');
});

test('mergeReleases: más completo gana, más reciente primero, sin duplicar sello', () => {
  const a = { version: 'v.30.11.2026.r384.09:38', deployedAt: '2026-11-30T08:38:20Z', deployer: 'LucasGrokBot', machine: 'GrokBotBox', novedades: ['Aviso del cron'] };
  const b = { version: 'v.29.11.2026.r379.20:29', deployedAt: '2026-11-29T19:29:00Z', quien: 'Elon', novedades: ['Pegar imágenes'] };
  const a2 = { version: 'v.30.11.2026.r384.09:38', deployer: 'LucasGrokBot' };
  const merged = mergeReleases([[a2, b], [a]]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].version, 'v.30.11.2026.r384.09:38');
  assert.deepEqual(merged[0].novedades, ['Aviso del cron']);
  assert.equal(merged[0].signature, 'LucasGrokBot · GrokBotBox');
  assert.ok(selloOrden('v.30.11.2026.r384.09:38') > selloOrden('v.29.11.2026.r379.20:29'));
});

test('actualDe y pintarAyuda', () => {
  const list = mergeReleases([[
    { version: 'v.30.11.2026.r384.09:38', deployedAt: '2026-11-30T08:38:20Z', novedades: ['Hoy'] },
    { version: 'v.29.11.2026.r379.20:29', deployedAt: '2026-11-29T19:29:00Z', novedades: ['Ayer'] },
  ]]);
  const vista = pintarAyuda(list, { version: 'v.30.11.2026.r384.09:38' });
  assert.equal(vista.actual.version, 'v.30.11.2026.r384.09:38');
  assert.equal(vista.historial.length, 1);
  assert.equal(vista.historial[0].version, 'v.29.11.2026.r379.20:29');
  assert.equal(actualDe(list, 'v.29.11.2026.r379.20:29').novedades[0], 'Ayer');
});

test('cargarReleases mezcla seed, vivo y version.json', async () => {
  const seed = [{ version: 'v.29.11.2026.r379.20:29', deployedAt: '2026-11-29T19:29:00Z', quien: 'Elon', novedades: ['Pegar imágenes'] }];
  const f = async (url) => {
    if (String(url).includes('version.json')) {
      return { ok: true, json: async () => ({ version: 'v.30.11.2026.r384.09:38', deployedAt: '2026-11-30T08:38:20Z', deployer: 'LucasGrokBot', machine: 'GrokBotBox', novedades: ['Aviso del cron'] }) };
    }
    return { ok: true, json: async () => ({ releases: seed }) };
  };
  const r = await cargarReleases(f, { seed: [] });
  assert.equal(r.vista.actual.version, 'v.30.11.2026.r384.09:38');
  assert.equal(r.releases.length, 2);
});

test('Ayuda abre ventana Win95 (no solo Netscape) y deploy.sh extiende releases.json', () => {
  assert.match(html, /id="helpw"/);
  assert.match(html, /function openHelp\(/);
  assert.match(html, /win95-ayuda-lib\.mjs/);
  assert.doesNotMatch(html.replace(/function openHelp\([^]*?\n\}/, ''), /function openHelp\(/);
  const open = html.match(/function openHelp\(\)\{[\s\S]*?\n\}/);
  assert.ok(open, 'openHelp');
  assert.match(open[0], /helpw/);
  assert.doesNotMatch(open[0], /brNavegar/);
  assert.match(deploy, /win95-releases-append/);
  assert.match(deploy, /releases\.json/);
  assert.match(puerta, /\/releases\.json/);
});

test('la Ayuda vive en su propio script y recarga la librería si aún no está', () => {
  assert.match(html, /import \* as Win95Ayuda from '\/win95-ayuda-lib\.mjs\?v=20261201-r429-ayuda'/);
  assert.match(html, /import\('\/win95-ayuda-lib\.mjs\?v=20261201-r429-ayuda'\)/);
  const ayudaBlock = html.split('import * as Win95Ayuda')[1].split('</script>')[0];
  assert.doesNotMatch(ayudaBlock, /Win95Snap|Win95IdeasUI/, 'Snap e Ideas no pueden tumbar la Ayuda');
  assert.match(html, /win95-ayuda-ready/);
});
