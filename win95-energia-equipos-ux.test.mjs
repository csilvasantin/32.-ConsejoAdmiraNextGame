import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { derivarOrden, claveRecepcion } from "./win95-energia-estado-lib.mjs";
import { onRequestGet } from "./functions/api/win95/energia-estado.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { KEY_ENERGIA, estadoVacio } from "./win95-energia-lib.mjs";
import { KEY_SCREENSAVER } from "./win95-screensaver-lib.mjs";

const T=Date.parse("2026-12-31T11:44:10Z");
const pcs=["admiranext01","admiranext02","admiranext04","admiranext05"];
const base=(extra={})=>({id:"o1",accion:"screensaver",pcs,simulado:false,estado:"pendiente",creado:T,...extra});

test("screensaver: cada equipo muestra su entrega, confirmación o error",()=>{
 const o=base();
 const ss={pcs:{
  "01":{ordenId:"o1",estado:"mostrado",pedido:T,mostrado:T+3000,saver:"consejero"},
  "02":{ordenId:"o1",estado:"pendiente",pedido:T},
  "04":{ordenId:"o1",estado:"pendiente",pedido:T},
  "05":{ordenId:"o1",estado:"fallo",pedido:T,detalle:"no se pudo abrir"}
 },latidos:{}};
 const recepciones={[claveRecepcion("o1","01")]:T+1000,[claveRecepcion("o1","02")]:T+1000};
 const r=derivarOrden(o,{ss,recepciones},T+5000);
 assert.deepEqual(pcs.map(p=>r.equipos[p].fase),["ejecutada","recibida","enviada","error"]);
 assert.equal(r.equipos.admiranext01.recibida,T+1000);
 assert.equal(r.equipos.admiranext01.terminada,T+3000);
 assert.equal(r.final,false);
 const tarde=derivarOrden(o,{ss,recepciones},T+91000);
 assert.equal(tarde.equipos.admiranext02.fase,"timeout");
 assert.equal(tarde.equipos.admiranext04.fase,"timeout");
 assert.match(tarde.equipos.admiranext04.detalle,/no da señal/);
});

test("órdenes normales: cola, recogida, resultado parcial y nueva orden que sustituye",()=>{
 const o=base({accion:"trabajo",pcs:pcs.slice(0,2)});
 assert.equal(derivarOrden(o,{},T).equipos.admiranext01.fase,"enviada");
 assert.equal(derivarOrden({...o,estado:"recogida",recogida:T+100},{},T+200).equipos.admiranext01.fase,"recibida");
 const r=derivarOrden({...o,estado:"fallida",recogida:T+100,terminado:T+500,detalle_equipos:{
  admiranext01:{ok:true,detalle:"hecho"},admiranext02:{ok:false,error:"equipo apagado"}
 }},{},T+600);
 assert.equal(r.equipos.admiranext01.fase,"ejecutada");
 assert.equal(r.equipos.admiranext02.fase,"error");
 assert.equal(r.equipos.admiranext02.detalle,"equipo apagado");
 const s=base({pcs:["admiranext01"]});
 const nueva=base({id:"o2",accion:"kiosko",pcs:["admiranext01"],creado:T+1000});
 assert.match(derivarOrden(s,{ordenes:[s,nueva]},T+2000).equipos.admiranext01.detalle,/posterior/);
 const explicita=derivarOrden(base({estadosEquipos:{"01":{fase:"recibida",recibida:T+50}},pcs:["admiranext01"]}),{},T+100);
 assert.equal(explicita.equipos.admiranext01.fase,"recibida");
 assert.equal(explicita.equipos.admiranext01.fuente,"por-equipo");
});

test("lectura del seguimiento: solo sesión personal y sin escrituras",async()=>{
 const firma="firma-de-prueba-seguimiento-equipos-0123456789";
 const e=estadoVacio();e.ordenes=[base()];
 const m=new Map([[KEY_ENERGIA,JSON.stringify(e)],[KEY_SCREENSAVER,JSON.stringify({pcs:{}})],[claveRecepcion("o1","01"),String(T+1000)]]);
 let writes=0;
 const env={PUERTA_FIRMA:firma,CHAT_KV:{get:async k=>m.get(k)??null,put:async()=>{writes++;}}};
 const get=async(tipo)=>{
  const headers=tipo?{cookie:COOKIE+"="+(await emitir(firma,tipo,tipo==="dispositivo"?"pc-03.1":"carlos")).valor}:{};
  return onRequestGet({request:new Request("https://www.admira.live/api/win95/energia-estado?id=o1",{headers}),env,ahora:T+2000,fetchImpl:async()=>new Response("{}",{status:404})});
 };
 assert.equal((await get(null)).status,401);
 assert.equal((await get("dispositivo")).status,401);
 assert.equal((await get("invitado")).status,401);
 assert.equal((await get("kiosco")).status,403);
 const r=await get("persona");
 assert.equal(r.status,200);
 assert.match(r.headers.get("cache-control"),/no-store/);
 const j=await r.json();
 assert.equal(j.ordenes[0].equipos.admiranext01.fase,"recibida");
 assert.equal(writes,0);
});

test("Win95 carga la mejora y conserva el cursor y la separación de usuarios",()=>{
 const html=readFileSync(new URL("./windows95/index.html",import.meta.url),"utf8");
 const js=readFileSync(new URL("./windows95/energia-equipos-ux.js",import.meta.url),"utf8");
 new vm.Script(js);
 assert.ok(html.includes('src="/windows95/energia-equipos-ux.js?v='));
 assert.match(html,/id="eqBarraEstado"/);
 assert.match(js,/Restaurar columnas/);
 assert.match(js,/vuelta95.energia.equipos.columnas./);
 assert.match(js,/deskUserId|api.usuario/);
 assert.doesNotMatch(js,new RegExp('cursor'+String.fromCharCode(92)+'s*:'+String.fromCharCode(92)+'s*none'));
 const css=html.slice(html.indexOf("/* Dispositivos AdmiraNeXT: columnas móviles"),html.indexOf("#energiaw #energiaOrdenes.energia-lv{"));
 assert.ok(css.length>100);
 assert.doesNotMatch(css,new RegExp('cursor'+String.fromCharCode(92)+'s*:'+String.fromCharCode(92)+'s*none'));
});
