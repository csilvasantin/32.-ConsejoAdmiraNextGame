import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from './win95-vd-split-lib.mjs';
import * as I from './win95-importer-lib.mjs';
import * as P from './win95-importer-panel.mjs';
import * as EL from './win95-entrenar-lib.mjs';
import * as EM from './win95-emision-lib.mjs';
import * as U from './win95-universidad-entreno-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

/* ───────────── Separadores en T ───────────── */
test('split: lo guardado se limpia y lo raro vuelve al defecto', () => {
  assert.deepEqual(S.leerSplit(null), { tabla: null, col: 0.5 });
  assert.deepEqual(S.leerSplit({ tabla: 300.4, col: 0.4 }), { tabla: 300, col: 0.4 });
  assert.deepEqual(S.leerSplit({ tabla: 5, col: 0.99 }), { tabla: null, col: 0.5 });
  assert.deepEqual(S.leerSplit({ tabla: '280', col: '0.3' }), { tabla: 280, col: 0.3 });
  assert.deepEqual(S.leerSplit('basura'), { tabla: null, col: 0.5 });
  assert.equal(S.CLAVE_SPLIT, 'admira:ventiladores:split');
});
test('split: la tabla nunca baja de TABLA_MIN ni deja a los paneles de abajo sin INFERIOR_MIN', () => {
  assert.equal(S.limitarTabla(10, 500), S.TABLA_MIN);
  assert.equal(S.limitarTabla(9999, 500), 500 - S.INFERIOR_MIN);
  assert.equal(S.limitarTabla(200, 500), 200);
  assert.equal(S.limitarTabla(200, 100), S.TABLA_MIN, 'ventana diminuta: el mínimo manda');
  assert.equal(S.limitarTabla(null, 500), null);
});
test('split: los dos paneles conservan COL_MIN y, si no caben, se queda el 50 %', () => {
  const ancho = 800, util = ancho - S.GRIP;
  assert.equal(S.limitarCol(0.01, ancho), Math.round((S.COL_MIN / util) * 1000) / 1000);
  assert.equal(S.limitarCol(0.99, ancho), Math.round((1 - S.COL_MIN / util) * 1000) / 1000);
  assert.equal(S.limitarCol(0.4, ancho), 0.4);
  assert.equal(S.limitarCol(0.9, 200), 0.5);
  assert.equal(S.limitarCol('x', ancho), 0.5);
});
test('split: el arrastre descuenta la escala del escritorio', () => {
  assert.equal(S.arrastrarTabla(232, 70, 1, 600), 302);
  assert.equal(S.arrastrarTabla(232, 70, 1.4, 600), 282);
  assert.equal(S.arrastrarTabla(232, -999, 1, 600), S.TABLA_MIN);
  assert.equal(S.arrastrarCol(400, -100, 1, 806), Math.round((300 / 800) * 1000) / 1000);
  assert.equal(S.arrastrarCol(400, 0, 1, 0), 0.5);
});
test('split: teclado (flechas por eje, Mayús ×4, Inicio/Fin, Intro/Esc restauran)', () => {
  assert.deepEqual(S.teclaSeparador('ArrowDown', false, false), { delta: S.PASO });
  assert.deepEqual(S.teclaSeparador('ArrowUp', false, true), { delta: -S.PASO * 4 });
  assert.deepEqual(S.teclaSeparador('ArrowLeft', true, false), { delta: -S.PASO });
  assert.equal(S.teclaSeparador('ArrowLeft', false, false), null, 'el horizontal no se mueve con ←');
  assert.deepEqual(S.teclaSeparador('Home', true), { extremo: 'min' });
  assert.deepEqual(S.teclaSeparador('End', false), { extremo: 'max' });
  assert.deepEqual(S.teclaSeparador('Enter', true), { restaurar: true });
  assert.equal(S.teclaSeparador('a', true), null);
});
test('Win95: la T existe (franja horizontal bajo la tabla, vertical entre Leyendas y Coetáneos) con cursores, localStorage, doble clic y resize', () => {
  assert.match(html, /id="vdSplitH" role="separator" aria-orientation="horizontal"/);
  assert.match(html, /sv\.id='vdSplitV'; sv\.setAttribute\('role','separator'\); sv\.setAttribute\('aria-orientation','vertical'\)/);
  assert.match(html, /#ventdemo \.vd-split-h\{[^}]*cursor:row-resize\}/);
  assert.match(html, /#ventdemo \.vd-split-v\{[^}]*cursor:col-resize/);
  assert.match(html, /localStorage\.setItem\(S\.CLAVE_SPLIT,JSON\.stringify\(VS\.split\)\)/);
  assert.match(html, /sh\.addEventListener\('dblclick',function\(\)\{ restaurar\(false\); \}\)/);
  assert.match(html, /cols\.addEventListener\('dblclick',function\(e\)\{ if\(e\.target\.closest&&e\.target\.closest\('#vdSplitV'\)\) restaurar\(true\); \}\)/);
  assert.match(html, /new ResizeObserver\(vsAplicarLuego\)\.observe\(w\)/);
  assert.match(html, /window\.addEventListener\('resize',vsAplicarLuego\)/);
  assert.match(html, /import \* as Win95VdSplit from '\/win95-vd-split-lib\.mjs\?v=[^']+'/);
  assert.match(html, /#ventdemo \.vd-main>\.vd-tabla[^{]*\{flex:none\}/, 'la tabla no encoge: solo el panel de abajo absorbe');
});

/* ───────────── Importer: estados honestos ───────────── */
const A = 'aaaaaaaaa01', B = 'aaaaaaaaa02', C = 'aaaaaaaaa03';
test('importer: la tanda pasa cola → enviado → importando → en Stock (con id) de uno en uno', () => {
  let t = I.crearTanda([A, B, 'malo', C, A, B, C, 'x'.repeat(11) + 'z'], 1000);
  assert.deepEqual(t.ids.slice(0, 3), [A, B, C]);
  assert.ok(t.ids.length <= EL.MAX_IMPORTAR);
  assert.equal(I.resumen(t).cola, t.ids.length);
  let r = I.enviar(t, 1000); t = r.tanda;
  assert.equal(r.id, A); assert.equal(t.items[A].estado, 'enviado');
  assert.equal(I.enviar(t, 1001).id, null, 'no se envía otro mientras uno está en curso');
  t = I.alCargar(t); assert.equal(t.items[A].estado, 'importando');
  assert.equal(I.vistaEstado(t.items[A]).txt, 'importando… (inferido)');
  const c = I.conStock(t, [{ id: A, stockId: '1796-abc' }, { id: 'zzzzzzzzzzz', stockId: 'x' }]);
  assert.deepEqual(c.nuevos, [A]); t = c.tanda;
  assert.equal(I.vistaEstado(t.items[A]).txt, '✓ en Stock · id 1796-abc');
  assert.equal(t.actual, null);
  r = I.enviar(t, 2000); assert.equal(r.id, B);
  assert.equal(I.resumen(r.tanda).enStock, 1);
});
test('importer: sin sesión o sin aparecer NO se inventa progreso («pendiente de confirmar en Stock»)', () => {
  let t = I.enviar(I.crearTanda([A, B], 0), 0).tanda;
  t = I.alPedirSesion(t);
  assert.equal(t.items[A].estado, 'sesion');
  assert.match(I.vistaEstado(t.items[A]).txt, /pendiente de confirmar en Stock/);
  assert.equal(I.alCargar(t).items[A].estado, 'sesion', 'cargar el visor no pisa «pide sesión»');
  assert.equal(I.caducar(t, 1000, 60000).vencido, null);
  const v = I.caducar(t, 61000, 60000);
  assert.equal(v.vencido, A); assert.equal(v.tanda.items[A].estado, 'sinconfirmar');
  assert.equal(I.vistaEstado(v.tanda.items[A]).txt, 'pendiente de confirmar en Stock');
  assert.equal(I.resumen(v.tanda).terminada, false);
  const fin = I.conStock(I.enviar(v.tanda, 62000).tanda, [{ id: B, stockId: 'b1' }]).tanda;
  assert.equal(I.resumen(fin).terminada, true); assert.equal(I.resumen(fin).sinConfirmar, 1);
  assert.deepEqual(I.vistaEstado(undefined), { cls: 'nuevo', txt: '—' });
});
test('importer: solo se cree el aviso de sesión que viene del Stock de admira.studio', () => {
  const ok = { source: 'admira-house', type: 'framed-login', url: 'https://admira.studio/auth/login' };
  assert.equal(I.esMensajeSesion('https://admira.studio', ok), true);
  assert.equal(I.esMensajeSesion('https://www.admira.studio', ok), true);
  assert.equal(I.esMensajeSesion('https://evil.example', ok), false);
  assert.equal(I.esMensajeSesion('https://admira.studio', { ...ok, type: 'otro' }), false);
  assert.equal(I.esMensajeSesion('https://admira.studio', 'framed-login'), false);
});
test('importer: registro con hora de Madrid y tope', () => {
  let l = []; for (let i = 0; i < I.MAX_LOG + 20; i++) l = I.anotar(l, Date.UTC(2026, 11, 10, 18, 51, 7) + i, i % 2 ? 'ok' : 'raro', 'línea ' + i);
  assert.equal(l.length, I.MAX_LOG); assert.equal(l[l.length - 1].texto, 'línea ' + (I.MAX_LOG + 19));
  assert.equal(I.horaLog(Date.UTC(2026, 11, 10, 18, 51, 7)), '19:51:07');
  assert.ok(l.every((x) => ['info', 'busca', 'ok', 'aviso', 'error'].includes(x.tipo)));
  assert.equal(I.fichaTexto('Carlos Silva', 'csilva', 'tecnología', 'Admira y digital signage'), 'Carlos Silva · #csilva · expertise: tecnología · especialidad: Admira y digital signage');
});
test('importer: la columna lateral crece según haya Gemelo, Importer o los dos (apilados)', () => {
  assert.equal(I.layoutLateral({ gemelo: false, importer: false, deskW: 1700, deskH: 900 }).paneles, 0);
  const g = I.layoutLateral({ gemelo: true, importer: false, deskW: 1700, deskH: 900, anchoActual: 640, altoActual: 440 });
  const i = I.layoutLateral({ gemelo: false, importer: true, deskW: 1700, deskH: 900, anchoActual: 640, altoActual: 440 });
  const d = I.layoutLateral({ gemelo: true, importer: true, deskW: 1700, deskH: 900, anchoActual: 640, altoActual: 440 });
  assert.equal(g.ancho, 900); assert.ok(i.ancho >= 1000 && i.alto > g.alto && d.alto > i.alto && d.paneles === 2);
  assert.equal(I.layoutLateral({ gemelo: false, importer: true, deskW: 640, deskH: 452 }).estrecho, true, 'en la pantalla CRT de 640 px va arriba');
  assert.ok(I.layoutLateral({ gemelo: true, importer: true, deskW: 800, deskH: 600 }).alto <= 600, 'nunca más que el escritorio');
});

/* ───────────── Importer: usa el flujo real y la expertise editada ───────────── */
test('importer: la URL que envía es el handoff real de AdmiraStudioImporter con el hashtag del consejero', () => {
  const u = new URL(EL.urlImportador({ id: A, url: EL.urlVideo(A), titulo: 'Un Short' }, 'csilva', 'Carlos Silva'));
  assert.equal(u.origin + u.pathname, 'https://www.admira.studio/stock.html');
  assert.equal(u.searchParams.get('importSource'), 'chrome');
  assert.equal(u.searchParams.get('importAutostart'), '1');
  assert.equal(u.searchParams.get('importUrl'), 'https://www.youtube.com/watch?v=' + A);
  assert.match(u.searchParams.get('importTags'), /^csilva, /);
});
test('importer: lee la expertise editada de la tabla (claves con #) y la usa en la consulta', () => {
  const store = { getItem: (k) => (k === 'admira:ventiladores:expertise' ? JSON.stringify({ '#csilva': 'retail media' }) : null) };
  assert.equal(P.CLAVE_EXPERTISE, 'admira:ventiladores:expertise');
  assert.equal(P.CLAVE_EXPERTISE, EM.CLAVE_EXPERTISE);
  assert.deepEqual(P.expertiseEditada(store), { '#csilva': 'retail media' });
  assert.equal(EL.expertiseDe('csilva', EM.EXPERTISE_CONSEJEROS, P.expertiseEditada(store)), 'retail media');
  assert.equal(EL.expertiseDe('csilva', EM.EXPERTISE_CONSEJEROS, P.expertiseEditada({ getItem: () => 'no-json' })), EM.EXPERTISE_CONSEJEROS['#csilva']);
  assert.match(EL.construirConsulta('retail media', 'digital signage retail innovation'), /^retail media digital signage/);
});
test('Win95: Entreno y «Entrenar consejero» abren el panel lateral (como el gemelo) y la expertise editada lo refresca', () => {
  assert.match(html, /<div class="vd-imp" id="imPanel" style="display:none" aria-label="AdmiraStudio Importer"><\/div>/);
  assert.match(html, /<div id="vdSide">\s*<div class="vd-gem" id="vgPanel"/);
  assert.match(html, /id="imVer"[^>]*>Importer ▸<\/button>/);
  assert.match(html, /if\(VD\.modo==='entreno'\)\{ if\(!IM\.abierto\) imToggle\(true,false,true\);/);
  assert.match(html, /function abrirEntrenarConsejero\(\)\{[^}]*imToggle\(true,true\)/);
  assert.match(html, /if\(IM\.panel\) IM\.panel\.setConsejero\(imConsejero\(\)\);/);
  assert.match(html, /if\(guardar&&IM\.panel\) IM\.panel\.refrescar\(\)/);
  assert.match(html, /function vdSideLayout\(\)/);
  assert.ok(!/if\(p\) p\.style\.display=VG\.abierto\?'flex':'none';\s*if\(!VG\.abierto&&w\) w\.classList\.remove\('vg-estrecho'\)/.test(html), 'el diseño lateral ya no es solo del gemelo');
});

/* ───────────── Expertise editable con doble clic en la tabla ───────────── */
test('Expertise: doble clic en esa celda la edita (Intro guarda, Esc cancela, clic fuera guarda) y el resto de la fila sigue asignando', () => {
  assert.match(html, /if\(e\.target\.closest\('\.vt-exp'\)\)\{ vtEditarExpertise\(f\.persona\); return; \}\s*vtElegir\(f\.persona\);/);
  assert.match(html, /if\(e\.key==='Enter'\)\{ e\.preventDefault\(\); cerrar\(true\); \}\s*else if\(e\.key==='Escape'\)\{ e\.preventDefault\(\); cerrar\(false\); \}/);
  assert.match(html, /inp\.addEventListener\('blur',function\(\)\{ cerrar\(true\); \}\)/);
  assert.match(html, /localStorage\.setItem\(L\.CLAVE_EXPERTISE,JSON\.stringify\(VT\.expertise\)\)/);
  assert.equal(U.CLAVE_EXPERTISE, 'admira:ventiladores:expertise');
  const g = U.guardarExpertise({}, 'csilva', 'retail media');
  assert.deepEqual(g, { '#csilva': 'retail media' }, 'se guarda con # y por hashtag');
  const filas = U.filasTabla({ expertise: g });
  assert.equal(filas.find((f) => f.persona === 'Carlos Silva').expertise, 'retail media');
  assert.equal(U.filasTabla({ expertise: g }).find((f) => f.persona === 'Walt Disney').expertise, 'creatividad', 'las demás no cambian');
});
