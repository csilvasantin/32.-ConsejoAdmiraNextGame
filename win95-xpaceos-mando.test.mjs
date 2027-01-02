import "./tools/canales-pruebas.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { emitir,COOKIE } from "./functions/_puerta.js";
import { onRequestGet,onRequestPost,teclasDuo } from "./functions/api/win95/mando-iot.js";
import { destino,pantalla } from "./win95-xpaceos-canales.mjs";
import { vecino,actualizarMando,callar } from "./win95-xpaceos-mando.mjs";
import { IOT } from "./win95-xpaceos-lista.mjs";
import { estadoTV } from "./functions/api/win95/iot.js";

const env={PUERTA_FIRMA:crypto.randomUUID()};
const origen="https://www.admira.live",ios="iphone-14-pro-max-macstudio",duo="iphone-duo-fisico",ink="eink-sy11-ab";
const key=crypto.randomUUID(),id=IOT[0].id;
const opt={equipo:ios,accion:"elegir",indice:0,id};
const respuesta=x=>Response.json(x);
async function ejecutar(q,f,post=true,rol="persona",origin=origen){
  const headers={Origin:origin,"Content-Type":"application/json"};
  if(rol)headers.Cookie=COOKIE+"="+(await emitir(env.PUERTA_FIRMA,rol,"Prueba")).valor;
  const url=origen+"/api/win95/mando-iot"+(post?"":"?"+new URLSearchParams(q));
  const request=new Request(url,{headers,...(post?{method:"POST",body:JSON.stringify(q)}:{})});
  const r=await (post?onRequestPost:onRequestGet)({request,env,fetchImpl:f});
  return {status:r.status,...await r.json()};
}
function simular(items=[{id,title:"Cartel",url:"https://ajeno.example"}]){
  const enviados=[];
  const f=async (url,op)=>{
    assert.equal(op.credentials,"omit");assert.equal(op.redirect,"manual");
    assert.equal(op.headers?.Cookie,undefined);
    let s=new URL(url).searchParams.get("screen");
    if(op.method==="POST"){
      enviados.push([url,op.body instanceof Uint8Array?"gif":JSON.parse(op.body)]);
      return respuesta({ok:true,accepted:true,cid:5,action:key});
    }
    if(url.endsWith("/api/store-binding"))return respuesta({ok:true,binding:{enabled:false}});
    if(url.endsWith("index.json"))return respuesta({items:[{id,num:2369,type:"video"}]});
    if(url.includes("/control/playlist"))return respuesta({ok:true,screen:s,items});
    return respuesta({ok:true,draft:{screen:s,name:"Lista",items},auto:[]});
  };
  return {f,enviados};
}
test("las tres acciones de transporte y activar sonido llevan un único destino",async()=>{
  for(const [accion,cmd] of [["next","next"],["prev","prev"],["mute","audiooff"],["unmute","audioon"]]){
    const {f,enviados}=simular();
    const d=await ejecutar({equipo:ios,accion},f);
    assert.deepEqual(d.comprobante,{acuse:key,cid:5,cmd});
    assert.deepEqual(enviados,[["https://api.admira.store/locations/cmd",{screen:"iphone14",id:"iphone14",cmd}]]);
  }
});
test("no se aceptan otras pantallas, una sesión lectora, una web externa ni un lote",async()=>{
  const {f,enviados}=simular();
  for(const b of [{equipo:"__proto__",accion:"prev"},{equipo:"taza",accion:"mute"},{equipo:ink,accion:"unmute"},
    {equipo:"galleon-100",accion:"mute"},{equipo:ios,accion:"reload"},{...opt,screen:"otro"},{...opt,indice:-1},{...opt,id:"https://x"}]){
    assert.equal((await ejecutar(b,f)).status,400);
  }
  assert.equal((await ejecutar(opt,f,true,"agente")).status,403);
  assert.equal((await ejecutar(opt,f,true,"persona","https://otro.invalid")).status,403);
  assert.equal((await ejecutar({equipo:ios},f,false,null)).status,401);
  assert.equal(enviados.length,0);
});
test("lista efectiva conserva el orden, elimina URLs y solo permite saltar si coincide la pieza",async()=>{
  const {f,enviados}=simular();
  const d=await ejecutar({equipo:ios},f,false);
  assert.equal(d.fuente,"Cola del player");assert.deepEqual(d.items,[{id,titulo:"Cartel",tipo:"",elegible:true}]);
  for(const b of [{...opt,indice:2},{...opt,id:IOT[1].id}])assert.equal((await ejecutar(b,f)).status,409);
  assert.equal(enviados.length,0);
  assert.equal((await ejecutar(opt,f)).status,202);
  assert.deepEqual(enviados[0][1],{id:"iphone14",screen:"iphone14",cmd:"goto-0"});
});
test("sin cola, la programación sola no autoriza a saltar de posición",async()=>{
  const {f,enviados}=simular();
  const mock=(url,op)=>url.includes("/control/playlist")?respuesta({ok:false}):f(url,op);
  assert.equal((await ejecutar({equipo:ios},mock,false)).items[0].elegible,false);
  assert.equal((await ejecutar(opt,mock)).status,409);assert.equal(enviados.length,0);
});
test("Duo respeta las teclas con #campaign:tecla, sin mandar goto al iPhone USB",async()=>{
  const {f,enviados}=simular([{id},{stockId:IOT[1].id,tags:["#campaign:Tecla1"]}]);
  assert.equal(teclasDuo([{id}]).get(id),1);
  assert.equal((await ejecutar({...opt,equipo:duo},f)).status,409);
  assert.equal((await ejecutar({...opt,equipo:duo,id:IOT[1].id,indice:1},f)).status,202);
  await ejecutar({equipo:duo,accion:"volver"},f);
  await ejecutar({equipo:duo,accion:"mute"},f);
  assert.deepEqual(enviados.map(([url,b])=>[url.endsWith("/twin-sync"),b.screen,b.action,b.arg]),[
    [true,"iphone-duo","key",1],[true,"iphone-duo","key",0],[true,"iphone-duo","mute",undefined]]);
});
test("tinta elige número de Stock, puede volver al Corsair y nunca escribe en el teclado",async()=>{
  const {f,enviados}=simular();
  await ejecutar({...opt,equipo:ink},f);await ejecutar({equipo:ink,accion:"seguir"},f);
  assert.deepEqual(enviados.map(([,b])=>[b.screen,b.cmd]),[[ink,"content-2369"],[ink,"follow"]]);
});
test("la taza publica solo un GIF y respeta los enlaces protegidos",async()=>{
  const {f,enviados}=simular();
  const b={...opt,equipo:"taza"};
  const protegido=await ejecutar(b,()=>respuesta({ok:true,binding:{enabled:true,screen:"otra"}}));
  assert.equal(protegido.status,409);
  const enviado=await ejecutar(b,f);
  assert.equal(enviado.publicado,true);assert.equal(enviado.encolado,false);
  assert.equal(enviados.length,1);assert.ok(enviados[0][0].includes("/api/twin-gif?"));assert.equal(enviados[0][1],"gif");
});
test("no confirmar acuses ajenos, antiguos o de otra orden",async()=>{
  const q={equipo:ios,acuse:key,cid:5,cmd:"next"};
  const revisar=async cambios=>(await ejecutar(q,()=>respuesta({seen:true,ack:{cid:5,action:key,cmd:q.cmd,screen:"iphone14",status:"executed",...cambios}}),false)).estado;
  for(const c of [{screen:ios},{screen:"iphone-pro-max"},{cid:6},{cmd:"prev"},{action:crypto.randomUUID()}])assert.equal(await revisar(c),"pendiente");
  assert.equal(await revisar({}),"executed");assert.equal(await revisar({status:"failed"}),"failed");
});
test("no se repite una orden de resultado incierto",async()=>{
  let n=0;const r=await ejecutar({equipo:ios,accion:"prev"},()=>{n++;throw Error("sin respuesta");});
  assert.equal(r.status,502);assert.equal(n,1);
});
test("Fold nativo y web, avance circular en pantallas fijas y elementos de solo audio",()=>{
  assert.equal(pantalla(destino("samsung-fold",{pantalla:"samsung-fold"})),"samsung-fold");
  assert.equal(pantalla(destino("samsung-fold",{pantalla:"fold-carlos-pruebas"})),"fold-carlos-pruebas");
  assert.equal(pantalla(destino("samsung-fold",{pantalla:"samsung-galaxy-fold-8-mupi"})),"samsung-galaxy-fold-8-mupi");
  assert.equal(pantalla(destino("galaxy-z-fold5",{})),"galaxy-z-fold5");
  assert.equal(vecino(IOT,IOT[0].id,-1),4);assert.equal(vecino(IOT,IOT[4].id,1),0);
  assert.equal(vecino([],null,1),-1);
  const dato=estadoTV({screen:ios,age_s:1,online:true,playing:{kind:"audio",id}},ios);
  assert.equal(dato.pieza.audio,true);assert.equal(dato.pieza.tipo,"poster");
});
test("cambiar de equipo silencia el vídeo anterior y liberar la pista de audio detiene la descarga",()=>{
  const media={muted:false};const v={escucha:{sel:"A",media},mando:{sel:"A"},disp:{elementos:[]},previos:new Map(),cuerpo:{querySelector:()=>null}};
  actualizarMando(v,"B");assert.equal(media.muted,true);assert.equal(v.escucha,null);
  const log=[];v.escucha={propia:true,media:{pause:()=>log.push("pause"),removeAttribute:k=>log.push(k),load:()=>log.push("load")}};
  callar(v);assert.deepEqual(log,["pause","src","load"]);
});
