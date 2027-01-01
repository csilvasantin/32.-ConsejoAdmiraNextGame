import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { onRequestGet, onRequestPost, onRequestDelete, validPair } from './functions/api/win95/streamdeck-comparativa.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const reader='r'.repeat(48),writer='w'.repeat(48);
const env={STREAMDECK_TWIN_READ_TOKEN:reader,STREAMDECK_CAPTURE_WRITE_TOKEN:writer,STREAMDECK_LECTURA_KEY:'test-upstream'};
const url='https://www.admira.live/api/win95/streamdeck-comparativa';
const image='data:image/png;base64,iVBORw0KGgoAAA==';
const req=(token,method='GET',body)=>new Request(url,{method,headers:token?{authorization:'Bearer '+token}:{},...(body?{body:JSON.stringify(body)}:{})});
test('unauthenticated requests cannot read or write, and reader cannot upload',async()=>{
 for(const token of [null,'bad',writer])assert.equal((await onRequestGet({request:new Request(url+'?live=1',{headers:token?{authorization:'Bearer '+token}:{}}),env})).status,401);
 for(const token of [null,reader])assert.equal((await onRequestPost({request:req(token,'POST',{}),env})).status,401);
 assert.equal(onRequestDelete().status,405);
});
test('reader sees only twin and cannot read private archive or use query credentials',async()=>{
 assert.equal((await onRequestGet({request:req(reader),env,fetchImpl:async()=>new Response('{}')})).status,401);
 assert.equal((await onRequestGet({request:new Request(url+'?live=1&token='+reader),env})).status,401);
});
test('live is inert, uses fixed upstream, never forwards reader secret and never follows redirects',async()=>{
 let count=0;
 const response=await onRequestGet({request:new Request(url+'?live=1',{headers:{authorization:'Bearer '+reader}}),env,fetchImpl:async(u,init)=>{
 count++;assert.equal(u,'https://www.admira.store/objeto/stream-deck/api/face.png');assert.equal(init.redirect,'error');assert.equal(init.headers['X-Streamdeck-Lectura'],'test-upstream');assert.ok(!JSON.stringify(init).includes(reader));
 return new Response(Uint8Array.from([137,80,78,71,13,10,26,10]),{headers:{'content-type':'image/png'}});
 }});
 assert.equal(response.status,200);assert.equal(count,1);
 const html=await response.text();assert.ok(!html.includes(reader));assert.ok(!/<script|<button|<iframe|<form/.test(html));assert.match(response.headers.get('content-security-policy'),/sandbox/);
});
test('freshness, skew and typed embedded images are required',()=>{
 const t=Date.now(),d={physical:image,twin:image,physicalAt:t,twinAt:t};
 assert.ok(validPair(d,t));
 for(const bad of [{physical:'https://example.test/a.png'},{twin:'data:image/svg+xml;base64,abc'},{physicalAt:t-61000},{physicalAt:t-11000},{twinAt:t+10000}])assert.equal(validPair({...d,...bad},t),false);
});
test('upload is scoped, private, expires and drops unrecognized data',async()=>{
 const saved=[];const t=Date.now();
 const response=await onRequestPost({request:req(writer,'POST',{physical:image,twin:image,physicalAt:t,twinAt:t,secret:'not retained'}),env:{...env,RECORTE_KV:{put:async(...a)=>saved.push(a)}}});
 assert.equal(response.status,201);assert.equal(saved.length,1);assert.equal(saved[0][2].expirationTtl,604800);assert.ok(!saved[0][1].includes('secret'));assert.equal(response.headers.get('cache-control'),'private, no-store');
 assert.equal((await onRequestPost({request:req(writer,'POST',{}),env:{...env,STREAMDECK_TWIN_READ_TOKEN:writer}})).status,503);
});
test('oversize streams and invalid upstream types fail closed',async()=>{
 const response=await onRequestPost({request:new Request(url,{method:'POST',headers:{authorization:'Bearer '+writer},body:'a'.repeat(5_700_001)}),env:{...env,RECORTE_KV:{}}});assert.equal(response.status,413);
 const live=await onRequestGet({request:new Request(url+'?live=1',{headers:{authorization:'Bearer '+reader}}),env,fetchImpl:async()=>new Response('<script></script>',{headers:{'content-type':'text/html'}})});assert.equal(live.status,502);
});
test('Win95 Demos has a private same-origin comparison entry',async()=>{
 const {listDemos}=await import('./win95-demos-lib.mjs');
 const d=listDemos().find(d=>d.id==='streamdeck-comparativa');
 assert.equal(d.url,'/api/win95/streamdeck-comparativa');assert.match(d.label,/Capturas \/ Captures/);
});
