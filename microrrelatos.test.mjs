import test from 'node:test';
import assert from 'node:assert/strict';
import { COOKIE, emitir } from './functions/_puerta.js';
import { onRequestGet } from './functions/demos/microrrelatos.js';
import { listDemos } from './win95-demos-lib.mjs';

test('Stock 3338 · guion y descarga requieren sesión y comparten los ocho cortes', async () => {
  const demo = listDemos().find(d=>d.id==='microrrelatos-3338');
  const env = { PUERTA_FIRMA: crypto.randomUUID() };
  const cookie = COOKIE+'='+(await emitir(env.PUERTA_FIRMA,'persona','test')).valor;
  const get = (query, headers) => onRequestGet({ env, request: new Request('https://www.admira.live'+demo.url+query,{ headers }) });
  for (const q of ['', '?format=json']) {
    assert.equal((await get(q)).status,401);
    assert.match((await get(q,{cookie})).headers.get('cache-control'), /no-store/);
  }
  const html = await (await get('',{cookie})).text();
  const b = await (await get('?format=json',{cookie})).json();
  assert.equal(b.shots.length,8);
  assert.equal(b.audio,false);
  assert.equal(b.character.count,1);
  assert.equal(b.shots.filter(s=>s.reveal).length,1);
  let frame=1;
  for (const s of b.shots) {
    assert.equal(s.frame_start,frame);
    assert.equal(s.product_visible,frame>=265);
    assert.ok(html.includes('data-end="'+s.frame_end+'"'));
    frame=s.frame_end+1;
  }
  assert.equal((frame-1)/b.fps,20);
});
import { onRequest } from './functions/_middleware.js';
test('la puerta ofrece login sin filtrar el guion y deja pasar la sesión', async () => {
  const env = { PUERTA_FIRMA:crypto.randomUUID(), ASSETS:{ fetch: async()=>new Response(null,{status:404}) } };
  const cookie = COOKIE+'='+(await emitir(env.PUERTA_FIRMA,'persona','test')).valor;
  for (const q of ['', '?format=json']) {
    for (const auth of [false,true]) {
      const request = new Request('https://www.admira.live/demos/microrrelatos'+q,
        { headers:{ accept:'text/html',cookie:auth?cookie:'' } });
      const res = await onRequest({request,env,next:()=>onRequestGet({request,env})});
      assert.equal(res.status,auth?200:401);
      assert.equal((await res.text()).includes('El sombrero de las cinco'),auth);
    }
  }
});
