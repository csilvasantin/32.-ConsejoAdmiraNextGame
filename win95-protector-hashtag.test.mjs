import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  HASHTAG_TODOS,
  normalizarHashtag,
  claveHashtag,
  hashtagsDeItem,
  esPiezaReproducible,
  resolverAccesoUsuario,
  filtrarCatalogoPorUsuario,
  listarHashtags,
  construirPlaylist,
  HASHTAG_DIRECTOR,
  normalizarXperienciasAinimation,
  combinarCatalogos,
} from './win95-protector-hashtag-lib.mjs';
import { SAVERS, SS_DEFAULT_HASHTAG, normalizarSs, leerSs, guardarSs, urlProtectorTv } from './win95-pantalla-lib.mjs';
import { onRequestGet, vaciarCachesProtectorHashtags } from './functions/api/win95/protector-hashtags.js';
import { emitir } from './functions/_puerta.js';

const STOCK_MUESTRA = [
  {
    id: 'v-sbux-1', num: 105, type: 'video', mime: 'video/mp4',
    title: 'Starbucks Gran de Gràcia #starbucks',
    tags: ['starbucks', 'alsea', 'good'],
    url: 'https://stock.admira.store/stock/v-sbux-1/asset.mp4',
    thumbnail: 'https://stock.admira.store/stock/v-sbux-1/poster.jpg',
    validacion: { ok: true, duracion: 24 },
  },
  {
    id: 'i-sbux-2', num: 102, type: 'image', mime: 'image/png',
    title: 'Cartel Starbucks',
    tags: ['starbucks'],
    url: 'https://stock.admira.store/stock/i-sbux-2/asset.png',
    validacion: { ok: true },
  },
  {
    id: 'v-pa-1', num: 104, type: 'video', mime: 'video/mp4',
    title: 'Red Force Ferrari Land #portaventura #sony',
    tags: ['portaventura', 'sony', 'ferrari'],
    url: 'https://stock.admira.store/stock/v-pa-1/asset.mp4',
    validacion: { ok: true, duracion: 23 },
  },
  {
    id: 'v-admira-1', num: 103, type: 'video', mime: 'video/mp4',
    title: 'Demo Win95 Admira',
    tags: ['win95', 'admira', 'tecnología'],
    url: 'https://stock.admira.store/stock/v-admira-1/asset.mp4',
    validacion: { ok: true, duracion: 15 },
  },
  {
    id: 'a-audio-1', num: 106, type: 'audio', mime: 'audio/mpeg',
    title: 'Solo audio #starbucks',
    tags: ['starbucks'],
    url: 'https://stock.admira.store/stock/a-audio-1/asset.mp3',
  },
  {
    id: 'v-externo', num: 107, type: 'video', mime: 'video/mp4',
    title: 'Host no Admira',
    tags: ['starbucks'],
    url: 'https://evil.example.com/video.mp4',
  },
];

test('normalización y extracción de hashtags y piezas reproducibles', () => {
  assert.equal(normalizarHashtag('#Starbucks'), 'starbucks');
  assert.equal(claveHashtag('#Tecnología'), 'tecnologia');
  assert.equal(normalizarHashtag('todos'), HASHTAG_TODOS);
  assert.deepEqual(hashtagsDeItem(STOCK_MUESTRA[0]), ['starbucks', 'alsea', 'good']);
  assert.equal(esPiezaReproducible(STOCK_MUESTRA[0]), true);
  assert.equal(esPiezaReproducible(STOCK_MUESTRA[1]), true);
  assert.equal(esPiezaReproducible(STOCK_MUESTRA[4]), false); // audio excluido
  assert.equal(esPiezaReproducible(STOCK_MUESTRA[5]), false); // host ajeno excluido
});

test('SuperUsuario ve todos los hashtags y genera playlist automática para cualquiera', () => {
  const perfil = resolverAccesoUsuario({
    email: 'super@admira.com',
    superusers: ['super@admira.com'],
    tipoSesion: 'persona',
  });
  assert.equal(perfil.esSuperUsuario, true);
  assert.equal(perfil.rol, 'superuser');

  const visibles = filtrarCatalogoPorUsuario(STOCK_MUESTRA, perfil);
  assert.equal(visibles.length, 4);

  const tags = listarHashtags(STOCK_MUESTRA, perfil).map((h) => h.tag);
  for (const t of ['starbucks', 'alsea', 'portaventura', 'sony', 'win95', 'tecnología']) {
    assert.ok(tags.includes(t), 'debe incluir #' + t);
  }

  const pl = construirPlaylist(STOCK_MUESTRA, '#starbucks', perfil);
  assert.equal(pl.autorizado, true);
  assert.equal(pl.total, 2);
  assert.equal(pl.videos, 1);
  assert.equal(pl.imagenes, 1);
  assert.equal(pl.items[0].id, 'v-sbux-1'); // ordenado por num desc
  assert.equal(pl.items[1].id, 'i-sbux-2');

  const plTec = construirPlaylist(STOCK_MUESTRA, 'tecnologia', perfil); // sin tilde coincide con tecnología
  assert.equal(plTec.total, 1);
  assert.equal(plTec.items[0].id, 'v-admira-1');
});

test('Usuario estándar solo ve hashtags y contenidos de su alcance (no los de otros clientes)', () => {
  const perfil = resolverAccesoUsuario({
    email: 'persona@portaventura.es',
    superusers: ['super@admira.com'],
    tipoSesion: 'persona',
  });
  assert.equal(perfil.esSuperUsuario, false);
  assert.equal(perfil.rol, 'usuario');

  const tags = listarHashtags(STOCK_MUESTRA, perfil).map((h) => h.tag);
  assert.ok(tags.includes('portaventura'));
  assert.ok(tags.includes('admira'));
  assert.ok(!tags.includes('starbucks'));
  assert.ok(!tags.includes('alsea'));

  const plPropia = construirPlaylist(STOCK_MUESTRA, 'portaventura', perfil);
  assert.equal(plPropia.autorizado, true);
  assert.equal(plPropia.total, 1);

  const plAjena = construirPlaylist(STOCK_MUESTRA, 'starbucks', perfil);
  assert.equal(plAjena.autorizado, false);
  assert.equal(plAjena.total, 0);
});

test('Invitado con skin solo ve hashtags de su demostración y demos públicas', () => {
  const perfil = resolverAccesoUsuario({
    tipoSesion: 'invitado',
    skin: 'pa-sony',
  });
  assert.equal(perfil.esSuperUsuario, false);
  assert.equal(perfil.rol, 'invitado');
  const tags = listarHashtags(STOCK_MUESTRA, perfil).map((h) => h.tag);
  assert.ok(tags.includes('sony'));
  assert.ok(tags.includes('portaventura'));
  assert.ok(!tags.includes('starbucks'));
});

test('API /api/win95/protector-hashtags exige sesión, distingue SuperUsuario y nunca filtra emails', async () => {
  const secreto = 'clave-prueba-protector-hashtags-32bytes-segura';
  const env = { PUERTA_FIRMA: secreto, SUPERUSERS: 'jefe@admira.com' };
  const fakeFetch = async () => new Response(JSON.stringify({ items: STOCK_MUESTRA }), { status: 200 });

  vaciarCachesProtectorHashtags();
  const sinSesion = await onRequestGet({
    request: new Request('https://www.admira.live/api/win95/protector-hashtags'),
    env,
    fetch: fakeFetch,
  });
  assert.equal(sinSesion.status, 401);

  // SuperUsuario
  const cSuper = await emitir(secreto, 'persona', 'jefe@admira.com');
  const resSuper = await onRequestGet({
    request: new Request('https://www.admira.live/api/win95/protector-hashtags', {
      headers: { Cookie: '__Host-admira_puerta=' + cSuper.valor },
    }),
    env,
    fetch: fakeFetch,
  });
  assert.equal(resSuper.status, 200);
  const txtSuper = await resSuper.text();
  assert.ok(!txtSuper.includes('jefe@admira.com'), 'no debe exponer el email');
  const dSuper = JSON.parse(txtSuper);
  assert.equal(dSuper.usuario.esSuperUsuario, true);
  assert.ok(dSuper.hashtags.some((h) => h.tag === 'starbucks'));
  assert.ok(dSuper.hashtags.some((h) => h.tag === 'portaventura'));

  // Playlist automática para SuperUsuario
  const resPl = await onRequestGet({
    request: new Request('https://www.admira.live/api/win95/protector-hashtags?tag=starbucks', {
      headers: { Cookie: '__Host-admira_puerta=' + cSuper.valor },
    }),
    env,
    fetch: fakeFetch,
  });
  const dPl = await resPl.json();
  assert.equal(dPl.ok, true);
  assert.equal(dPl.playlist.total, 2);
  assert.equal(dPl.playlist.label, '#starbucks');

  // Usuario estándar no SuperUsuario
  const cUsr = await emitir(secreto, 'persona', 'visita@portaventura.es');
  const resUsr = await onRequestGet({
    request: new Request('https://www.admira.live/api/win95/protector-hashtags?tag=starbucks', {
      headers: { Cookie: '__Host-admira_puerta=' + cUsr.valor },
    }),
    env,
    fetch: fakeFetch,
  });
  const dUsr = await resUsr.json();
  assert.equal(dUsr.usuario.esSuperUsuario, false);
  assert.equal(dUsr.playlist.autorizado, false);
  assert.equal(dUsr.playlist.total, 0);
});

test('win95-pantalla-lib y windows95/index.html integran el protector por #hashtag', () => {
  assert.ok(SAVERS.some((s) => s.id === 'hashtag' && s.label === 'Playlist por #hashtag'));
  const norm = normalizarSs({ id: 'hashtag', waitMin: 3, hashtag: '#Starbucks' });
  assert.equal(norm.id, 'hashtag');
  assert.equal(norm.hashtag, 'starbucks');
  assert.match(urlProtectorTv('macstudio', null, '#starbucks'), /tag=starbucks/);

  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<option value="hashtag" selected>Playlist por #hashtag</option>'));
  assert.ok(html.includes('id="dispSsHashtag"'));
  assert.ok(html.includes('id="dispSsPlaylistList"'));
  assert.ok(html.includes('id="ssPlaylist"'));
  assert.ok(html.includes('/api/win95/protector-hashtags'));
});

test('#admiraDirector reúne los interactivos de ainimation.studio y del Stock y sale destacado', () => {
  const ainim = normalizarXperienciasAinimation({
    xperiencias: [
      { slug: 'kiosko-pedido', title: 'Quiosco de pedido', url: 'https://www.ainimation.studio/xperiencias/kiosko-pedido/' },
      { slug: 'admira-en-3-pasos', title: 'Admira en 3 pasos', url: 'https://www.ainimation.studio/xperiencias/admira-en-3-pasos/' },
    ],
  });
  const stockConInter = [
    ...STOCK_MUESTRA,
    {
      id: 'xp-dup', num: 623, type: 'interactive', source: 'ainimation',
      title: 'Admira en 3 pasos', tags: ['interactivo'],
      url: 'https://www.ainimation.studio/xperiencias/admira-en-3-pasos/',
      mime: 'text/html', ext: 'html',
    },
    {
      id: 'sbux-inter', num: 1512, type: 'interactive', motor: 'html',
      title: 'Starbucks · Tu café está preparado', tags: ['starbucks', 'alsea', 'interactivo'],
      url: 'https://stock.admira.store/stock/sbux-inter/asset.bin',
      mime: 'text/html', ext: 'bin',
    },
  ];
  const combinado = combinarCatalogos(stockConInter, ainim);

  // SuperUsuario ve las 2 Xperiencias de ainimation.studio (deduplicadas) + el interactivo de Stock = 3
  const perfilSuper = resolverAccesoUsuario({ email: 'super@admira.com', superusers: ['super@admira.com'] });
  const tagsSuper = listarHashtags(combinado, perfilSuper);
  assert.equal(tagsSuper[0].tag, HASHTAG_DIRECTOR);
  assert.equal(tagsSuper[0].label, '#admiraDirector');
  assert.equal(tagsSuper[0].interactivos, 3);

  const plSuper = construirPlaylist(combinado, '#admiradirector', perfilSuper);
  assert.equal(plSuper.hashtag, 'admiraDirector');
  assert.equal(plSuper.label, '#admiraDirector');
  assert.equal(plSuper.total, 3);
  assert.equal(plSuper.interactivos, 3);
  assert.equal(plSuper.items[0].tipo, 'interactive');

  // Usuario estándar de PortAventura ve los interactivos públicos de ainimation.studio, pero NO el interactivo privado de Starbucks
  const perfilPa = resolverAccesoUsuario({ email: 'visita@portaventura.es', superusers: ['super@admira.com'] });
  const plPa = construirPlaylist(combinado, 'admiraDirector', perfilPa);
  assert.equal(plPa.autorizado, true);
  assert.equal(plPa.total, 2);
  assert.ok(!plPa.items.some((x) => x.id === 'sbux-inter'));
});

test('Win95 usa por defecto Playlist por #hashtag con #admiraDirector y respeta elecciones guardadas y Duo', () => {
  const mem = {};
  const st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };

  // Sin preferencia guardada en Win95 normal → #admiraDirector por defecto
  const def = leerSs(st, false);
  assert.equal(def.id, 'hashtag');
  assert.equal(def.hashtag, SS_DEFAULT_HASHTAG);
  assert.equal(def.activo, true);

  // Sin preferencia en iPhone Duo → mantiene su regla admiratv 1 min
  const defDuo = leerSs(st, true);
  assert.deepEqual(defDuo, { id: 'admiratv', waitMin: 1, activo: true });

  // Si el usuario guarda otra elección, se respeta
  guardarSs(st, { id: 'stars', waitMin: 7 });
  assert.deepEqual(leerSs(st, false), { id: 'stars', waitMin: 7, activo: true });

  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<option value="hashtag" selected>Playlist por #hashtag</option>'));
  assert.ok(html.includes('id="ssPlFrame"'));
});

test('la playlist devuelve todos los elementos sin recortar a 60 y Propiedades de Pantalla escala en flex-column', () => {
  const muchos = Array.from({ length: 160 }, (_, i) => ({
    id: 'vid-' + i, num: 1000 + i, type: 'video', mime: 'video/mp4',
    title: 'Pieza ' + (i + 1), tags: ['starbucks'],
    url: 'https://stock.admira.store/stock/vid-' + i + '/asset.mp4',
    validacion: { ok: true, duracion: 10 },
  }));
  const perfil = resolverAccesoUsuario({ email: 'super@admira.com', superusers: ['super@admira.com'] });
  const pl = construirPlaylist(muchos, 'starbucks', perfil);
  assert.equal(pl.total, 160);
  assert.equal(pl.items.length, 160);

  const h = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('flex:1 1 auto;min-height:90px;max-height:none;overflow-y:auto'));
  assert.ok(!h.includes('pl.items.slice(0,30)'));
});

test('seleccionar #admiraDirector desde Player de admira.tv redirige al reproductor de playlist con barra de progreso', () => {
  const h = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes("if(kind==='admiratv' && !ssDuo() && ssHashtagActual()==='admiraDirector') kind='hashtag';"));
  assert.ok(h.includes("limpio==='admiraDirector'"));
  assert.ok(h.includes('id="ssPlLoader"'));
  assert.ok(h.includes('id="ssPlLoadFill"'));
  assert.ok(h.includes('id="ssPlLoadPct"'));
});

test('Win95: tecla H alterna la barra del protector sin cerrarlo, interactivo solo sale con Escape y el iframe se muestra antes de cargar src', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /#ssPlaylist\.hud-oculto #ssPlBadge/);
  assert.match(html, /function ssToggleHud\(/);
  assert.match(html, /Esc salir · H menú · Ctrl\+←\/→\/↑\/↓/);
  const idxBlock = html.indexOf("fr.style.display='block';");
  const idxSrc = html.indexOf("fr.src=srcPrimario;");
  assert.ok(idxBlock > 0 && idxSrc > idxBlock, 'el iframe debe hacerse visible antes de asignar src');
  assert.match(html, /if\(fr\.src==='about:blank'\) return; listoInt\(\);/);

  // Verificación conductual real en VM
  const slice = (a, b) => {
    const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, a);
    return html.slice(i, j);
  };
  const code = [
    slice('function ssTactil(boxId', 'function ssSprite()'),
    slice('function ssPlLoaderShow(titulo', 'function ssHtEsc(s)'),
    slice('function ssPlMostrarItem(idx)', '// XpaceOS usa la configuración vigente'),
    slice('function ssMostrar(kind)', 'function ssFrame(t)'),
    slice('function onInput(e)', '/* =========================================================\n   ARRANQUE'),
  ].join('\n');

  const els = new Map();
  const el = (id) => {
    if (!els.has(id)) {
      const cls = new Set();
      els.set(id, {
        style: {}, src: '', tabIndex: -1, textContent: '', attributes: {},
        classList: {
          toggle: (k, on) => { const next = typeof on === 'boolean' ? on : !cls.has(k); if (next) cls.add(k); else cls.delete(k); return next; },
          contains: (k) => cls.has(k),
          add: (k) => cls.add(k),
          remove: (k) => cls.delete(k),
        },
        setAttribute(k, v) { this.attributes[k] = v; },
        removeAttribute(k) { delete this[k]; if (k === 'src') this.src = ''; },
        pause() {}, load() {}, play() { return Promise.resolve(); }, getContext() { return {}; },
      });
    }
    return els.get(id);
  };
  let clock = 5000;
  const SS = { on: false, since: 0, sprite: {}, last: 0, kind: 'admira', raf: 0, hudOculto: false };
  const SS_HT = {
    hashtag: 'admiraDirector', idx: 0, timer: 0, loadTick: 0, loadPct: 0, loadDone: false,
    playlist: {
      label: '#admiraDirector',
      items: [
        { tipo: 'interactive', titulo: 'Quiosco de pedido', url: 'https://www.ainimation.studio/xperiencias/kiosko-pedido/', duracion: 25 },
        { tipo: 'video', titulo: 'Spot', url: 'https://stock.admira.store/spot.mp4', duracion: 10 },
      ],
    },
  };
  const ctx = vm.createContext({
    SS, SS_HT, qs: el, MODE: 'interactive', now: () => clock, lastInput: 0, lastMove: null, lastPointerType: '',
    tryResume() {}, ssOirEntrada: () => false, ssDuo: () => false, xpUi: () => null, closeStart() {},
    performance: { now: () => clock }, stageW: () => 1080, stageH: () => 1400,
    window: { Win95Pantalla: { estadoSaver: () => ({}) } },
    ssSprite() {}, ssRestoreLifted() {}, ssStartMedia() {}, ssStartAmp() {}, ssStartTv() {}, ssStopTv() {},
    ssStartLey() {}, ssStopLey() {}, ssFrame() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    clearInterval() {}, setInterval: () => 1, clearTimeout() {}, setTimeout: () => 1,
    ssHashtagActual: () => 'admiraDirector', ssHtCargarPlaylist: () => Promise.resolve(SS_HT.playlist),
    takeOver() {}, started: true,
  });
  vm.runInContext(code, ctx);

  // 1. Arranca en modo interactivo (#admiraDirector, pieza 0)
  ctx.ssMostrar('hashtag');
  assert.equal(SS.on, true);
  assert.equal(el('#ssPlaylist').classList.contains('ss-tactil'), true);
  assert.equal(el('#ssPlaylist').classList.contains('hud-oculto'), false);

  // 2. Pulsar 'h' oculta el menú/barra sin cerrar el protector; volver a pulsar 'H' lo muestra
  clock += 1200;
  ctx.onInput({ type: 'keydown', key: 'h', isTrusted: true });
  assert.equal(SS.on, true, 'tecla h no debe cerrar el protector');
  assert.equal(el('#ssPlaylist').classList.contains('hud-oculto'), true);
  clock += 1000;
  ctx.onInput({ type: 'keydown', key: 'H', isTrusted: true });
  assert.equal(SS.on, true, 'tecla H no debe cerrar el protector');
  assert.equal(el('#ssPlaylist').classList.contains('hud-oculto'), false);

  // 3. En interactivo: mover ratón, hacer clic o pulsar otra tecla NO cierra el protector; solo Escape cierra
  clock += 1000;
  ctx.onInput({ type: 'pointermove', pointerType: 'mouse', clientX: 10, clientY: 10, isTrusted: true });
  ctx.onInput({ type: 'pointermove', pointerType: 'mouse', clientX: 250, clientY: 250, isTrusted: true });
  ctx.onInput({ type: 'pointerdown', pointerType: 'mouse', isTrusted: true });
  ctx.onInput({ type: 'keydown', key: 'a', isTrusted: true });
  assert.equal(SS.on, true, 'en modo interactivo ratón, clic y otras teclas no salen');
  ctx.onInput({ type: 'keydown', key: 'Escape', isTrusted: true });
  assert.equal(SS.on, false, 'en modo interactivo Escape sí cierra el protector');

  // 4. En vídeo (pieza 1): 'h' no cierra y mover ratón/clic SÍ cierra
  ctx.ssMostrar('hashtag');
  ctx.ssPlMostrarItem(1);
  assert.equal(el('#ssPlaylist').classList.contains('ss-tactil'), false);
  clock += 1200;
  ctx.onInput({ type: 'keydown', key: 'h', isTrusted: true });
  assert.equal(SS.on, true, 'tecla h tampoco cierra el protector en vídeo');
  assert.equal(el('#ssPlaylist').classList.contains('hud-oculto'), true);
  clock += 1200;
  ctx.onInput({ type: 'pointerdown', pointerType: 'mouse', isTrusted: true });
  assert.equal(SS.on, false, 'en vídeo el clic/ratón sigue cerrando el protector');
});

test('Win95: Ctrl+flechas navega la playlist (siguiente, anterior, primero, último) y flechas sueltas quedan libres para el interactivo', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  const slice = (a, b) => {
    const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, a);
    return html.slice(i, j);
  };
  const code = [
    slice('function ssTactil(boxId', 'function ssSprite()'),
    slice('function ssPlLoaderShow(titulo', 'function ssHtEsc(s)'),
    slice('function ssPlMostrarItem(idx)', '// XpaceOS usa la configuración vigente'),
    slice('function ssMostrar(kind)', 'function ssFrame(t)'),
    slice('function onInput(e)', '/* =========================================================\n   ARRANQUE'),
  ].join('\n');

  const els = new Map();
  const el = (id) => {
    if (!els.has(id)) {
      const cls = new Set();
      els.set(id, {
        style: {}, src: '', tabIndex: -1, textContent: '', attributes: {},
        classList: {
          toggle: (k, on) => { const next = typeof on === 'boolean' ? on : !cls.has(k); if (next) cls.add(k); else cls.delete(k); return next; },
          contains: (k) => cls.has(k), add: (k) => cls.add(k), remove: (k) => cls.delete(k),
        },
        setAttribute(k, v) { this.attributes[k] = v; },
        removeAttribute(k) { delete this[k]; if (k === 'src') this.src = ''; },
        pause() {}, load() {}, play() { return Promise.resolve(); }, getContext() { return {}; },
      });
    }
    return els.get(id);
  };
  let clock = 5000;
  const SS = { on: false, since: 0, sprite: {}, last: 0, kind: 'admira', raf: 0, hudOculto: false };
  const SS_HT = {
    hashtag: 'admiraDirector', idx: 0, timer: 0, loadTick: 0, loadPct: 0, loadDone: false,
    playlist: {
      label: '#admiraDirector',
      items: [
        { tipo: 'interactive', titulo: 'P1', url: 'https://www.ainimation.studio/xperiencias/kiosko-pedido/', duracion: 25 },
        { tipo: 'interactive', titulo: 'P2', url: 'https://www.ainimation.studio/xperiencias/toca-y-elige/', duracion: 25 },
        { tipo: 'interactive', titulo: 'P3', url: 'https://www.ainimation.studio/xperiencias/admira-en-3-pasos/', duracion: 25 },
        { tipo: 'interactive', titulo: 'P4', url: 'https://www.ainimation.studio/xperiencias/walkman/', duracion: 25 },
      ],
    },
  };
  const ctx = vm.createContext({
    SS, SS_HT, qs: el, MODE: 'interactive', now: () => clock, lastInput: 0, lastMove: null, lastPointerType: '',
    tryResume() {}, ssOirEntrada: () => false, ssDuo: () => false, xpUi: () => null, closeStart() {},
    performance: { now: () => clock }, stageW: () => 1080, stageH: () => 1400,
    window: { Win95Pantalla: { estadoSaver: () => ({}) } },
    ssSprite() {}, ssRestoreLifted() {}, ssStartMedia() {}, ssStartAmp() {}, ssStartTv() {}, ssStopTv() {},
    ssStartLey() {}, ssStopLey() {}, ssFrame() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    clearInterval() {}, setInterval: () => 1, clearTimeout() {}, setTimeout: () => 1,
    ssHashtagActual: () => 'admiraDirector', ssHtCargarPlaylist: () => Promise.resolve(SS_HT.playlist),
    takeOver() {}, started: true,
  });
  vm.runInContext(code, ctx);

  ctx.ssMostrar('hashtag');
  assert.equal(SS_HT.idx, 0);

  clock += 1000;
  for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) {
    ctx.onInput({ type: 'keydown', key: k, ctrlKey: false, isTrusted: true });
    assert.equal(SS.on, true, k + ' sin Ctrl no debe cerrar el interactivo');
    assert.equal(SS_HT.idx, 0, k + ' sin Ctrl no debe cambiar de pieza');
  }

  ctx.onInput({ type: 'keydown', key: 'ArrowRight', ctrlKey: true, isTrusted: true });
  assert.equal(SS_HT.idx, 1);
  ctx.onInput({ type: 'keydown', key: 'ArrowDown', ctrlKey: true, isTrusted: true });
  assert.equal(SS_HT.idx, 3);
  ctx.onInput({ type: 'keydown', key: 'ArrowLeft', ctrlKey: true, isTrusted: true });
  assert.equal(SS_HT.idx, 2);
  ctx.onInput({ type: 'keydown', key: 'ArrowUp', ctrlKey: true, isTrusted: true });
  assert.equal(SS_HT.idx, 0);
  assert.equal(SS.on, true);
});

test('Win95: doble clic pone cualquier contenido en el puesto 1, lo guarda por hashtag y se reproduce el primero al lanzar el protector', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /title="Doble clic para poner primero en el protector"/);
  assert.ok(html.includes("addEventListener('dblclick'"));

  const slice = (a, b) => {
    const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, a);
    return html.slice(i, j);
  };
  const code = [
    slice("var SS_HT_PRIMERO_KEY='admira-win95-ss-primero';", 'function ssHtCargarCatalogo('),
    slice('function ssTactil(boxId', 'function ssSprite()'),
    slice('function ssPlLoaderShow(titulo', 'function ssHtEsc(s)'),
    slice('function ssPlMostrarItem(idx)', '// XpaceOS usa la configuración vigente'),
    slice('function ssMostrar(kind)', 'function ssFrame(t)'),
  ].join('\n');

  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  const els = new Map();
  const el = (id) => {
    if (!els.has(id)) {
      const cls = new Set();
      els.set(id, {
        style: {}, src: '', tabIndex: -1, textContent: '', innerHTML: '', scrollTop: 99, attributes: {},
        classList: {
          toggle: (k, on) => { const next = typeof on === 'boolean' ? on : !cls.has(k); if (next) cls.add(k); else cls.delete(k); return next; },
          contains: (k) => cls.has(k), add: (k) => cls.add(k), remove: (k) => cls.delete(k),
        },
        addEventListener() {},
        setAttribute(k, v) { this.attributes[k] = v; },
        removeAttribute(k) { delete this[k]; if (k === 'src') this.src = ''; },
        pause() {}, load() {}, play() { return Promise.resolve(); }, getContext() { return {}; },
      });
    }
    return els.get(id);
  };
  const SS = { on: false, since: 0, sprite: {}, last: 0, kind: 'admira', raf: 0 };
  const baseItems = () => [
    { id: 'ainimation-kiosko', tipo: 'interactive', titulo: 'Quiosco de pedido', url: 'https://www.ainimation.studio/xperiencias/kiosko-pedido/', duracion: 25 },
    { id: 'ainimation-toca', tipo: 'interactive', titulo: 'Toca y Elige', url: 'https://www.ainimation.studio/xperiencias/toca-y-elige/', duracion: 25 },
    { id: 'stock-vid-1', tipo: 'video', titulo: 'Spot Café', url: 'https://stock.admira.store/stock/1/asset.mp4?v=1', duracion: 15 },
  ];
  const SS_HT = {
    hashtag: 'admiraDirector', idx: 0, timer: 0, loadTick: 0, loadPct: 0, loadDone: false,
    playlist: { label: '#admiraDirector', total: 3, items: baseItems() },
  };
  const ctx = vm.createContext({
    URL,
    SS, SS_HT, localStorage, qs: el, ssHtEsc: (s) => String(s || ''), ssHashtagActual: () => 'admiraDirector',
    MODE: 'interactive', now: () => 5000, performance: { now: () => 5000 }, stageW: () => 1080, stageH: () => 1400,
    window: { Win95Pantalla: { estadoSaver: () => ({}) } },
    ssDuo: () => false, xpUi: () => null, closeStart() {}, ssSprite() {}, ssRestoreLifted() {},
    ssStartMedia() {}, ssStartAmp() {}, ssStartTv() {}, ssStopTv() {}, ssStartLey() {}, ssStopLey() {},
    ssFrame() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    clearInterval() {}, setInterval: () => 1, clearTimeout() {}, setTimeout: () => 1,
    ssHtCargarPlaylist: () => Promise.resolve(SS_HT.playlist),
  });
  vm.runInContext(code, ctx);

  // Doble clic en índice 1 ("Toca y Elige") -> pasa a índice 0, persiste y sube el scroll
  ctx.ssHtPonerPrimero(1);
  assert.equal(SS_HT.playlist.items[0].id, 'ainimation-toca');
  assert.equal(el('#dispSsPlaylistList').scrollTop, 0);
  assert.equal(ctx.ssHtPrimeroLeer('admiraDirector'), 'ainimation-toca');

  // Simular recarga de playlist desde servidor -> ssHtAplicarPrimero vuelve a poner "Toca y Elige" primero
  const fresca = baseItems();
  ctx.ssHtAplicarPrimero('admiraDirector', fresca);
  assert.equal(fresca[0].id, 'ainimation-toca');

  // Al arrancar el protector, reproduce "Toca y Elige" como primera pieza
  SS_HT.playlist.items = fresca;
  ctx.ssMostrar('hashtag');
  assert.equal(el('#ssPlFrame').src, 'https://www.ainimation.studio/xperiencias/toca-y-elige/?screensaver=1&demo=auto');
});

test("Win95: respaldo automático a ainimation.pages.dev si ainimation.studio no responde", async () => {
  const M = await import("./win95-protector-hashtag-lib.mjs");
  assert.equal(M.hostOk("ainimation.pages.dev"), true);
  assert.equal(
    M.urlEspejoAinimation("https://www.ainimation.studio/xperiencias/kiosko-pedido/"),
    "https://ainimation.pages.dev/xperiencias/kiosko-pedido/"
  );
  assert.equal(M.urlEspejoAinimation("https://stock.admira.store/stock/1/asset.mp4"), "");
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /ainimation\.pages\.dev/);
  assert.match(html, /SS_HT\.ainimMirror/);
  assert.match(html, /SS_HT\.mirrorTimer/);
});

test("Win95: escenas reales de Admira Director y parámetros de demo autónoma", async () => {
  const M = await import("./win95-protector-hashtag-lib.mjs");
  const xper = M.normalizarXperienciasAinimation({
    xperiencias: [
      { slug: "kiosko-pedido", title: "Quiosco de pedido", url: "https://www.ainimation.studio/xperiencias/kiosko-pedido/" },
      { slug: "toca-y-elige", title: "Toca y Elige", url: "https://www.ainimation.studio/xperiencias/toca-y-elige/" },
      { slug: "admira-en-3-pasos", title: "Admira en 3 pasos", url: "https://www.ainimation.studio/xperiencias/admira-en-3-pasos/" },
      { slug: "walkman", title: "Admira Walkman", url: "https://www.ainimation.studio/xperiencias/walkman/" },
    ],
  });
  const perfil = M.resolverAccesoUsuario({ tipoSesion: "dispositivo" });
  const pl = M.construirPlaylist(xper, "admiraDirector", perfil);
  const kiosko = pl.items.find((x) => x.id === "ainimation-kiosko-pedido");
  assert.ok(kiosko);
  assert.equal(kiosko.duracion, 45);
  assert.equal(kiosko.escenas.length, 7);
  assert.deepEqual(
    kiosko.escenas.map((e) => e.id),
    ["attract", "menu", "item", "cart", "name", "pay", "done"]
  );
  assert.equal(pl.items.find((x) => x.id === "ainimation-toca-y-elige").escenas.length, 4);
  assert.equal(pl.items.find((x) => x.id === "ainimation-admira-en-3-pasos").escenas.length, 4);
  assert.equal(pl.items.find((x) => x.id === "ainimation-walkman").escenas.length, 2);

  assert.equal(
    M.urlInteractivoProtector("https://www.ainimation.studio/xperiencias/kiosko-pedido/", { screensaver: true, demo: "auto", escena: "cart" }),
    "https://www.ainimation.studio/xperiencias/kiosko-pedido/?screensaver=1&demo=auto&escena=cart"
  );
  assert.equal(
    M.urlEspejoAinimation(M.urlInteractivoProtector("https://www.ainimation.studio/xperiencias/kiosko-pedido/", { screensaver: true, demo: "auto" })),
    "https://ainimation.pages.dev/xperiencias/kiosko-pedido/?screensaver=1&demo=auto"
  );
});

test("Win95: Propiedades de Pantalla compactado por defecto, descompacta escenas y doble clic en escena", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const start = html.indexOf("var SS_HT_PRIMERO_KEY=");
  const end = html.indexOf("function ssHtCargarCatalogo(forzar){");
  assert.ok(start > 0 && end > start);
  const code = html.slice(start, end);

  const store = new Map();
  const listEl = { innerHTML: "", scrollTop: 0, addEventListener() {} };
  const metaEl = { textContent: "" };
  const SS_HT = {
    hashtag: "admiraDirector",
    playlist: {
      label: "#admiraDirector",
      total: 2,
      totalDisponible: 2,
      interactivos: 2,
      videos: 0,
      imagenes: 0,
      items: [
        { id: "ainimation-kiosko-pedido", titulo: "Quiosco de pedido", tipo: "interactive", url: "https://www.ainimation.studio/xperiencias/kiosko-pedido/", duracion: 45 },
        { id: "ainimation-toca-y-elige", titulo: "Toca y Elige", tipo: "interactive", url: "https://www.ainimation.studio/xperiencias/toca-y-elige/", duracion: 25 },
      ],
    },
    expandidos: {},
  };
  const ctx = vm.createContext({
    SS_HT,
    URL,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    qs: (s) => (s === "#dispSsPlaylistList" ? listEl : s === "#dispSsPlaylistMeta" ? metaEl : null),
    ssHtEsc: (s) => String(s == null ? "" : s),
    ssHashtagActual: () => "admiraDirector",
  });
  vm.runInContext(code, ctx);

  // Por defecto: compactado ([+], 7 escenas, sin árbol desplegado)
  ctx.ssHtRenderPlaylist();
  assert.match(listEl.innerHTML, /7 escenas/);
  assert.match(listEl.innerHTML, /aria-expanded="false"/);
  assert.doesNotMatch(listEl.innerHTML, /disp-pl-tree/);

  // Al pulsar: descompacta y muestra las 7 escenas reales
  ctx.ssHtToggleExpandir("ainimation-kiosko-pedido");
  assert.match(listEl.innerHTML, /disp-pl-tree/);
  assert.match(listEl.innerHTML, /Atracción .* Bienvenida/);
  assert.match(listEl.innerHTML, /Carrito/);
  assert.match(listEl.innerHTML, /Agradecimiento .* Pedido listo/);

  // Al volver a pulsar: compacta de nuevo
  ctx.ssHtToggleExpandir("ainimation-kiosko-pedido");
  assert.doesNotMatch(listEl.innerHTML, /disp-pl-tree/);

  // Doble clic en escena "Carrito" -> guarda escena inicial "cart" y construye URL con ?escena=cart
  ctx.ssHtPonerPrimero(0, "cart", "Carrito");
  const esc = ctx.ssHtEscenaLeer("admiraDirector");
  assert.equal(esc.escena, "cart");
  assert.equal(
    ctx.ssHtUrlInteractivo("https://www.ainimation.studio/xperiencias/kiosko-pedido/", esc.escena),
    "https://www.ainimation.studio/xperiencias/kiosko-pedido/?screensaver=1&demo=auto&escena=cart"
  );
});

test("Win95: barra inferior #ssPlBadge con cuenta atrás de color derecha→izquierda y clic=H", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /id="ssPlBadgeFill"/);
  assert.match(html, /id="ssPlBadgeText"/);
  assert.match(html, /#ssPlBadge{[^}]*cursor:pointer/);
  assert.match(html, /#ssPlBadge .ss-pl-fill{[^}]*left:0;top:0;bottom:0/);
  assert.match(html, /#ssPlBadge .ss-pl-txt{[^}]*z-index:2/);
  assert.match(html, /function ssPlCuentaIniciar/);
  assert.match(html, /function ssPlCuentaPausarPorHumano/);
  assert.match(html, /function ssPlWireBadge/);
  assert.match(html, /d.source!=='ainimation-xperiencia'/);
});

test("Win95: comportamiento real de cuenta atrás derecha→izquierda en #ssPlBadge, pausa humana y clic=H", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const slice = (a, b) => {
    const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, a);
    return html.slice(i, j);
  };
  const code = [
    slice("function ssTactil(boxId", "function ssSprite()"),
    slice("function ssPlCuentaPintar()", "// XpaceOS usa la configuración vigente"),
  ].join("\n");

  const listeners = new Map();
  const makeEl = () => {
    const cls = new Set();
    const attrs = {};
    return {
      style: {}, textContent: "", _ssClickWired: false,
      classList: {
        toggle: (k, on) => { const next = typeof on === "boolean" ? on : !cls.has(k); if (next) cls.add(k); else cls.delete(k); return next; },
        contains: (k) => cls.has(k), add: (k) => cls.add(k), remove: (k) => cls.delete(k),
      },
      setAttribute: (k, v) => { attrs[k] = v; },
      getAttribute: (k) => attrs[k],
      removeAttribute: (k) => { delete attrs[k]; },
      addEventListener: (ev, fn) => { listeners.set(ev, fn); },
    };
  };
  const els = { "#ssPlaylist": makeEl(), "#ssTv": makeEl(), "#ssLey": makeEl(), "#ssPlBadge": makeEl(), "#ssPlBadgeFill": makeEl(), "#ssPlBadgeText": makeEl() };
  let nowMs = 10000;
  const FakeDate = { now: () => nowMs };
  const SS = { on: true, kind: "hashtag", hudOculto: false };
  const SS_HT = {
    hashtag: "admiraDirector", idx: 0, timer: 0, cuentaTick: 0, cuentaFin: 0, cuentaTotalMs: 0, cuentaRestanteMs: 0, cuentaPausada: false,
    playlist: { label: "#admiraDirector", items: [{ tipo: "interactive", titulo: "Quiosco de pedido", duracion: 45 }] },
  };
  const ctx = vm.createContext({
    SS, SS_HT, Date: FakeDate, qs: (id) => els[id] || null,
    clearTimeout() {}, setTimeout: () => 1, clearInterval() {}, setInterval: () => 1,
    ssPlaylistActual: () => SS_HT.playlist,
    ssPlMostrarItem() {},
    window: { addEventListener: (ev, fn) => listeners.set("win:" + ev, fn) },
  });
  vm.runInContext(code, ctx);

  // 1. Cuenta atrás arranca al 100% y se vacía suavemente de derecha a izquierda (100% -> 50% -> 10%)
  ctx.ssPlCuentaIniciar(40, () => {});
  assert.equal(els["#ssPlBadge"].classList.contains("con-cuenta"), true);
  assert.equal(els["#ssPlBadgeFill"].style.width, "100.00%");

  nowMs += 20000;
  ctx.ssPlCuentaPintar();
  assert.equal(els["#ssPlBadgeFill"].style.width, "50.00%");
  assert.equal(els["#ssPlBadge"].getAttribute("data-countdown-pct"), "50");

  nowMs += 16000;
  ctx.ssPlCuentaPintar();
  assert.equal(els["#ssPlBadgeFill"].style.width, "10.00%");

  // 2. Interacción humana pausa la cuenta atrás
  ctx.ssPlCuentaPausarPorHumano();
  assert.equal(els["#ssPlBadge"].classList.contains("en-pausa"), true);

  // 3. Mensaje postMessage de escena actualiza el texto de la barra
  const onMsg = listeners.get("win:message");
  assert.ok(onMsg);
  onMsg({ data: { source: "ainimation-xperiencia", type: "scene", label: "Carrito" } });
  assert.match(els["#ssPlBadgeText"].textContent, /Quiosco de pedido · Carrito/);

  // 4. Clic en #ssPlBadge oculta la barra y «Volver al escritorio» (igual que tecla H) y ssToggleHud() los devuelve
  const onClick = listeners.get("click");
  assert.ok(onClick);
  onClick({ preventDefault() {}, stopPropagation() {} });
  assert.equal(SS.hudOculto, true);
  assert.equal(els["#ssPlaylist"].classList.contains("hud-oculto"), true);

  ctx.ssToggleHud();
  assert.equal(SS.hudOculto, false);
  assert.equal(els["#ssPlaylist"].classList.contains("hud-oculto"), false);
});

test("Win95: menú contextual (clic derecho) en unidad y escena desplegada lanza el protector", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /addEventListener\('contextmenu'/);
  const start = html.indexOf("var SS_HT_PRIMERO_KEY=");
  const end = html.indexOf("function ssHtCargarCatalogo(forzar){");
  const code = html.slice(start, end);
  const store = new Map();
  const listEl = { innerHTML: "", scrollTop: 0, addEventListener() {}, querySelectorAll: () => [] };
  const SS_HT = { hashtag: "admiraDirector", expandidos: {}, playlist: { label: "#admiraDirector", total: 2, totalDisponible: 2, items: [
    { id: "ainimation-toca-y-elige", titulo: "Toca y Elige", tipo: "interactive", url: "https://www.ainimation.studio/xperiencias/toca-y-elige/", duracion: 25 },
    { id: "ainimation-kiosko-pedido", titulo: "Quiosco de pedido", tipo: "interactive", url: "https://www.ainimation.studio/xperiencias/kiosko-pedido/", duracion: 45 },
    { id: "v1", titulo: "Vídeo", tipo: "video", url: "https://stock.admira.store/stock/1/asset.mp4", duracion: 10 },
  ] } };
  const SS = { on: false };
  const launched = [];
  const mkRow = (attrs, cls) => ({ getAttribute: (k) => attrs[k], classList: { contains: (c) => c === cls, add() {}, remove() {} } });
  const ctx = vm.createContext({ SS_HT, SS, URL,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    qs: (s) => (s === "#dispSsPlaylistList" ? listEl : s === "#dispSsPlaylistMeta" ? { textContent: "" } : null),
    ssHtEsc: (s) => String(s == null ? "" : s), ssHashtagActual: () => "admiraDirector",
    ssMostrar: (k) => launched.push({ k, first: SS_HT.playlist.items[0].id, esc: ctx.ssHtEscenaLeer("admiraDirector") }),
    document: { getElementById: () => null, removeEventListener() {} },
  });
  vm.runInContext(code, ctx);
  const sc = mkRow({ "data-pl-idx": "1", "data-scene-id": "cart", "data-scene-title": "Carrito" }, "disp-pl-scene");
  const opsSc = ctx.ssHtCtxOpciones(sc);
  assert.equal(JSON.stringify(opsSc.map((o) => o.t || "-")), JSON.stringify(["▶ Reproducir esta escena", "Poner esta escena 1.ª en la playlist", "-", "Reproducir Xperiencia completa"]));
  opsSc[0].fn();
  assert.equal(launched[0].k, "hashtag");
  assert.equal(launched[0].first, "ainimation-kiosko-pedido");
  assert.equal(launched[0].esc.escena, "cart");
  const unit = mkRow({ "data-pl-idx": "1" }, "disp-pl-item");
  const opsU = ctx.ssHtCtxOpciones(unit);
  assert.equal(opsU[0].t, "▶ Reproducir esta Xperiencia");
  assert.ok(opsU.some((o) => o.t === "Desplegar escenas"));
  const vid = mkRow({ "data-pl-idx": "2" }, "disp-pl-item");
  const opsV = ctx.ssHtCtxOpciones(vid);
  assert.equal(opsV[0].t, "▶ Reproducir ahora");
  opsV[0].fn();
  assert.equal(launched[1].first, "v1");
  assert.equal(launched[1].esc, null);
});

test("Win95: carta de ajuste de RTVE de los 80 (Philips PM5544) con TVE, barras, rejilla y reloj", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /id="ssCartaRtve"[^>]*data-carta="rtve-pm5544"/);
  assert.match(html, /class="rtve-pm5544"/);
  assert.match(html, />TVE<\/text>/);
  assert.match(html, /id="ssCartaReloj"/);
  assert.match(html, /class="rtve-almena top"/);
  assert.match(html, /class="rtve-almena bot"/);
  for (const hex of ["#ebeb00", "#00ebeb", "#00eb00", "#eb00eb", "#eb0000", "#0000eb", "#333333", "#cccccc"]) {
    assert.ok(html.includes(hex), "falta color PM5544: " + hex);
  }
});

test("Win95: carta RTVE visible al descargar el 1.er contenido, desaparece al estar listo y barra inferior muestra x/n en background", async () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const slice = (a, b) => {
    const i = html.indexOf(a);
    const j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, "no encontrado " + a);
    return html.slice(i, j);
  };
  const code = [
    slice("function ssPlLoaderShow(titulo", "function ssHtEsc(s)"),
    slice("function ssPlMostrarItem(idx)", "// XpaceOS usa la configuración vigente"),
  ].join("\n");

  const mkEl = () => {
    const attrs = new Map();
    const cls = new Set();
    return {
      style: {},
      textContent: "",
      src: "",
      poster: "",
      muted: true,
      classList: {
        add: (c) => cls.add(c),
        remove: (...cs) => cs.forEach((c) => cls.delete(c)),
        toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)),
        contains: (c) => cls.has(c),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      removeAttribute: (k) => attrs.delete(k),
      pause() {},
      load() {},
      play() { return Promise.resolve(); },
    };
  };

  const els = {
    "#ssPlaylist": mkEl(),
    "#ssPlVideo": mkEl(),
    "#ssPlImg": mkEl(),
    "#ssPlFrame": mkEl(),
    "#ssPlEmpty": mkEl(),
    "#ssPlLoader": mkEl(),
    "#ssPlLoadTitle": mkEl(),
    "#ssPlLoadTxt": mkEl(),
    "#ssPlLoadDetail": mkEl(),
    "#ssPlLoadFill": mkEl(),
    "#ssPlLoadPct": mkEl(),
    "#ssCartaReloj": mkEl(),
    "#ssPlBadge": mkEl(),
    "#ssPlBadgeFill": mkEl(),
    "#ssPlBadgeText": mkEl(),
  };

  const timers = new Map();
  let tSeq = 0;
  let resolveFirstMedia = null;
  let onEstadoBg = null;
  const prefetchCalls = [];

  const items = [
    { id: "v1", titulo: "Primer vídeo", tipo: "video", url: "https://stock.admira.store/stock/1/v1.mp4", duracion: 10 },
    { id: "v2", titulo: "Segundo vídeo", tipo: "video", url: "https://stock.admira.store/stock/2/v2.mp4", duracion: 10 },
    { id: "i3", titulo: "Tercera imagen", tipo: "image", url: "https://stock.admira.store/stock/3/i3.jpg", duracion: 7 },
  ];
  const SS = { on: true, kind: "hashtag", demoDirector: false };
  const SS_HT = {
    hashtag: "admiraDirector",
    playlist: { label: "#admiraDirector", items },
    idx: 0, timer: 0, tok: 0, loadTick: 0, loadPct: 0, loadDone: false,
    discoEn: 0, discoTotal: 0, discoDescargando: false, discoPct: 0,
  };

  const mockCache = {
    obtenerMedia(url, opts) {
      return new Promise((resolve) => {
        resolveFirstMedia = () => {
          if (opts && opts.onProgress) opts.onProgress({ pct: 60, textoTamano: "1,2 MB / 2,0 MB" });
          resolve({ url: "blob:v1", esBlob: true, origen: "descargado" });
        };
      });
    },
    predescargarPlaylist(list, idx, opts) {
      prefetchCalls.push({ total: list.length, idx });
      onEstadoBg = opts && opts.onEstado;
      return Promise.resolve();
    },
    cancelarPredescarga() {},
    revocarBlob() {},
  };

  const ctx = vm.createContext({
    SS, SS_HT, URL, Date, Math, Number, String, Array,
    qs: (s) => els[s] || null,
    ssPlaylistActual: () => SS_HT.playlist,
    ssHashtagActual: () => "admiraDirector",
    ssTactil() {},
    ssToggleHud() {},
    window: { Win95MediaCache: mockCache, addEventListener() {} },
    setTimeout: (fn, ms) => { const id = ++tSeq; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => timers.delete(id),
    setInterval: (fn, ms) => { const id = ++tSeq; timers.set(id, { fn, ms, interval: true }); return id; },
    clearInterval: (id) => timers.delete(id),
  });
  vm.runInContext(code, ctx);

  // 1) Arranca el protector: la carta de ajuste RTVE se muestra inmediatamente con el reloj vivo
  ctx.ssStartHashtag();
  assert.equal(els["#ssPlLoader"].style.display, "none", "t1615u: sin pintar la carta hasta saber que hay que descargar");
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-progress"), "0/3");
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-state"), "descargando");
  assert.match(els["#ssPlBadgeText"].textContent, /descargando 0\/3/);
  assert.equal(prefetchCalls.length, 0, "no lanza background antes de tener el 1.er contenido");

  // 2) Termina la descarga del 1.er contenido y el vídeo entra en oncanplay -> desaparece la carta RTVE y arranca background
  resolveFirstMedia();
  assert.equal(els["#ssPlLoader"].style.display, "block", "t1615u: sin caché, la carta RTVE sale mientras baja el 1.er contenido");
  assert.match(els["#ssCartaReloj"].textContent, /^\d{2}:\d{2}:\d{2}$/);
  await new Promise((r) => setImmediate(r));
  assert.equal(els["#ssPlVideo"].src, "blob:v1");
  els["#ssPlVideo"].oncanplay();
  assert.equal(SS_HT.loadDone, true);
  for (const t of timers.values()) if (t.ms === 220) t.fn();
  assert.equal(els["#ssPlLoader"].style.display, "none", "la carta de ajuste desaparece en cuanto el 1.er contenido está listo");
  assert.equal(prefetchCalls.length, 1, "lanza la descarga del resto en segundo plano");

  // 3) Progresión en background actualiza x/n en #ssPlBadge hasta completar 3/3
  onEstadoBg({ enDisco: 1, totalCacheables: 3, descargandoUrl: items[1].url, pctActual: 45 });
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-progress"), "1/3");
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-state"), "descargando");
  assert.match(els["#ssPlBadgeText"].textContent, /descargando 1\/3 \(45%\)/);

  onEstadoBg({ enDisco: 2, totalCacheables: 3, descargandoUrl: items[2].url, pctActual: 80 });
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-progress"), "2/3");
  assert.match(els["#ssPlBadgeText"].textContent, /descargando 2\/3 \(80%\)/);

  onEstadoBg({ enDisco: 3, totalCacheables: 3, descargandoUrl: "", pctActual: 100 });
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-progress"), "3/3");
  assert.equal(els["#ssPlBadge"].getAttribute("data-cache-state"), "completo");
  assert.match(els["#ssPlBadgeText"].textContent, /en disco 3\/3/);
});

test("Win95: arranque limpio por defecto sin protector y limpieza de ?screensaver al recargar", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const slice = (a, b) => {
    const i = html.indexOf(a);
    const j = html.indexOf(b, i + a.length);
    assert.ok(i >= 0 && j > i, "no encontrado " + a);
    return html.slice(i, j);
  };
  assert.match(slice("function takeOver()", "function backToDemo()"), /lastInput=now\(\);/);
  assert.match(slice("function takeOver()", "function backToDemo()"), /ssStop\(\);/);

  const code = slice("function ssLimpiarUrlProtector()", "function ssStart()");
  const replaced = [];
  const ctx = vm.createContext({
    URL,
    location: { href: "https://www.admira.live/windows95/?screensaver=hashtag&v=r702&crt=0" },
    history: { replaceState: (_s, _t, u) => replaced.push(u) },
    MODE: "interactive",
    qs: () => null,
    ssKind: () => "hashtag",
    ssStart() {},
    openDisplayProps() {},
  });
  vm.runInContext(code, ctx);
  ctx.ssLimpiarUrlProtector();
  assert.deepEqual(replaced, ["/windows95/?v=r702&crt=0"]);

  // También limpia ?abrir=screensaver&modo=hashtag
  ctx.location.href = "https://www.admira.live/windows95/?abrir=screensaver&modo=hashtag";
  ctx.ssLimpiarUrlProtector();
  assert.equal(replaced[1], "/windows95/");
});
