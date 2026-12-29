import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { esPublico } from './functions/_puerta.js';
const html = fs.readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('// Live no participa en ICQ_FOLD'), html.indexOf('function wireIcq(){'));
const markup = html.slice(html.indexOf('<section id="icqLive"'), html.indexOf('<div id="clist"></div>', html.indexOf('<section id="icqLive"')));
function mount({ available = true, configured = true, webStatus = 200, legacy = true, preference = null, language = 'es', pending = null } = {}) {
  const nodes = new Map(), listeners = {}, store = new Map(), requests = [];
  if (preference) store.set('icqgram.live.prefiereLegacy', preference);
  store.set('admira-idioma', language);
  const q = key => {
    if (key === '#icqLiveView iframe') return q('#icqLiveView').children[0] || null;
    if (!nodes.has(key)) nodes.set(key, { hidden: false, children: [], attrs: {}, textContent: '', clicks: 0,
      setAttribute(k,v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
      replaceChildren(...children) { this.children = children; children.forEach(n => { n.parentNode = this; }); },
      click() { this.clicks++; this.onclick?.(); }, scrollIntoView() {}, focus() {} });
    return nodes.get(key);
  };
  q('#icqLiveBody').hidden = true; q('#icqLegacy').hidden = !legacy;
  const document = { hidden: false, documentElement: { lang: language }, createElement: tag => ({ tag, contentWindow: {} }), addEventListener(k,f) { listeners[k] = f; } };
  const window = { location: { origin: 'https://www.admira.live' }, addEventListener(k,f) { listeners[k] = f; } };
  const state = { available, configured, webStatus };
  const context = { qs: q, document, window, icqgLive: () => true, setTimeout, clearTimeout, Promise, AbortController,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,String(v)), removeItem: k => store.delete(k) },
    fetch: (url, options) => { requests.push({url,options}); return pending || (state.available ? Promise.resolve({ ok: state.webStatus === 200, json: async () => ({ ok: true, cloud: true, configured: state.configured, authorized: false }) }) : Promise.reject(Error('offline'))); } };
  vm.runInNewContext(block, context); context.wireIcqLive();
  const open = () => { if (q('#icqLiveBody').hidden) q('#icqLiveToggle').onclick(); };
  return { q, context, listeners, store, requests, state, document, window, open };
}

test('Live uses authenticated cloud endpoints and contains no local connector flow', () => {
  assert.match(markup, /id="icqLiveToggle" aria-expanded="false"/);
  assert.match(markup, /id="icqLiveBody" hidden/);
  assert.doesNotMatch(block + markup, /127\.0\.0\.1|localhost|Iniciar\.cmd|icqgram-live\.zip|loopback-network|local-network-access|no-cors/);
  assert.match(html, /function closeIcq\(\)\{\s*icqLiveFold/);
  assert.match(html, /function minimize\(key\)\{ if\(key==='icq'\) icqLiveFold/);
  for (const path of ['/icqgram-live/', '/icqgram-live/live.js', '/windows95/icqgram-live/instalar.ps1', '/windows95/icqgram-live.zip']) assert.equal(esPublico(path), false, path + ' requires login');
});
test('opens only on request, admits Telegram login, folds and removes the private frame', async () => {
  for (const event of ['click', 'visibilitychange', 'pagehide']) {
    const m = mount(); m.open(); assert.equal(m.requests.length, 0);
    assert.equal(await m.context.icqLiveConectar(), true);
    assert.equal(m.requests[0].url, '/api/win95/icqgram-live/status');
    assert.equal(m.requests[0].options.credentials, 'same-origin');
    assert.equal(m.requests[0].options.cache, 'no-store');
    const frame = m.q('#icqLiveView').children[0]; assert.equal(frame.src, '/icqgram-live/?lang=es'); assert.equal(frame.allow, undefined);
    frame.onload(); assert.equal(frame.className, '');
    if (event === 'click') m.q('#icqLiveToggle').onclick();
    else { m.document.hidden = true; m.listeners[event](); }
    assert.equal(m.q('#icqLiveView').children.length, 0); assert.equal(m.q('#icqLiveToggle').attrs['aria-expanded'], 'false');
  }
});
test('fail closed when cloud is unavailable, unconfigured or web login expired; Legacy stays usable', async () => {
  for (const options of [{ available:false }, { configured:false }, { webStatus:401 }]) {
    const m = mount(options); m.open(); assert.equal(await m.context.icqLiveConectar(), false);
    assert.equal(m.q('#icqLiveView').children.length, 0); assert.equal(m.q('#icqLiveAviso').hidden, false);
    m.q('#icqLiveUsarLegacy').onclick(); assert.equal(m.q('#icqLegacyTog').clicks, 1);
    assert.equal(m.store.get('icqgram.live.prefiereLegacy'), '1');
  }
});
test('late status response cannot restore a frame after folding', async () => {
  let resolve;
  const m = mount({ pending: new Promise(r => { resolve = r; }) }); m.open(); const connecting = m.context.icqLiveConectar();
  m.context.icqLiveFold(); resolve({ok:true,json:async()=>({ok:true,cloud:true,configured:true})});
  assert.equal(await connecting,false); assert.equal(m.q('#icqLiveView').children.length,0);
});
test('stored Legacy preference avoids cloud calls and can be reset', () => {
  const m = mount({ preference:'1' }); m.open(); assert.equal(m.q('#icqLivePref').hidden,false); assert.equal(m.requests.length,0);
  m.q('#icqLiveVolverLive').onclick(); assert.equal(m.store.has('icqgram.live.prefiereLegacy'),false); assert.equal(m.q('#icqLiveIntro').hidden,false);
});
test('Legacy unavailable is explained, and only the active same-origin frame can request it', async () => {
  const missing = mount({legacy:false}); missing.open(); missing.context.icqLiveAbrirLegacy(); assert.equal(missing.q('#icqLiveSinLegacy').hidden,false); assert.equal(missing.store.has('icqgram.live.prefiereLegacy'),false);
  const m = mount(); m.open(); await m.context.icqLiveConectar(); const frame = m.q('#icqLiveView').children[0]; frame.onload();
  const event = {origin:m.window.location.origin,source:frame.contentWindow,data:{type:'icqgram-live:legacy'}};
  m.listeners.message({...event,origin:'https://example.test'}); assert.equal(m.q('#icqLegacyTog').clicks,0);
  m.listeners.message({...event,source:{}}); assert.equal(m.q('#icqLegacyTog').clicks,0);
  m.listeners.message(event); assert.equal(m.q('#icqLegacyTog').clicks,1);
});
test('Live status, actions and frame are translated into English', async () => {
  const m = mount({language:'en'}); m.open(); await m.context.icqLiveConectar(); const frame = m.q('#icqLiveView').children[0]; frame.onload();
  assert.equal(frame.src,'/icqgram-live/?lang=en'); assert.equal(m.q('#icqLiveUsarLegacy').textContent,'Use Legacy'); assert.equal(m.q('#icqLiveFalloTitulo').textContent,'Live is unavailable right now');
});
