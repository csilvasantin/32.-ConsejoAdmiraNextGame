import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTENIDOS_DESDE, vistaContenidos, claseDePieza, construirCatalogo, etiquetaMes, etiquetaDia, fechaMadrid } from './win95-contenidos-lib.mjs';
import { onRequestGet, _reiniciarCache } from './functions/api/win95/contenidos.js';

const stock = [
  { id: '1798832146933-191ykq', num: 3372, type: 'video', motor: 'Telegram Import', title: '#ideaIA #version', tags: ['ideaia', 'version'], ext: 'mp4', mime: 'video/mp4', createdAt: '2027-01-01T19:35:46.933Z' },
  { id: 'yt-1', num: 3374, type: 'video', motor: 'yt-dlp', title: 'Short importado', ext: 'mp4', createdAt: '2027-01-01T10:00:00Z' },
  { id: 'version-1798832146933-191ykq-isometrico-3d', num: 3373, type: 'image', motor: 'ideaia-version', title: 'Versión gráfica · Xpace Autonomous Yield Engine · 3D isométrico', tags: ['ideaia', 'version', 'version-grafica'], ext: 'jpg', mime: 'image/jpeg', createdAt: '2027-01-01T19:46:29.894Z', ideaPieza: 3372 },
  { id: 'adapt-1', num: 3370, type: 'video', motor: 'adaptador', title: 'Adaptación 16:9', prompt: 'Adaptación · origen abc · formato 16:9', ext: 'mp4', mime: 'video/mp4', createdAt: '2026-12-31T23:30:00Z' },
  { id: 'gen-1', num: 3000, type: 'video', motor: 'grok-imagine-video', title: 'Clip generado', ext: 'mp4', mime: 'video/mp4', createdAt: '2026-12-27T12:00:00Z' },
  { id: 'furni-1', type: 'furni', motor: 'Blender · TrinityMacMini', title: 'Lámpara', ext: 'png', createdAt: '2026-09-25T12:00:00Z' },
  { id: 'priv-1', type: 'image', motor: 'ideaia-version', privado: true, title: 'privada', ext: 'jpg', createdAt: '2027-01-01T12:00:00Z' },
];
const ideas = [
  { pieza: 3372, titulo: 'Xpace Autonomous Yield Engine', consejero: 'Elon Musk', versiones: [
    { stockId: 'version-1798832146933-191ykq-isometrico-3d', num: 3373, creada: '2027-01-01T19:46:29.894Z' },
    { stockId: 'version-otra-acuarela', num: 3390, estiloNombre: 'Acuarela', creada: '2027-01-01T21:00:00Z' },
  ] },
  { pieza: 3300, titulo: 'Correo', emailPrivado: true, versiones: [{ stockId: 'version-correo-privado', creada: '2026-12-30T10:00:00Z' }] },
];

test('regla de inclusión', () => {
  assert.equal(claseDePieza(stock[0]), null, 'la importación original con #version no entra');
  assert.equal(claseDePieza(stock[1]), null);
  assert.equal(claseDePieza(stock[2]), 'version');
  assert.equal(claseDePieza(stock[3]), 'adaptacion');
  assert.equal(claseDePieza(stock[4]), 'creado');
  assert.equal(claseDePieza(stock[5]), null);
  assert.equal(claseDePieza(stock[6]), null);
});

test('fechas en hora de Madrid y etiquetas', () => {
  assert.deepEqual(fechaMadrid('2026-12-31T23:30:00Z').dia, '2027-01-01');
  assert.equal(etiquetaMes('2027-01'), '2027-01 · Enero 2027');
  assert.equal(etiquetaDia('2027-01-01'), '01 ene 2027');
});

test('catálogo agrupado por mes y día, sin duplicar versiones', () => {
  const c = construirCatalogo(stock, ideas);
  assert.equal(c.total, 4);
  assert.equal(c.meses[0].etiqueta, '2027-01 · Enero 2027');
  const d = c.meses[0].dias[0];
  assert.equal(d.etiqueta, '01 ene 2027');
  assert.deepEqual(d.elementos.map((e) => e.id).sort(), ['adapt-1', 'version-1798832146933-191ykq-isometrico-3d', 'version-otra-acuarela']);
  assert.equal(c.meses[1].dias[0].dia, '2026-12-27');
  const v = d.elementos.find((e) => e.id === 'version-otra-acuarela');
  assert.match(v.stock, /^https:\/\/www\.admira\.studio\/stock\.html\?highlight=/);
});

test('API: 401 sin sesión y vista según la fecha, aunque el catálogo esté en caché', async () => {
  _reiniciarCache();
  let lecturas = 0;
  const stockImpl = async () => { lecturas++; return stock; };
  const env = { RECORTE_KV: { get: async () => JSON.stringify({ v: 1, ideas }) } };
  const sin = await onRequestGet({ request: new Request('https://www.admira.live/api/win95/contenidos'), env, sesionImpl: async () => ({ ok: false, status: 401 }), stockImpl });
  assert.equal(sin.status, 401);
  const pedir = (q, iso) => onRequestGet({ request: new Request('https://www.admira.live/api/win95/contenidos' + q), env, sesionImpl: async () => ({ ok: true }), stockImpl, ahora: Date.parse(iso) });
  const con = await pedir('', '2027-01-01T23:59:00+01:00');
  assert.equal(con.status, 200);
  assert.match(con.headers.get('cache-control') || '', /no-store/);
  const d = await con.json();
  assert.equal(d.ok, true);
  assert.equal(d.total, 3);
  assert.equal(d.hoy.dia, '2027-01-01');
  assert.equal(d.hoy.elementos.length, 3);
  assert.deepEqual(d.meses.map((m) => m.mes), ['2027-01']);
  assert.equal(d.meses[0].dias.length, 0);
  const manana = await (await pedir('', '2027-01-02T00:00:30+01:00')).json();
  assert.equal(manana.hoy.dia, '2027-01-02');
  assert.equal(manana.hoy.elementos.length, 0);
  assert.equal(manana.meses[0].dias[0].dia, '2027-01-01');
  assert.equal(manana.meses[0].dias[0].elementos.length, 3);
  assert.equal(lecturas, 1);
  const dia = await pedir('?dia=2026-12-27', '2027-01-02T00:01:00+01:00');
  assert.equal((await dia.json()).elementos.length, 0);
});

test('vista: meses desde enero de 2027, sin borrar el catálogo original', () => {
  const c = construirCatalogo(stock, ideas);
  const antes = JSON.stringify(c);
  assert.equal(CONTENIDOS_DESDE, '2027-01-01');
  const enero = vistaContenidos(c, Date.parse('2027-01-01T12:00:00+01:00'));
  assert.deepEqual(enero.meses.map((m) => m.etiqueta), ['2027-01 · Enero 2027']);
  const feb = vistaContenidos(c, Date.parse('2027-01-31T23:00:00Z')); // medianoche en Madrid
  assert.deepEqual(feb.meses.map((m) => m.mes), ['2027-02', '2027-01']);
  assert.deepEqual(feb.meses[0].dias, []);
  const enero28 = vistaContenidos(c, Date.parse('2028-01-01T12:00:00+01:00'));
  assert.equal(enero28.meses.length, 13);
  assert.equal(JSON.stringify(c), antes);
  assert.ok(c.meses.some((m) => m.mes === '2026-12'));
});

test('menú Win95: Contenidos en Documentos, demo y niveles', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /docdir:contenidos/);
  assert.match(html, /id="sub4"/);
  assert.match(html, /id="sub5"/);
  assert.match(html, /function showContenidosSub/);
  assert.match(html, /function cablearFijadoInicio/);
  assert.match(html, /Abrir contenidos de hoy/);
  assert.match(html, /d\.action==='demo-contenidos'/);
  const demos = readFileSync(new URL('./win95-demos-lib.mjs', import.meta.url), 'utf8');
  assert.match(demos, /contenidos-documentos/);
});
