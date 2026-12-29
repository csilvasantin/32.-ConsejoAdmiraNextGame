import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { handle } from '../src/index.js';
const origin='https://icqgram-session-vault.internal';
const owner='a'.repeat(64), account='b'.repeat(32), session='fixture_session_'.repeat(24);
const token='fixture-cloudflare-token-not-real';
const env={ICQGRAM_CF_ACCOUNT_ID:account,ICQGRAM_SECRET_WRITER_TOKEN:token};
function request({method='POST',url=origin+'/session',user=owner,body={session},headers={}}={}) {
  const h=new Headers({'X-ICQGram-Owner':user,...headers});
  const options={method,headers:h};
  if(method!=='GET'&&body!==undefined&&body!==null){h.set('Content-Type','application/json');options.body=typeof body==='string'?body:JSON.stringify(body);}
  return new Request(url,options);
}
const good=()=>new Response(JSON.stringify({success:true,result:{name:'not-returned'},errors:[],messages:[]}),{headers:{'Content-Type':'application/json'}});
const endpoint='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/icqgram-live/secrets';
const output=async response=>({status:response.status,body:await response.json()});
function assertNoSecrets(response) {
  const serialized=JSON.stringify(response);
  assert.equal(serialized.includes(token),false);assert.equal(serialized.includes(session),false);assert.equal(serialized.includes(owner),false);assert.equal(serialized.includes(account),false);
}

test('private origin and valid owner required before touching configuration or Cloudflare',async()=>{
  const inputs=[
    {url:'https://public.example/session'}, {url:'http://icqgram-session-vault.internal/session'},
    {user:''},{user:'a'.repeat(63)},{user:'z'.repeat(64)},{user:owner+'/other'},
  ];
  for(const input of inputs){let calls=0;const actual=await output(await handle(request(input),env,async()=>{calls++;return good();}));assert.deepEqual(actual,{status:403,body:{ok:false,error:'not_authorized'}});assert.equal(calls,0);assertNoSecrets(actual);}
  const credentialsUrl = {url:'https://user:password@icqgram-session-vault.internal/session',headers:new Headers({'X-ICQGram-Owner':owner})};
  assert.equal((await output(await handle(credentialsUrl,env,good))).status,403);
});
test('only fixed session path and POST/DELETE methods',async()=>{
  const inputs=[{method:'GET',body:null},{method:'PUT'},{method:'PATCH'},{method:'OPTIONS',body:null},{url:origin+'/other'},{url:origin+'/session?script=other'},{url:origin+'/session#other'}];
  for(const input of inputs){let calls=0;const actual=await output(await handle(request(input),env,async()=>{calls++;return good();}));assert.equal(actual.body.error,'bad_request');assert.ok(actual.status===400||actual.status===405);assert.equal(calls,0);assertNoSecrets(actual);}
});
test('strict JSON schema and session alphabet/size, no client-chosen secret/script/account',async()=>{
  const bad=[{},null,[],{session:null},{session:42},{session:{}},{session:'x'.repeat(29)},{session:'x'.repeat(24001)},{session:'x'.repeat(40)+'\n'},{session:'x'.repeat(40)+'!'},
    {session,script:'other'},{session,name:'CUSTOM'},{session,account_id:'other'},{session,url:'https://example.test'},'{broken','{"session":"'+session+'","__proto__":{}}'];
  for(const body of bad){let calls=0;const actual=await output(await handle(request({body}),env,async()=>{calls++;return good();}));assert.equal(actual.body.error,'bad_request');assert.equal(calls,0);assertNoSecrets(actual);}
  const req=new Request(origin+'/session',{method:'POST',headers:{'X-ICQGram-Owner':owner,'Content-Type':'text/plain'},body:JSON.stringify({session})});
  assert.equal((await output(await handle(req,env,good))).status,415);
});
test('bounded reader rejects oversized declared and streamed bodies before Cloudflare',async()=>{
  let calls=0;const remote=async()=>{calls++;return good();};
  const declared=request({headers:{'Content-Length':'32769'}});
  assert.equal((await output(await handle(declared,env,remote))).status,413);
  const oversized=request({body:'{"session":"'+'a'.repeat(32768)+'"}'});
  assert.equal((await output(await handle(oversized,env,remote))).status,413);
  const chunks=[new TextEncoder().encode('{"session":"'),new Uint8Array(32768).fill(97),new TextEncoder().encode('"}')];
  const stream=new ReadableStream({pull(controller){const chunk=chunks.shift();if(chunk)controller.enqueue(chunk);else controller.close();}});
  const streamed=new Request(origin+'/session',{method:'POST',headers:{'X-ICQGram-Owner':owner,'Content-Type':'application/json'},body:stream,duplex:'half'});
  assert.equal((await output(await handle(streamed,env,remote))).status,413);assert.equal(calls,0);
});
test('unconfigured environment fails closed without echoing secret or account',async()=>{
  for(const config of [{},{ICQGRAM_CF_ACCOUNT_ID:'bad',ICQGRAM_SECRET_WRITER_TOKEN:token},{ICQGRAM_CF_ACCOUNT_ID:account,ICQGRAM_SECRET_WRITER_TOKEN:'short'}]){
    const actual=await output(await handle(request(),config,()=>{throw Error('must not fetch');}));assert.deepEqual(actual,{status:503,body:{ok:false,error:'configuration_required'}});assertNoSecrets(actual);
  }
});
test('POST writes only the fixed live Worker secret with strict owner-derived name',async()=>{
  const calls=[];
  const actual=await output(await handle(request(),env,async(url,options)=>{calls.push({url,options});return good();}));
  assert.deepEqual(actual,{status:200,body:{ok:true}});assertNoSecrets(actual);assert.equal(calls.length,1);
  const {url,options}=calls[0];assert.equal(url,endpoint);assert.equal(options.method,'PUT');assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(options.headers,{Authorization:'Bearer '+token,'Content-Type':'application/json'});
  assert.deepEqual(JSON.parse(options.body),{name:'ICQGRAM_SESSION_'+owner.toUpperCase(),type:'secret_text',text:session});
  assert.equal(actual.body.result,undefined);
});
test('DELETE targets the same owner-derived secret and accepts no request body',async()=>{
  const calls=[];
  const actual=await output(await handle(request({method:'DELETE',body:null}),env,async(url,options)=>{calls.push({url,options});return good();}));
  assert.deepEqual(actual,{status:200,body:{ok:true}});assertNoSecrets(actual);assert.equal(calls[0].url,endpoint+'/ICQGRAM_SESSION_'+owner.toUpperCase());assert.equal(calls[0].options.method,'DELETE');assert.equal(calls[0].options.body,undefined);
  assert.equal((await output(await handle(request({method:'DELETE',body:{session}}),env,good))).body.error,'bad_request');
});
test('DELETE is idempotent when a prior attempt already removed the fixed secret',async()=>{
  const missing=()=>new Response('private not-found details',{status:404});
  assert.deepEqual(await output(await handle(request({method:'DELETE',body:null}),env,missing)),{status:200,body:{ok:true}});
  assert.deepEqual(await output(await handle(request(),env,missing)),{status:503,body:{ok:false,error:'session_persist_failed'}});
});
test('Cloudflare errors, malformed/oversized responses and exceptions are sanitized',async()=>{
  const leak=token+' '+session+' private backend stack';
  const outputs=[()=>new Response(JSON.stringify({success:false,errors:[{message:leak}]})),()=>new Response(leak,{status:403}),()=>new Response(leak),()=>new Response('{"success":true,"ignored":"'+'x'.repeat(32768)+'"}'),()=>new Response(null,{status:302,headers:{Location:'https://elsewhere.test'}}),()=>{throw Error(leak);}];
  for(const remote of outputs){const actual=await output(await handle(request(),env,remote));assert.deepEqual(actual,{status:503,body:{ok:false,error:'session_persist_failed'}});assertNoSecrets(actual);}
});
test('responses prohibit caching and expose no backend metadata or CORS',async()=>{
  const response=await handle(request(),env,good);assert.match(response.headers.get('Cache-Control'),/no-store/);assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);assert.match(response.headers.get('X-Robots-Tag'),/noindex/);assert.deepEqual(await response.json(),{ok:true});
});
test('default Worker fetch does not mistake ExecutionContext for the injected fetch function',async()=>{
  const real=globalThis.fetch;let calls=0;
  try{globalThis.fetch=async()=>{calls++;return good();};const actual=await output(await worker.fetch(request(),env,{waitUntil(){}}));assert.deepEqual(actual,{status:200,body:{ok:true}});assert.equal(calls,1);}finally{globalThis.fetch=real;}
});
test('deployment has no public entry points or telemetry and pins Wrangler',()=>{
  const config=readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8');
  assert.match(config,/workers_dev\s*=\s*false/);assert.match(config,/preview_urls\s*=\s*false/);assert.match(config,/\[observability\]\s*enabled\s*=\s*false/);assert.doesNotMatch(config,/^\s*(routes?|\[\[routes\]\])\s*[=\[]/m);
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));assert.equal(pkg.devDependencies.wrangler,'4.177.0');
});
