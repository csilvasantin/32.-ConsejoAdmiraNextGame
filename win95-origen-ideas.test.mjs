import test from 'node:test';
import assert from 'node:assert/strict';
import { origenIdea } from './ideas-origen-lib.mjs';
import { validarIdea, SEMILLA } from './ideas-consejeros-lib.mjs';
import { ideasParaDiario, demosParaDiario } from './win95-filtro-ideas-demos-lib.mjs';
import { creacionesHtml, ordenarCreaciones } from './win95-calendario-ui.mjs';
import { CATALOGO_DEMOS } from './functions/_demos-catalogo.mjs';

const base = { pieza: 6000, dia: '2026-12-30', consejero: 'Steve Wozniak', titulo: 'Prueba', hora: '2026-12-30T09:00:00Z',
  resumen: 'Una idea de prueba suficientemente larga.', original: { titulo: 'O', texto: 'Original', url: '' },
  adaptacion: 'Adaptación', primerEncargo: { agente: 'trinity', texto: 'Hacer la prueba' } };

test('origen según los datos guardados', () => {
  assert.equal(origenIdea({ original: { url: 'https://www.youtube.com/shorts/Ctk7EMydMgo' } }), 'video');
  assert.equal(origenIdea({ shortId: 'abc' }), 'video');
  assert.equal(origenIdea({ fuente: 'email', emailPrivado: true }), 'imagen');
  assert.equal(origenIdea({ fuente: 'texto' }), 'texto');
  assert.equal(origenIdea({ origen: 'texto', original: { url: 'https://youtube.com/shorts/x' } }), 'texto');
  assert.equal(origenIdea({ titulo: 'Vídeo', stockId: '1234' }), '');
  assert.equal(origenIdea({ original: { url: 'https://youtube.com.example.org/shorts/x' } }), '');
  const seed = ideasParaDiario({ ideas: [] }, {}, SEMILLA[0].dia);
  assert.ok(seed.length > 0 && seed.every(i => i.origen === 'video'));
});

test('el registro guarda el origen explícito', () => {
  const v = validarIdea({ ...base, original: { ...base.original, url: 'https://www.youtube.com/shorts/Ctk7EMydMgo' } });
  assert.equal(v.ok, true);
  assert.equal(v.idea.origen, 'video');
  const e = validarIdea({ ...base, fuente: 'email', emailPrivado: true });
  assert.equal(e.idea.origen, 'imagen');
  assert.equal(e.idea.emailPrivado, true);
  assert.equal(validarIdea({ ...base, origen: 'Texto' }).idea.origen, 'texto');
  assert.equal(validarIdea({ ...base, origen: 'otro' }).ok, false);
  assert.equal(validarIdea(base).idea.origen, '');
});

test('las demos heredan el origen de su idea y ambas tablas lo muestran', () => {
  const doc = { ideas: [{ ...base, fuente: 'email', demo: '/windows95/demo-prueba-origen.html' }] };
  const demos = demosParaDiario(CATALOGO_DEMOS, doc, {});
  assert.equal(demos.find(d => d.id === 'ojo-pantalla').origen, 'video');
  assert.equal(demos.find(d => d.url === '/windows95/demo-prueba-origen.html').origen, 'imagen');
  assert.equal(demos.find(d => d.id === 'tienda-stranger-things').origen, 'texto');
  assert.equal(demos.find(d => d.id === 'matrix').origen, '');
  for (const modo of ['ideas', 'demos']) {
    const rows = [{ ...base, id: 'a', origen: 'video', creada: base.hora, ideas: [] }, { ...base, pieza: 6001, id: 'b', origen: 'imagen', creada: base.hora, ideas: [] }];
    const h = creacionesHtml(modo, { ok: true, ideas: rows, demos: rows }, null, Date.parse(base.hora), '2026-12-30');
    assert.ok(h.includes('data-cal-cr-orden="origen"'));
    assert.ok(h.includes('Vídeo') && h.includes('Imagen'));
    assert.deepEqual(ordenarCreaciones(rows, modo, { col: 'origen', dir: 1 }).map(r => r.origen), ['imagen', 'video']);
  }
});
