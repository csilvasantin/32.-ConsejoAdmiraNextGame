import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost, onRequestGet} from './functions/api/council/diseno.js';
const id='33333333-3333-4333-8333-333333333333', sujeto='a'.repeat(32), otro='b'.repeat(32);
const vale='c'.repeat(40)+'.'+'d'.repeat(43);
function entorno() {
 const records=new Map();
 return {records,env:{ADMIRA_TELEGRAM_PANEL_KEY:'fixture-panel',CHAT_KV:{
  get:async(k,type)=>{const s=records.get(k);return type==='json'&&s?JSON.parse(s):s||null;},put:async(k,v)=>records.set(k,v),
 }}};
}
const req=(method='POST',v=vale)=>new Request('https://www.admira.live/api/council/diseno'+(method==='GET'?'?id='+id:''),{
 method,headers:{'Content-Type':'application/json',...(v?{'X-Studio-Vale':v}:{})},...(method==='POST'?{body:JSON.stringify({id,encargo:'Logo Adobe'})}:{}),
});
const red=(quien,llamadas=[])=>async(url,op)=>{
 llamadas.push({url,op});
 if(url==='https://www.admira.studio/api/council/vale') return quien?Response.json({ok:true,sujeto:quien}):Response.json({ok:false},{status:401});
 if(url.endsWith('/bot-inbox')) return Response.json({ok:true,owner_verified:true,id:71});
 if(url.endsWith('/bot-inbox/71')) return Response.json({item:{id:71,target_persona:'Disney',target_machine:'grokbot',status:'ack'}});
 return Response.json({despertado:true});
};
test('un vale confirmado por admira.studio encarga a Disney y dice de dónde viene',async()=>{
 const {env,records}=entorno(), llamadas=[];
 const r=await onRequestPost({request:req(),env,fetchImpl:red(sujeto,llamadas)});
 assert.equal(r.status,202);assert.equal((await r.json()).encargo,71);
 assert.deepEqual(llamadas.map(x=>x.url),['https://www.admira.studio/api/council/vale','https://bot.yokup.com/api/bot-inbox','https://mcp.admira.live/consejero/despertar']);
 assert.equal(llamadas[0].op.redirect,'manual');assert.deepEqual(JSON.parse(llamadas[0].op.body),{vale});
 const enviado=JSON.parse(llamadas[1].op.body);
 assert.equal(enviado.from,'Creativito · admira.studio');assert.equal(enviado.target_persona,'Disney');
 assert.equal(JSON.parse(records.get('creativito:disney:v1:'+id)).owner,'studio:'+sujeto);
 assert.equal(JSON.stringify(llamadas.slice(1)).includes(vale),false,'el vale no sale hacia la bandeja');
});
test('vale rechazado, con mala forma o sin vale: no se encarga nada',async()=>{
 const {env}=entorno();
 let n=0;const rechaza=async url=>{n++;assert.equal(url,'https://www.admira.studio/api/council/vale');return Response.json({ok:false},{status:401});};
 assert.equal((await onRequestPost({request:req(),env,fetchImpl:rechaza})).status,401);assert.equal(n,1);
 for(const malo of ['x','a.b','../..',vale+'.x']) assert.equal((await onRequestPost({request:req('POST',malo),env,fetchImpl:()=>assert.fail('mala forma')})).status,401);
 assert.equal((await onRequestPost({request:req('POST',''),env,fetchImpl:()=>assert.fail('sin identidad')})).status,401);
});
test('un vale malo no cae en otra identidad aunque la petición traiga también un token de máquina',async()=>{
 const {env}=entorno();env.COUNCIL_MACHINE_TOKEN='fixture-machine-token-not-a-secret';
 const r=req();r.headers.set('X-Council-Token',env.COUNCIL_MACHINE_TOKEN);
 assert.equal((await onRequestPost({request:r,env,fetchImpl:red(null)})).status,401);
});
test('si admira.studio no responde o contesta otra cosa, no se encarga nada',async()=>{
 for(const fetchImpl of [async()=>{throw Error('caído');},async()=>new Response('x',{status:500}),async()=>new Response(null,{status:302,headers:{location:'https://example.com'}})]){
  const r=await onRequestPost({request:req(),env:entorno().env,fetchImpl});assert.equal(r.status,503);assert.match((await r.json()).error,/No se ha enviado nada/);
 }
 for(const cuerpo of [{ok:true},{ok:true,sujeto:'persona@example.com'},{ok:'sí',sujeto}]){
  let n=0;const r=await onRequestPost({request:req(),env:entorno().env,fetchImpl:async()=>{n++;return Response.json(cuerpo);}});assert.equal(r.status,401);assert.equal(n,1);
 }
});
test('cada persona de admira.studio solo consulta sus encargos',async()=>{
 const {env}=entorno();await onRequestPost({request:req(),env,fetchImpl:red(sujeto)});
 assert.equal((await (await onRequestGet({request:req('GET'),env,fetchImpl:red(sujeto)})).json()).estado,'ack');
 assert.equal((await onRequestGet({request:req('GET'),env,fetchImpl:red(otro)})).status,404);
});
test('rechazo previo al envío lleva code «sin_entrega»; un fallo tras enviar no (revisión #8322)',async()=>{
 const caido=await onRequestPost({request:req(),env:entorno().env,fetchImpl:async()=>{throw Error('caído');}});
 assert.equal(caido.status,503);assert.equal((await caido.json()).code,'sin_entrega');
 const sinKv=entorno().env;delete sinKv.CHAT_KV;
 const r2=await onRequestPost({request:req(),env:sinKv,fetchImpl:red(sujeto)});assert.equal(r2.status,503);assert.equal((await r2.json()).code,'sin_entrega');
 // Si falla el almacén antes del envío tampoco ha salido nada: la mesa tiene que poder repetir.
 for(const roto of ['','ritmo:',':reserva']){const e=entorno().env,kv=e.CHAT_KV,put=kv.put;kv.put=async(k,v)=>{if(k.includes(roto))throw Error('KV PUT failed: 429');return put(k,v);};
  const salidas=[];const r=await onRequestPost({request:req(),env:e,fetchImpl:red(sujeto,salidas)});const d=await r.json();
  assert.equal(r.status,502);assert.equal(d.code,'sin_entrega');assert.match(d.error,/No se ha enviado nada/);assert.equal(salidas.some(x=>x.url.endsWith('/bot-inbox')),false);}
 // La bandeja falla DESPUÉS del único envío: ambiguo, sin code, y no se reenvía.
 const llamadas=[];const bandejaRota=async(url,op)=>{llamadas.push(url);if(url==='https://www.admira.studio/api/council/vale')return Response.json({ok:true,sujeto});return new Response('x',{status:503});};
 const r3=await onRequestPost({request:req(),env:entorno().env,fetchImpl:bandejaRota});const d3=await r3.json();
 assert.equal(d3.code,undefined);assert.equal(llamadas.filter(u=>u.endsWith('/bot-inbox')).length,1);
 // GET nunca lleva el código ni dice que no se envió: el encargo ya puede estar en Disney.
 const g=await onRequestGet({request:req('GET'),env:entorno().env,fetchImpl:async()=>{throw Error('caído');}});const dg=await g.json();assert.equal(dg.code,undefined);assert.match(dg.error,/Se conserva/);
});
