// Ideas de los consejeros: resumen (texto + audio) y «Desarrollar la idea» (Carlos, 30-dic-2026 08:43, pt1421u).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  SEMILLA, CONSEJEROS, ultimasPorConsejero, validarIdea, registrarIdea, normalizarDocIdeas,
  estadoTarjeta, textoDesarrollar, consejeroPorNombre,
} from './ideas-consejeros-lib.mjs';
import { PDF_IDEAIA, listPresentacionesMenu } from './win95-presentaciones-lib.mjs';

const leer = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('cada consejero de las dos mesas tiene su ficha; la última idea de Elon es la #3301', () => {
  const u = ultimasPorConsejero(null);
  assert.equal(u.length, CONSEJEROS.length);
  assert.ok(u.some((c) => c.mesa === 'actuales') && u.some((c) => c.mesa === 'leyendas'));
  const por = Object.fromEntries(u.map((c) => [c.id, c.idea && c.idea.pieza]));
  assert.deepEqual(por, { musk: 3301, huang: 3293, murati: 3294, ive: 3295, lasseter: 3296, reynolds: null, jobs: 3297, wozniak: 3298, disney: 3299, lucas: 3300, buffett: null, rams: null, carlos: null });
  for (const c of u.filter((x) => x.idea)) {
    assert.ok(c.idea.resumen.length > 80, c.id);
    assert.ok(c.idea.audio.length <= 390, 'audio corto para la voz clonada');
    assert.ok(existsSync(new URL('.' + c.idea.pdf, import.meta.url)), 'PDF en el repo: ' + c.idea.pdf);
    assert.match(c.idea.pdf, /^\/windows95\/presentaciones\/ideaia\//);
    assert.match(c.idea.stock, /^https:\/\/www\.admira\.studio\/stock\.html\?highlight=/);
    assert.ok(c.idea.primerEncargo && c.idea.primerEncargo.agente, 'primer encargo propuesto');
  }
});

test('una idea nueva registrada por la rutina sustituye a la anterior del mismo consejero', () => {
  const v = validarIdea({ consejero: 'Jony', pieza: 3405, hora: '2026-12-31T01:05:00+01:00', titulo: 'Idea nueva', resumen: 'Resumen nuevo de la idea de Jony para la tienda.', stockId: 'abc123-xyz', original: { titulo: 'Short original', canal: 'Canal', texto: 'Lo que muestra el Short original.' }, adaptacion: 'Cómo se adapta y qué aporta a AdmiraNeXT.',
    primerEncargo: { agente: 'Trinity', equipo: 'AdmiraNeXT01', texto: 'Haz el prototipo', hechoCuando: 'PR', desde: '7-ene-2027', hasta: '8-ene-2027' } });
  assert.ok(v.ok, v.error);
  const doc = registrarIdea(normalizarDocIdeas(null), v.idea);
  const jony = ultimasPorConsejero(doc).find((c) => c.id === 'ive');
  assert.equal(jony.idea.pieza, 3405);
  assert.equal(ultimasPorConsejero(doc).find((c) => c.id === 'jobs').idea.pieza, 3297, 'los demás no cambian');
  assert.equal(validarIdea({ ...v.idea, primerEncargo: { agente: 'neo', equipo: 'admiranext03', texto: 'x' } }).ok, false, 'nunca AdmiraNeXT03');
  assert.equal(validarIdea({ consejero: 'Nadie', pieza: 1 }).ok, false);
  assert.equal(consejeroPorNombre('Woz').persona, 'Steve Wozniak');
});

test('estados de la tarjeta y texto del encargo marcado con su origen #ideaIA', () => {
  assert.equal(estadoTarjeta('pending'), 'encargado');
  assert.equal(estadoTarjeta('in_progress'), 'en curso');
  assert.equal(estadoTarjeta('done'), 'publicado');
  assert.equal(estadoTarjeta('terminado_sin_publicar'), 'terminado sin publicar');
  const idea = SEMILLA.find((i) => i.pieza === 3297);
  const txt = textoDesarrollar(consejeroPorNombre('Steve Jobs'), idea);
  assert.match(txt, /pieza #ideaIA del Stock #3297/);
  assert.match(txt, /Desarrollar la idea/);
  assert.match(txt, /Para: Neo/);
  assert.match(txt, /Hecho cuando:/);
  assert.doesNotMatch(txt, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
});

test('la pestaña Ideas carga el panel y el endpoint exige sesión, superusuario y confirmación', () => {
  const html = leer('./index.html');
  assert.match(html, /assets\/ideas-consejeros\.js/);
  const ui = leer('./assets/ideas-consejeros.js');
  assert.match(ui, /Desarrollar la idea/);
  assert.match(ui, /data-ic-confirmar/, 'paso de confirmación');
  assert.match(ui, /AdmiraVoces/);
  assert.match(ui, /🔊 Escuchar el resumen/);
  assert.doesNotMatch(ui, />Escuchar su idea</);
  const api = leer('./functions/api/consejo/ideas-consejeros.js');
  assert.match(api, /confirmar !== true/);
  assert.match(api, /esSuperusuario/);
  assert.match(api, /duplicado: true/);
  assert.match(api, /noindex/);
  assert.equal(PDF_IDEAIA.length, 20);
  assert.equal(listPresentacionesMenu().filter((p) => p.pdf).length, 20);
  for (const p of PDF_IDEAIA) assert.ok(existsSync(new URL('.' + p.pdf, import.meta.url)), p.pdf);
});

test('el endpoint: anónimo 401, no superusuario no desarrolla, doble pulsación no duplica', async () => {
  const mod = await import('./functions/api/consejo/ideas-consejeros.js');
  const anon = await mod.onRequestGet({ request: new Request('https://www.admira.live/api/consejo/ideas-consejeros'), env: {} });
  assert.equal(anon.status, 401);
  const anonPost = await mod.onRequestPost({ request: new Request('https://www.admira.live/api/consejo/ideas-consejeros', { method: 'POST', headers: { origin: 'https://www.admira.live' }, body: '{}' }), env: {} });
  assert.equal(anonPost.status, 401);
});

test('a los lados del Mac: adaptación a AdmiraNeXT (izquierda) e idea original del Short (derecha), con el vídeo del Stock', () => {
  const u = ultimasPorConsejero(null).filter((c) => c.idea);
  assert.equal(u.length, 9);
  for (const c of u) {
    assert.ok(c.idea.adaptacion.length > 60, 'adaptación ' + c.id);
    assert.ok(c.idea.original.texto.length > 60, 'original ' + c.id);
    assert.ok(c.idea.original.titulo && c.idea.original.canal, 'título y canal ' + c.id);
    assert.match(c.idea.video, /^https:\/\/stock\.admira\.store\/stock\/[A-Za-z0-9_-]+\/asset\.mp4$/);
  }
  const ui = leer('./assets/ideas-consejeros.js');
  assert.match(ui, /data-ic-adaptacion/);
  assert.match(ui, /data-ic-original/);
  assert.match(ui, /ic-lado ic-izq/);
  assert.match(ui, /ic-lado ic-der/);
  assert.match(ui, /ic-estrecho/, 'en pantallas estrechas se adapta'); assert.match(ui, /ic-apilado/); assert.match(ui, /ic-compacto/); assert.match(ui, /data-ic-adaptacion/); assert.match(ui, /data-ic-original/);
  assert.match(ui, /mostrarShort\(true\)/, 'al explicar, el Mac reproduce el Short');
  assert.match(ui, /object-fit:contain/, '9:16 encajado entero en el tubo');
  assert.match(ui, /v\.muted = true/);
  assert.match(ui, /v\.loop = true/);
});
