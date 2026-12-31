import test from 'node:test';
import assert from 'node:assert/strict';
import { ideasParaDiario, todasIdeasParaDiario, miniaturaOriginal } from './win95-filtro-ideas-demos-lib.mjs';
import { creacionesHtml, ordenarCreaciones, colorEstadoCreacion, CSS } from './win95-calendario-ui.mjs';

const base = { pieza: 7000, dia: '2026-12-31', consejero: 'Steve Wozniak', titulo: 'Prueba', hora: '2026-12-31T09:00:00Z',
  stockId: 'stock-prueba', original: { titulo: 'O', texto: 'Original', url: 'https://www.youtube.com/shorts/Ctk7EMydMgo' } };

test('Diario: colores de todos los estados', () => {
  assert.equal(colorEstadoCreacion('en desarrollo'), 'amarillo');
  for (const e of ['demo', 'desarrollada', 'desarrollado', 'implementada', 'publicada', 'done']) assert.equal(colorEstadoCreacion(e), 'verde');
  for (const e of ['sin desarrollar', '', undefined, 'desconocido']) assert.equal(colorEstadoCreacion(e), 'rojo');
  assert.equal(colorEstadoCreacion('descartada'), 'gris');
  const estados = ['en desarrollo', 'demo', 'sin desarrollar', 'descartada'];
  const ideas = estados.map((estado, n) => ({ ...base, pieza: 7000 + n, creada: base.hora, estado, miniaturaOriginal: miniaturaOriginal(base) }));
  const h = creacionesHtml('ideas', { ok: true, ideas }, null, Date.parse(base.hora), '2026-12-31', true);
  for (const c of ['amarillo', 'verde', 'rojo', 'gris']) assert.ok(h.includes('data-color="' + c + '"'));
  assert.match(h, /<img class="cal-cr-mini" loading="lazy"/);
  assert.ok(h.includes('Pulsa para oír la explicación del consejero'));
  assert.deepEqual(ordenarCreaciones(ideas, 'ideas', { col: 'pieza', dir: -1 }).map(i => i.pieza), [7003, 7002, 7001, 7000]);
  assert.match(CSS, /:hover[^\n]*td\.cal-cr-estado[^\n]*background:#000080/);
});

test('Diario: miniatura del original en el día y en Todas, con respaldo de vídeo', () => {
  const doc = { ideas: [base] };
  for (const rows of [ideasParaDiario(doc, {}, base.dia), todasIdeasParaDiario(doc, {})]) {
    const m = rows.find(r => r.pieza === base.pieza).miniaturaOriginal;
    assert.deepEqual(m.imagenes, ['https://i.ytimg.com/vi/Ctk7EMydMgo/mqdefault.jpg']);
    assert.equal(m.video, 'https://stock.admira.store/stock/stock-prueba/asset.mp4');
  }
  assert.equal(miniaturaOriginal({ ...base, poster: '/imagen.jpg' }).imagenes[0], '/imagen.jpg');
  assert.deepEqual(miniaturaOriginal({ pieza: 7001, video: 'https://example.org/a.mp4' }), { imagenes: [], video: 'https://example.org/a.mp4' });
  assert.equal(miniaturaOriginal({ pieza: 7001, poster: 'javascript:alert(1)', original: { url: 'https://youtube.com.example.org/shorts/Ctk7EMydMgo' } }), null);
  const h = creacionesHtml('ideas', { ok: true, ideas: [{ ...base, estado: 'sin desarrollar' }] }, null, Date.parse(base.hora), '', true);
  assert.ok(h.includes('<td>#7000</td>'));
  assert.ok(!h.includes('cal-cr-mini'));
});
