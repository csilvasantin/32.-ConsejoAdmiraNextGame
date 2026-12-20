import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost, onRequestGet} from './functions/api/council/diseno.js';
const id='22222222-2222-4222-8222-222222222222';
const token='fixture-machine-token-not-a-secret';
function entorno() {
 const records=new Map();
 return {records,env:{COUNCIL_MACHINE_TOKEN:token,ADMIRA_TELEGRAM_PANEL_KEY:'fixture-panel',CHAT_KV:{
  get:async(k,type)=>{const s=records.get(k);return type==='json'&&s?JSON.parse(s):s||null;},put:async(k,v)=>{assert.equal(records.has(k),false,'No repetir escrituras en la misma clave durante una petición/prueba');records.set(k,v);},
 }}};
}
const req=(method='POST',auth=true,body={id,encargo:'Logo Adobe'})=>new Request('https://www.admira.live/api/council/diseno'+(method==='GET'?'?id='+id:''),{
 method,headers:{'Content-Type':'application/json',Origin:'https://www.admira.live',...(auth?{'X-Council-Token':token}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{}),
});
const dibujo=JSON.stringify({titulo:'Adobe',piezas:[{tipo:'path',d:'M0 0 L40 0 L20 40 Z',fill:'#f00'}]});
test('Origin solo no autoriza crear ni leer encargos nativos',async()=>{
 for(const method of ['POST','GET']){
  const {env}=entorno();const r=await (method==='POST'?onRequestPost:onRequestGet)({request:req(method,false),env,fetchImpl:()=>assert.fail('no llamar sin identidad')});assert.equal(r.status,401);
 }
});
test('entrega directamente a Disney, despierta su webhook y no llama a modelos ni a Cypher',async()=>{
 const {env}=entorno();const urls=[];
 const fetchImpl=async(url,op)=>{urls.push(url);const b=JSON.parse(op.body);assert.equal(op.redirect,'manual');
  if(url.endsWith('/bot-inbox')){assert.equal(b.target_persona,'Disney');assert.equal(b.target_machine,'grokbot');assert.equal(b.grokbot,true);assert.match(b.text,/^\[chat-coetaneos\]/);assert.match(b.text,/Logo Adobe/);return Response.json({ok:true,owner_verified:true,id:51});}
  assert.equal(url,'https://mcp.admira.live/consejero/despertar');assert.equal(b.persona,'Disney');assert.equal(b.encargo,51);return Response.json({ok:true,despertado:true});
 };
 const r=await onRequestPost({request:req(),env,fetchImpl});assert.equal(r.status,202);
 const d=await r.json();assert.equal(d.encargo,51);assert.equal(d.estado,'pending');assert.equal(d.runtime_confirmado,false);
 const repetido=await onRequestPost({request:req(),env,fetchImpl:()=>assert.fail('no reenviar')});assert.equal(repetido.status,200);assert.equal(urls.length,2);
 const final=await onRequestGet({request:req('GET'),env,fetchImpl:async url=>{assert.equal(url,'https://bot.yokup.com/api/bot-inbox/51');return Response.json({item:{id:51,target_persona:'Disney',target_machine:'grokbot',status:'done',note:dibujo}});}});
 assert.equal((await final.json()).content,dibujo);
});
test('fallo de despertar conserva el número para consultar, sin sustituir el ejecutor',async()=>{
 const {env}=entorno();const r=await onRequestPost({request:req(),env,fetchImpl:async url=>Response.json(url.endsWith('/bot-inbox')?{ok:true,owner_verified:true,id:52}:{ok:true,despertado:false})});
 const d=await r.json();assert.equal(d.encargo,52);assert.match(d.error,/despertar a Disney/);
 const consultado=await onRequestGet({request:req('GET'),env,fetchImpl:async()=>Response.json({item:{id:52,target_persona:'Disney',target_machine:'grokbot',status:'ack'}})});
 const acuse=await consultado.json();assert.equal(acuse.estado,'ack');assert.equal(acuse.error,undefined);
});
test('si la bandeja confirma sustitución no se despierta Disney ni se acepta el dibujo',async()=>{
 const {env}=entorno();let llamadas=0;
 const r=await onRequestPost({request:req(),env,fetchImpl:async()=>{llamadas++;return Response.json({ok:true,id:99,owner_verified:true,grokbot:false});}});
 const d=await r.json();assert.equal(llamadas,1);assert.equal(d.estado,'blocked');assert.equal(d.encargo,99);assert.match(d.error,/no se aceptará un sustituto/);
});
test('entrega ambigua no se repite y un dibujo incompleto no se publica como éxito',async()=>{
 const {env}=entorno();let n=0;
 const fallo=await onRequestPost({request:req(),env,fetchImpl:async()=>{n++;throw Error('timeout');}});assert.equal((await fallo.json()).estado,'unknown');
 await onRequestPost({request:req(),env,fetchImpl:()=>assert.fail('no duplicar')});assert.equal(n,1);
 const otro=entorno();await onRequestPost({request:req(),env:otro.env,fetchImpl:async url=>Response.json(url.endsWith('/bot-inbox')?{ok:true,owner_verified:true,id:53}:{despertado:true})});
 const r=await onRequestGet({request:req('GET'),env:otro.env,fetchImpl:async()=>Response.json({item:{id:53,target_persona:'Disney',target_machine:'grokbot',status:'done',note:'Estoy pensando'}})});
 const d=await r.json();assert.equal(d.estado,'failed');assert.match(d.error,/dibujo válido/);assert.equal(d.content,undefined);
});
test('rechaza recibos de otro ejecutor y datos inválidos antes de enviar',async()=>{
 const {env}=entorno();await onRequestPost({request:req(),env,fetchImpl:async url=>Response.json(url.endsWith('/bot-inbox')?{ok:true,owner_verified:true,id:54}:{despertado:true})});
 const r=await onRequestGet({request:req('GET'),env,fetchImpl:async()=>Response.json({item:{id:54,target_persona:'Cypher',target_machine:'grokbotbox',status:'done',note:dibujo}})});assert.equal(r.status,502);
 for(const b of [{id:'bad',encargo:'Adobe'},{id,encargo:''},{id,encargo:'a'.repeat(801)}]){
  const bad=await onRequestPost({request:req('POST',true,b),env,fetchImpl:()=>assert.fail('entrada inválida')});assert.equal(bad.status,400);
 }
});

test('la flota usa el verificador existente, nunca Origin como credencial',async()=>{
 const {env}=entorno();delete env.COUNCIL_MACHINE_TOKEN;env.FLEET_TOKEN=token;
 const r=await onRequestPost({request:req(),env,fetchImpl:async url=>Response.json(url.endsWith('/bot-inbox')?{ok:true,owner_verified:true,id:60}:{despertado:true})});
 assert.equal(r.status,202);assert.equal((await r.json()).encargo,60);
});
test('un rechazo HTTP definitivo conserva el diagnóstico sin revelar cuerpos ni credenciales',async()=>{
 const {env}=entorno();const r=await onRequestPost({request:req(),env,fetchImpl:async()=>new Response('no publicar cuerpo privado',{status:403})});
 const d=await r.json();assert.equal(d.estado,'failed');assert.match(d.error,/HTTP 403/);assert.doesNotMatch(JSON.stringify(d),/cuerpo privado|fixture-panel/);
});

test('la comprobación de conexión es de solo lectura y no devuelve la bandeja privada',async()=>{
 const {env}=entorno();const request=new Request('https://www.admira.live/api/council/diseno?conexion=1',{headers:{'X-Council-Token':token}});
 const r=await onRequestGet({request,env,fetchImpl:async(url,op)=>{assert.match(url,/persona=Disney/);assert.equal(op.method,'GET');return Response.json({ok:true,items:[{text:'no-publicar'}]});}});
 assert.deepEqual(await r.json(),{ok:true,conexion:'bandeja-disney'});
});
