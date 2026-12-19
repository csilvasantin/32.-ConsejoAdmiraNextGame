import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
} from './win95-protector-hashtag-lib.mjs';
import { SAVERS, normalizarSs, urlProtectorTv } from './win95-pantalla-lib.mjs';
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
  assert.ok(html.includes('<option value="hashtag">Playlist por #hashtag</option>'));
  assert.ok(html.includes('id="dispSsHashtag"'));
  assert.ok(html.includes('id="dispSsPlaylistList"'));
  assert.ok(html.includes('id="ssPlaylist"'));
  assert.ok(html.includes('/api/win95/protector-hashtags'));
});
