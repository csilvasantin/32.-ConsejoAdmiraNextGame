// Carlos 10-dic-2026: tabla de candidatos del AdmiraStudio Importer con columnas (☐, Miniatura, Nombre, Vistas, Progreso, Estado)
// y cabeceras que ordenan por Nombre o por % de descarga, sin cambiar el orden real de la cola.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as IL from './win95-importer-lib.mjs';

const cand = [
  { id: 'aaaaaaaaaaa', titulo: 'Zeta: robots', vistas: 1200 },
  { id: 'bbbbbbbbbbb', titulo: 'Álgebra fácil', vistas: 90000 },
  { id: 'ccccccccccc', titulo: 'Musk y la IA', vistas: 5000 },
];

test('progreso: solo % real (MB / total); sin total del nodo, MB y aviso; 100 % al publicar', () => {
  assert.equal(IL.progresoFila(null).texto, '');
  assert.equal(IL.progresoFila({ estado: 'cola' }).texto, '');
  assert.equal(IL.progresoFila({ estado: 'importando', fase: 'cola' }).texto, '');
  const sinTotal = IL.progresoFila({ estado: 'importando', fase: 'descargando', mb: 12.4 });
  assert.equal(sinTotal.pct, null); assert.equal(sinTotal.texto, '12.4 MB'); assert.match(sinTotal.nota, /no da el total/); assert.equal(sinTotal.barra, false);
  const conTotal = IL.progresoFila({ estado: 'importando', fase: 'descargando', mb: 12.4, totalMb: 40 });
  assert.equal(conTotal.pct, 31); assert.equal(conTotal.barra, true);
  assert.equal(IL.progresoFila({ estado: 'enstock', mb: 40, totalMb: 40 }).pct, 100);
});

test('bytesNodo: size = descargado; total solo si el nodo lo da', () => {
  assert.deepEqual(IL.bytesNodo({ size: 1048576 }), { bajados: 1048576, total: 0, mb: 1, totalMb: 0 });
  assert.equal(IL.bytesNodo({ size: 1048576, total: 4194304 }).totalMb, 4);
  assert.equal(IL.estadoNodo({ state: 'running', size: 2097152 }).totalMb, 0);
});

test('ordenar por Nombre (sin acentos) y por Progreso; estable; no toca la lista original', () => {
  const items = {
    aaaaaaaaaaa: { estado: 'enstock' },
    bbbbbbbbbbb: { estado: 'importando', fase: 'descargando', mb: 30 },
    ccccccccccc: { estado: 'cola' },
  };
  const it = (id) => items[id];
  assert.deepEqual(IL.ordenarCandidatos(cand, it, { key: 'Nombre', dir: 1 }).map((v) => v.titulo), ['Álgebra fácil', 'Musk y la IA', 'Zeta: robots']);
  assert.deepEqual(IL.ordenarCandidatos(cand, it, { key: 'Nombre', dir: -1 }).map((v) => v.titulo), ['Zeta: robots', 'Musk y la IA', 'Álgebra fácil']);
  assert.deepEqual(IL.ordenarCandidatos(cand, it, { key: 'Progreso', dir: -1 }).map((v) => v.id), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
  assert.deepEqual(IL.ordenarCandidatos(cand, it, { key: 'Vistas', dir: -1 }).map((v) => v.vistas), [90000, 5000, 1200]);
  assert.deepEqual(IL.ordenarCandidatos(cand, it, null).map((v) => v.id), cand.map((v) => v.id));
  assert.equal(cand[0].titulo, 'Zeta: robots');
});

test('estado corto de la columna: en cola / descargando / publicando / ✓ en Stock · id / falló: motivo', () => {
  assert.equal(IL.estadoColumna({ estado: 'cola' }).txt, 'en cola');
  assert.equal(IL.estadoColumna({ estado: 'importando', fase: 'cola' }).txt, 'en cola');
  assert.equal(IL.estadoColumna({ estado: 'importando', fase: 'descargando', mb: 3 }).txt, 'descargando');
  assert.equal(IL.estadoColumna({ estado: 'importando', fase: 'publicando' }).txt, 'publicando');
  assert.equal(IL.estadoColumna({ estado: 'enstock', stockId: '1796-sq' }).txt, '✓ en Stock · id 1796-sq');
  assert.equal(IL.estadoColumna({ estado: 'error', error: 'This video is unavailable' }).txt, 'falló: This video is unavailable');
});

test('columnas: ☐, Miniatura, Nombre, Vistas, Progreso, Estado; anchos guardados acotados', () => {
  assert.deepEqual(IL.COLUMNAS_IMPORTER.map((c) => c[0]), ['☐', 'Miniatura', 'Nombre', 'Vistas', 'Progreso', 'Estado']);
  assert.equal(IL.columnasImporter([5, 'x'])[0][1], IL.COL_IMP_MIN);
  assert.equal(IL.columnasImporter([5, 'x'])[1][1], IL.COLUMNAS_IMPORTER[1][1]);
});

test('panel: tabla con cabeceras que ordenan al pulsar, importar sigue el orden de los candidatos', () => {
  const p = readFileSync(new URL('./win95-importer-panel.mjs', import.meta.url), 'utf8');
  assert.match(p, /IL\.ordenarCandidatos\(st\.candidatos, itemDe, sort\)/);
  assert.match(p, /const ids = st\.candidatos\.filter\(\(v\) => st\.sel\.has\(v\.id\)\)/);
  assert.match(p, /box\.addEventListener\('pointerdown', \(e\) => \{\n\s+if \(e\.button !== 0/);
  assert.match(p, /lv-resizer/);
});
