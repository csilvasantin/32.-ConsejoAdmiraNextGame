import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diaDeIdeas, ideasDelDia, etiquetaDia } from './demo-consejo-lib.mjs';
import { ultimasPorConsejero } from './ideas-consejeros-lib.mjs';
import { DEMOS } from './win95-demos-lib.mjs';
import { esPublico } from './functions/_puerta.js';
import { onRequestGet } from './functions/api/consejo/ideas-consejeros.js';

const leer = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('Demo Consejo: registrada en Inicio › Documentos › Demos, con icono propio y ventana maximizada', () => {
  const d = DEMOS.find((x) => x.id === 'consejo');
  assert.ok(d);
  assert.equal(d.label, 'Consejo');
  assert.equal(d.url, '/windows95/demo-consejo.html');
  assert.equal(d.ico, 'demoConsejo');
  assert.equal(DEMOS.filter((x) => x.ico === 'demoConsejo').length, 1);
  const w = leer('./windows95/index.html');
  assert.match(w, /^\s*demoConsejo:SV\(/m);
  assert.match(w, /d\.id==='consejo'\)\{ openDemoConsejo\(\); return; \}/);
  assert.match(w, /function openDemoConsejo\(\)[\s\S]*?winMaximize\(el\)/);
  assert.match(w, /key==='democonsejowin'\) pararDemoConsejo\(\)/);
});

test('Demo Consejo: solo las ideas de la última noche en hora de Madrid, Actuales y después Leyendas', () => {
  const semilla = ultimasPorConsejero({ v: 1, ideas: [] });
  // La tanda #3292–#3301 quedó como ideas del 29-dic-2026 (campo «dia», Carlos 30-dic-2026 10:35).
  const hoy = ideasDelDia(semilla, Date.parse('2026-12-29T10:11:00+01:00'));
  assert.equal(hoy.titulo, 'Ideas del 29-dic-2026');
  assert.equal(ideasDelDia(semilla, Date.parse('2026-12-30T10:11:00+01:00')).total, 0);
  assert.deepEqual(hoy.consejeros.map((c) => c.id), ['musk','huang','murati','ive','lasseter','jobs','wozniak','disney','lucas']);
  assert.equal(hoy.consejeros[0].idea.pieza, 3301);

  const nueva = { ...semilla.find((c) => c.id === 'jobs').idea, dia: '', pieza: 3302, consejero: 'Steve Jobs', hora: '2026-12-31T01:10:00+01:00' };
  const manana = ideasDelDia(ultimasPorConsejero({ v: 1, ideas: [nueva] }), Date.parse('2026-12-31T08:00:00+01:00'));
  assert.equal(manana.titulo, 'Ideas del 31-dic-2026');
  assert.deepEqual(manana.consejeros.map((c) => c.id), ['jobs']);
  assert.equal(ideasDelDia(semilla, Date.parse('2026-12-31T08:00:00+01:00')).total, 0);

  assert.equal(diaDeIdeas('2026-12-29T21:59:59+01:00'), '2026-12-29');
  assert.equal(diaDeIdeas('2026-12-29T22:00:00+01:00'), '2026-12-30');
  assert.equal(diaDeIdeas('2026-12-31T23:30:00+01:00'), '2027-01-01');
  assert.equal(diaDeIdeas('2027-07-01T20:00:00Z'), '2027-07-02');
  assert.equal(diaDeIdeas('2027-07-01T19:59:00Z'), '2027-07-01');
  assert.equal(etiquetaDia('2027-01-01'), 'Ideas del 1-ene-2027');
});

test('Demo Consejo: privada, noindex, fuera del sitemap y solo lectura', async () => {
  for (const p of ['/windows95/demo-consejo.html', '/windows95/demo-consejo', '/windows95/demo-consejo.js', '/demo-consejo-lib.mjs']) {
    assert.equal(esPublico(p), false, p);
    assert.equal(leer('./sitemap.xml').includes(p), false, p);
  }
  const html = leer('./windows95/demo-consejo.html');
  const js = leer('./windows95/demo-consejo.js');
  assert.match(html, /<meta name="robots" content="noindex,nofollow,noarchive">/);
  assert.match(leer('./_headers'), /\/windows95\/demo-consejo\.html\s+Cache-Control: private, no-store\s+X-Robots-Tag: noindex/);
  assert.doesNotMatch(js + html, /method\s*:|desarrollar|crearEncargo/i);
  assert.equal((js.match(/fetch\(/g) || []).length, 2); // demo del día + modo una idea, ambos GET de solo lectura
  assert.match(js, /AdmiraVoces/);
  assert.match(js, /ADMIRA_LABIOS\.attach/);
  for (const id of ['anterior', 'pausa', 'siguiente', 'parar', 'video']) assert.ok(html.includes('id="' + id + '"'), id);

  const r = await onRequestGet({ request: new Request('https://www.admira.live/api/consejo/ideas-consejeros?demo=dia'), env: {}, fetchImpl: async () => new Response('{}', { status: 401 }) });
  assert.equal(r.status, 401);
  assert.match(r.headers.get('x-robots-tag') || '', /noindex/);
});
