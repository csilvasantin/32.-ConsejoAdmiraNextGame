import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from './functions/api/pong-ranking.js';
test('ranking proxy uses fixed upstream, forwards session, never returns cacheable data', async()=>{
  const fake=mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url.origin,'https://admira.tv');
    assert.equal(url.pathname,'/pong-control/api/ranking');
    assert.equal(url.searchParams.get('day'),'2026-12-30');
    assert.equal(options.headers.cookie,'test=value');
    assert.equal(options.headers['x-pong-login'],'live');
    return Response.json({ok:true,rows:[]});
  });
  try {
    const result=await onRequestGet({request:new Request('https://www.admira.live/api/pong-ranking?day=2026-12-30',{headers:{cookie:'test=value'}})});
    assert.equal(result.status,200); assert.equal(result.headers.get('cache-control'),'private, no-store');
    assert.equal(result.headers.get('access-control-allow-origin'),null);
  } finally { fake.mock.restore(); }
});
test('state proxy shares the existing login validation and cannot target arbitrary routes',async()=>{
  const fake=mock.method(globalThis,'fetch',async(url)=>{
    assert.equal(url.pathname,'/pong-control/api/state');return Response.json({ok:false},{status:401});
  });
  try {assert.equal((await onRequestGet({request:new Request('https://www.admira.live/api/pong-ranking?op=state')})).status,401);} finally{fake.mock.restore();}
});
test('proxy fails closed on upstream redirect and network failure',async()=>{
  const fake=mock.method(globalThis,'fetch',async()=>new Response('private',{status:302,headers:{location:'/login'}}));
  try {
    const req={request:new Request('https://www.admira.live/api/pong-ranking')};
    const r=await onRequestGet(req);assert.equal(r.status,502);assert.equal(await r.text(),'{"ok":false}');
    fake.mock.mockImplementation(async()=>{throw Error('offline')});
    assert.equal((await onRequestGet(req)).status,502);
  } finally{fake.mock.restore();}
});
