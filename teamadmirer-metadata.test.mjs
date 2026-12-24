import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshot, enrichMetadata, projectFleet, safeTags, SOURCE_URLS } from './functions/_teamadmirer.mjs';

const NOW = Date.parse('2026-12-24T11:00:00Z');
const empty = () => ({ project: '', circuit: '', playlist: '', tags: [], sources: [] });
const location = { id: '', name: '', city: '', country: '', lat: null, lng: null };
function fixture(overrides = {}) {
  const data = {
    [SOURCE_URLS.presence]: { presence: [] },
    [SOURCE_URLS.fleet]: { machines: [] },
    [SOURCE_URLS.signage]: { screens: [] },
    [SOURCE_URLS.grid]: { ok: true, screens: [] },
    [SOURCE_URLS.biz]: { locations: [] },
    ...overrides,
  };
  const calls = [];
  return { calls, fetcher: async (url, init) => {
    calls.push({ url, init });
    if (Object.hasOwn(data, url)) return data[url] instanceof Response ? data[url] : Response.json(data[url]);
    if (url.startsWith('https://api.admira.store/signage/now?screen=')) return Response.json({ ok: true, screen: new URL(url).searchParams.get('screen'), lastSeen: null });
    return new Response(null, { status: 503 });
  } };
}

test('missing metadata stays empty; names, device identifiers and addresses cannot invent a project or coordinates', async () => {
  const f = fixture({ [SOURCE_URLS.grid]: { ok: true, screens: [{ screen: 'madrid-project-screen', name: 'Barcelona · Alcampo' }] } });
  const snapshot = await buildSnapshot({ fetchImpl: f.fetcher, now: NOW });
  for (const d of snapshot.devices) {
    assert.equal(d.project, ''); assert.equal(d.circuit, ''); assert.equal(d.playlist, '');
    assert.deepEqual(d.tags, []); assert.deepEqual(d.location, location);
  }
  assert.equal(snapshot.devices.find(d => d.id === 'signage:madrid-project-screen').state, 'unknown');
});

test('inventory circuit and exact admira.biz identity provide real geolocation without enlarging device inventory', async () => {
  const f = fixture({
    [SOURCE_URLS.grid]: { ok: true, screens: [{ screen: 'alcampo-12-de-octubre', name: 'Alcampo Supermercado Doce de Octubre', circuit: 'alcampo' }] },
    [SOURCE_URLS.biz]: { locations: [
      { id: 'alcampo-12-de-octubre', name: 'Alcampo Supermercado Doce de Octubre', coords: [-0.87797, 41.63516], city: 'Zaragoza', country: 'España', n: 2 },
      { id: 'unrelated', name: 'Another venue', coords: [10, 20], n: 4000 },
    ] },
  });
  const result = await buildSnapshot({ fetchImpl: f.fetcher, now: NOW });
  const d = result.devices.find(d => d.id === 'signage:alcampo-12-de-octubre');
  assert.equal(d.project, ''); assert.equal(d.circuit, 'alcampo'); assert.equal(d.state, 'unknown');
  assert.deepEqual(d.location, { id: 'alcampo-12-de-octubre', name: 'Alcampo Supermercado Doce de Octubre', city: 'Zaragoza', country: 'España', lat: 41.63516, lng: -0.87797 });
  assert.ok(d.sources.includes('biz')); assert.equal(result.devices.some(d => /unrelated/.test(d.id)), false);
  assert.equal(f.calls.some(c => c.url.endsWith('screen=alcampo-12-de-octubre')), false);
});

test('explicit signage loc joins admira.biz while a matching name alone cannot join', () => {
  const catalog = new Map([['venue-id', { id: 'venue-id', name: 'Venue', coords: [2, 41] }]]);
  const joined = enrichMetadata(empty(), [{ loc: 'venue-id', locName: 'Measured room' }], catalog, 'some-player');
  assert.equal(joined.location.id, 'venue-id'); assert.equal(joined.location.name, 'Measured room');
  assert.equal(joined.location.lat, 41); assert.equal(joined.location.lng, 2);
  const unjoined = enrichMetadata(empty(), [{ name: 'Venue', city: 'Venue' }], catalog, 'another-screen');
  assert.equal(unjoined.location.id, ''); assert.equal(unjoined.location.lat, null); assert.equal(unjoined.location.lng, null);
});

test('only complete finite numeric coordinate pairs in range are accepted, including genuine zero', () => {
  for (const bad of [
    { lat: null, lng: null }, { lat: '', lng: '' }, { lat: '41', lng: '2' },
    { lat: true, lng: false }, { lat: 41 }, { lng: 2 }, { lat: 91, lng: 2 }, { lat: 41, lng: 181 },
    { lat: Infinity, lng: 2 }, { lat: NaN, lng: 2 }, { coords: [null, null] }, { coords: [2] },
  ]) {
    const result = enrichMetadata(empty(), [{ location: bad }]);
    assert.equal(result.location.lat, null, JSON.stringify(bad)); assert.equal(result.location.lng, null, JSON.stringify(bad));
  }
  assert.deepEqual(enrichMetadata(empty(), [{ location: { lat: 0, lng: 0 } }]).location, { ...location, lat: 0, lng: 0 });
  const separate = enrichMetadata(empty(), [{ lat: 41 }, { lng: 2 }]);
  assert.equal(separate.location.lat, null); assert.equal(separate.location.lng, null);
});


test('conflicting explicit location IDs cannot attach another venue coordinates', () => {
  const d = enrichMetadata(empty(), [{ location: { id: 'venue-a', name: 'A' } }, { location: { id: 'venue-b', name: 'B', lat: 41, lng: 2 } }]);
  assert.deepEqual(d.location, { ...location, id: 'venue-a', name: 'A' });
});

test('real metadata supports both inventory language schemas and exact unchanged tags', () => {
  const out = enrichMetadata(empty(), [
    { proyecto: { nombre: 'ignored', name: 'Project A' }, circuito: 'Circuit B', playlist: { name: 'Queue C' }, etiquetas: ['#AdmiraMediaPlayer', 'Niño', 'tag:ES'], ubicacion: { id: 'office', nombre: 'Oficina', ciudad: 'Barcelona', pais: 'España', lat: 41.4, lng: 2.1 } },
    { tags: ['#AdmiraMediaPlayer', 'niño'], metadata: { tags: ['#TagWithCase'] } },
  ]);
  assert.equal(out.project, 'Project A'); assert.equal(out.circuit, 'Circuit B'); assert.equal(out.playlist, 'Queue C');
  assert.deepEqual(out.tags, ['#AdmiraMediaPlayer', 'Niño', 'tag:ES', 'niño', '#TagWithCase']);
  assert.deepEqual(out.location, { id: 'office', name: 'Oficina', city: 'Barcelona', country: 'España', lat: 41.4, lng: 2.1 });
  assert.deepEqual(safeTags(['', null, '#AdmiraMediaPlayer', '<b>tag</b>', 'private@example.com', '192.168.1.1', 'aa:bb:cc:dd:ee:ff', 'Bearer secret', 'x'.repeat(121)]), ['#AdmiraMediaPlayer']);
});

test('current playback, stored inventory metadata and envivo screen tags retain separate meanings', async () => {
  const f = fixture({
    [SOURCE_URLS.signage]: { screens: [{ screen: 'iphone17-mupi', last_seen: NOW - 1000, loc: 'room' }] },
    [SOURCE_URLS.grid]: { ok: true, screens: [{ screen: 'iphone17-mupi', circuit: 'Confirmed circuit', tags: ['#AdmiraMediaPlayer'] }] },
    'https://api.admira.store/signage/now?screen=iphone17-mupi': {
      ok: true, screen: 'iphone17-mupi', lastSeen: NOW - 1000,
      item: { title: 'Observed clip', playlist: { name: 'Observed queue' }, playback: { state: 'paused', observedAt: NOW - 1000 } }, health: { status: 'paused' },
    },
    'https://admira.tv/api/playlist?screen=iphone17-mupi&player=1&lang=es': {
      ok: true, draft: { screen: 'iphone17-mupi', name: 'Venue music' },
      screenTags: ['proyecto:admiranext', 'circuito:starbucks-hilo-musical', '#Case'], routingTags: ['idioma:es'],
    },
  });
  const d = (await buildSnapshot({ fetchImpl: f.fetcher, now: NOW })).devices.find(d => d.id === 'signage:iphone17-mupi');
  assert.equal(d.state, 'paused'); assert.equal(d.playlist, 'Observed queue'); assert.equal(d.project, 'admiranext'); assert.equal(d.circuit, 'Confirmed circuit');
  assert.ok(d.alerts.includes('player_stopped'));
  assert.deepEqual(d.tags, ['#AdmiraMediaPlayer', 'proyecto:admiranext', 'circuito:starbucks-hilo-musical', '#Case', 'idioma:es']);
  const mismatched = fixture({ 'https://admira.tv/api/playlist?screen=iphone17-mupi&player=1&lang=es': { ok: true, draft: { screen: 'other-screen', name: 'Wrong queue' }, screenTags: ['proyecto:wrong'] } });
  const rejected = (await buildSnapshot({ fetchImpl: mismatched.fetcher, now: NOW })).devices.find(d => d.id === 'signage:iphone17-mupi');
  assert.equal(rejected.project, ''); assert.deepEqual(rejected.tags, []); assert.equal(rejected.playlist, '');
});

test('fleet aliases keep declared project and textual location without inventing city coordinates', () => {
  const result = projectFleet([{ machine: 'MacBookPro16', updated: NOW / 1000 - 20, project: 'Current project', tags: ['#AdmiraMediaPlayer'] }],
    [{ id: 'admira-macbookpro16', lastSeen: NOW - 1000, project: 'Registered project', location: 'Madrid' }], NOW, true, true);
  const d = result.find(d => d.id === 'fleet:mbp16');
  assert.equal(d.project, 'Registered project'); assert.equal(d.state, 'online'); assert.equal(d.location.name, 'Madrid');
  assert.equal(d.location.city, ''); assert.equal(d.location.lat, null); assert.equal(d.location.lng, null); assert.deepEqual(d.tags, ['#AdmiraMediaPlayer']);
});

test('metadata allowlist rejects addresses, email, URLs and secret-shaped values at every depth', () => {
  const out = enrichMetadata(empty(), [{ project: 'private@example.com', circuit: '10.0.0.1', playlist: 'Bearer hidden',
    tags: ['aa-bb-cc-dd-ee-ff', 'token=hidden', '#Safe'], location: { id: 'https://private.local', name: 'secret=hidden', city: '2001:db8::1', country: 'password:hidden', lat: 41, lng: 2 },
    ip: '192.168.1.1', email: 'private@example.com', secret: 'never-return', metadata: { project: 'api_key=hidden' } }]);
  assert.equal(out.project, ''); assert.equal(out.circuit, ''); assert.equal(out.playlist, ''); assert.deepEqual(out.tags, ['#Safe']);
  assert.deepEqual(out.location, { ...location, lat: 41, lng: 2 });
  assert.doesNotMatch(JSON.stringify(out), /private|hidden|never-return|192\.168|2001:db8|aa-bb/);
});

test('182+ configured devices stay available and grouped when admira.biz fails or exceeds the source byte limit', async () => {
  for (const bad of [new Response(null, { status: 503 }), new Response('{}', { headers: { 'Content-Length': String(2 * 1024 * 1024 + 1) } })]) {
    const f = fixture({
      [SOURCE_URLS.grid]: { ok: true, screens: Array.from({ length: 182 }, (_, i) => ({ screen: 'registered-' + i, circuit: i % 2 ? 'Circuit A' : 'Circuit B', tags: ['#AdmiraMediaPlayer'] })) },
      [SOURCE_URLS.biz]: bad,
    });
    const result = await buildSnapshot({ fetchImpl: f.fetcher, now: NOW });
    assert.equal(result.devices.filter(d => /^signage:registered-/.test(d.id)).length, 182);
    assert.equal(result.devices.filter(d => d.circuit === 'Circuit A').length, 91);
    assert.equal(result.devices.filter(d => d.circuit === 'Circuit B').length, 91);
    assert.equal(result.sources.find(s => s.id === 'biz').status, 'degraded');
    assert.ok(result.devices.filter(d => /^signage:registered-/.test(d.id)).every(d => d.state === 'unknown'));
    assert.ok(f.calls.length < 50);
  }
});
