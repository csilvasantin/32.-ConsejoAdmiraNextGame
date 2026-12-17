import test from "node:test";
import assert from "node:assert/strict";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { geometria,enviarTaza,onRequestGet,onRequestPost } from "./functions/api/win95/proyeccion-iot.js";
import { onRequestPost as arrancar } from "./functions/api/win95/arrancar-iot.js";
import { catalogoMacStudio, IPHONE14 } from "./win95-xpaceos-lib.mjs";
import { gifTaza,textoTaza } from "./win95-xpaceos-taza.mjs";
import { IOT } from "./win95-xpaceos-lista.mjs";
import { receptor } from "./functions/_xpaceos-receptor.js";
import vm from "node:vm";

function crear(){
  const origen="https://www.admira.live", api=origen+"/api/win95/proyeccion-iot";
  const datos=new Map(),env={PUERTA_FIRMA:crypto.randomUUID(),WIN95_CONTROL_SECRET:crypto.randomUUID(),RECORTE_KV:{
    async get(k){return datos.get(k)?.valor||null},
    async put(k,v,o){datos.set(k,{valor:v==="1"?1:JSON.parse(v),metadata:o.metadata})},
    async delete(k){datos.delete(k)},
    async list({prefix}){return {keys:[...datos.entries()].filter(([k])=>k.startsWith(prefix)).map(([,v])=>v)}}
  }};
  async function post(b,t="persona",ruta=onRequestPost){
    const headers={Origin:origen,"Content-Type":"application/json"};
    if(t)headers.Cookie=COOKIE+"="+(await emitir(env.PUERTA_FIRMA,t,"Prueba")).valor;
    return ruta({request:new Request(api,{method:"POST",headers,body:JSON.stringify(b)}),env,
      fetchImpl:async()=>Response.json({ok:true})});
  }
  const get=token=>onRequestGet({env,request:new Request(api+"?puente=1",{headers:token?{"X-Win95-Control":env.WIN95_CONTROL_SECRET}:{}})});
  return {post,get};
}
const salida="d".repeat(32);
const modo={salida,modo:"sincro",plano:[4000,2504],zona:[100,0,2256,2504],tiempos:IOT.map(()=>60000),iniciar:true};
test("La salida respeta los límites de la tesela y la duración de cada pieza",()=>{
  assert.equal(geometria(modo),true);
  for(const cambio of [{modo:"otro"},{zona:[3000,0,2256,2504]},{zona:[-1,2,1,1]},{tiempos:[1,2]},{plano:[0,0]}])
    assert.equal(geometria({...modo,...cambio}),false);
});
test("Solo una sesión con escritura inicia. La salida caduca al cerrar, sin acceso a las órdenes",async()=>{
  const {post,get}=crear();
  assert.equal((await post(modo,null)).status,401);
  assert.equal((await post(modo,"agente")).status,403);
  assert.equal((await post(modo)).status,202);
  assert.equal((await post({ver:"e".repeat(32)},null)).status,410);
  const datos=await (await post({ver:salida},null)).json();
  assert.deepEqual(datos.lista,IOT.map(x=>x.id));assert.equal(datos.salida,undefined);
  assert.equal((await get(false)).status,401);
  assert.equal((await (await get(true)).json()).ordenes[0].accion,"proyectar");
  const check=async()=> (await (await post({consulta:true,salida})).json()).senal;
  assert.equal(await check(),null);
  await post({ver:salida,modo:"sincro",pieza:IOT[2].id,segundos:12},null);
  assert.equal((await check()).pieza,IOT[2].id);
  await post({...modo,modo:"extendido"});
  assert.equal(await check(),null);
  assert.equal((await (await get(true)).json()).ordenes.length,1);
  await post({fin:true,salida});
  assert.equal((await post({ver:salida},null)).status,410);
});
test("Dos iPhone independientes, sin reutilizar el gemelo previo ni duplicar el alta",async()=>{
  const cat=catalogoMacStudio([{id:"iphone-pro-max"}]);
  assert.equal(catalogoMacStudio(cat).length,2);
  assert.equal(cat[1].id,IPHONE14);
  const {post,get}=crear();
  assert.equal((await post({equipo:IPHONE14},"agente",arrancar)).status,403);
  assert.equal((await post({equipo:IPHONE14},"persona",arrancar)).status,202);
  const ops=(await (await get(true)).json()).ordenes;
  assert.equal(ops.length,1);assert.equal(ops[0].equipo,IPHONE14);
});
test("Taza de 32 × 16, Lenny Kravitz, GIF de cada canción bajo 40 KiB y acuse independiente",async()=>{
  for(let i=0;i<5;i++){
    const gif=gifTaza(textoTaza(i));
    assert.deepEqual([...gif.slice(6,10)],[32,0,16,0]);assert.ok(gif.length<40960);
  }
  const envio={pieza:IOT[2].id,modo:"sincro"};
  const r=await enviarTaza(async(url,op)=>{
    if(url.endsWith("store-binding"))return Response.json({ok:true,binding:{enabled:true,screen:"iphone-duo"}});
    assert.match(decodeURIComponent(url),/Lenny Kravitz/);assert.equal(op.credentials,"omit");
    return Response.json({ok:true,bubble:{queued:false}});
  },envio);
  const j=await r.json();assert.equal(j.publicado,true);assert.equal(j.encolado,false);
  assert.equal((await enviarTaza(async()=>Response.json({ok:true,binding:{enabled:true,screen:"ajeno"}}),envio)).status,409);
  assert.equal((await enviarTaza(null,{...envio,modo:"extendido",cuadros:[[1]]})).status,400);
});
test("El Fold avanza por reloj común. Sincro contiene la pieza y Extendido recorta el lienzo",async()=>{
  let carga, tick,tiempo=123000,escena=modo;
  const video={currentTime:0,style:{},videoWidth:100,videoHeight:100,readyState:2,play:async()=>{},paused:false};
  const contexto={location:{hash:"#"+salida},document:{querySelector:s=>s==="video"?video:{},addEventListener(){}},
    Date:{now:()=>tiempo},AbortSignal,setTimeout:f=>carga=f,setInterval:f=>tick=f,
    fetch:async()=>Response.json({...escena,lista:IOT.map(x=>x.id),ahora:tiempo})};
  vm.runInNewContext("("+receptor+")()",contexto);
  await new Promise(r=>setImmediate(r));tick();
  assert.ok(video.src.includes(IOT[2].id));assert.equal(video.currentTime,3);assert.equal(video.style.width,"100%");
  escena={...modo,modo:"extendido"};tiempo+=1000;await carga();tick();
  assert.ok(parseFloat(video.style.width)>100);assert.ok(parseFloat(video.style.left)<0);
});
test("Saltar a Lenny mantiene los cinco títulos y descarta el acuse anterior",async()=>{
  const {avancePieza,turno}=await import("./win95-xpaceos-lista.mjs");
  const lista=IOT.map((p,i)=>({...p,ms:modo.tiempos[i]}));
  const instante=251432;
  const avance=avancePieza(lista,2,instante);
  assert.match(turno(lista,instante+avance).titulo,/3\/5 · Lenny Kravitz/);
  assert.equal(turno(lista,instante+avance+60000).pieza.id,IOT[3].id);
  const {post}=crear();
  await post(modo);
  await post({ver:salida,modo:"sincro",pieza:IOT[4].id,segundos:12},null);
  assert.equal((await post({...modo,avance})).status,202);
  assert.equal((await post({...modo,avance:300000})).status,400);
  const acuse=async()=> (await (await post({consulta:true,salida})).json()).senal;
  assert.equal(await acuse(),null);
  const r=await post({ver:salida,modo:"sincro",pieza:IOT[4].id,segundos:13},null);
  assert.equal((await r.json()).avance,avance);
  assert.equal(await acuse(),null);
  await post({ver:salida,modo:"sincro",pieza:IOT[2].id,segundos:1,avance},null);
  assert.equal((await acuse()).pieza,IOT[2].id);
});
test("Chrome apaisado en el Fold no deforma el vídeo ni enseña píxeles de los vecinos",async()=>{
  const zona={style:{}},video={parentElement:zona,style:{},currentTime:0,readyState:2,videoWidth:1920,videoHeight:1080,paused:false,play:async()=>{}};
  let leer,tick,escena={...modo,avance:120000};
  const ctx={location:{hash:"#"+salida},document:{querySelector:s=>s==="video"?video:{},addEventListener(){}},
    Date:{now:()=>2000},AbortSignal,setTimeout:f=>leer=f,setInterval:f=>tick=f,innerWidth:1000,innerHeight:740,
    fetch:async()=>Response.json({...escena,lista:IOT.map(x=>x.id),ahora:2000})};
  vm.runInNewContext("("+receptor+")()",ctx);
  await new Promise(r=>setImmediate(r));
  const valor=k=>parseFloat(zona.style[k]);
  const proporcion=()=>valor("width")*parseFloat(video.style.width)/(valor("height")*parseFloat(video.style.height));
  assert.ok(video.src.includes(IOT[2].id));
  assert.ok(Math.abs(proporcion()-16/9)<1e-6);
  assert.equal(valor("width"),1000);
  assert.ok(Math.abs(parseFloat(video.style.width)-100)<1e-6);
  escena={...escena,modo:"extendido"};await leer();
  assert.ok(Math.abs(proporcion()-16/9)<1e-6);
  assert.ok(Math.abs(valor("width")/valor("height")-2256/2504)<1e-6);
  assert.ok(valor("left")>0);
  ctx.innerWidth=500;ctx.innerHeight=840;tick();
  assert.ok(Math.abs(proporcion()-16/9)<1e-6);
  assert.ok(valor("top")>0);
});

test("Reintento del Fold conserva modo, pieza, geometría y salida, sin arrancar la lista nativa",async()=>{
  const {reabrirFold}=await import("./win95-xpaceos-proyeccion.mjs");
  const {post,get}=crear();
  const v={modo:"sincro",fuente:"iot",avance:121212,proyeccion:{salida,lista:true},
    lista:IOT.map(p=>({...p,ms:60000})),disp:{elementos:[
      {id:"mac",x:0,y:0,resolucion:{ancho:1280,alto:720}},
      {id:"fold",gemelo:"samsung-fold",x:1280,y:0,resolucion:{ancho:2256,alto:2504}}]},
    ctx:{fetch:(u,op)=>{
      assert.equal(u,"/api/win95/proyeccion-iot");
      const b=JSON.parse(op.body);
      assert.equal(b.salida,salida);assert.equal(b.reabrir,true);assert.equal(b.avance,v.avance);
      assert.equal(b.modo,v.modo);assert.deepEqual(b.zona,[1280,0,2256,2504]);
      return post(b);
    }}};
  for(const m of ["sincro","extendido"]){
    v.modo=m;assert.equal((await reabrirFold(v)).usb,true);
  }
  const ops=(await (await get(true)).json()).ordenes;
  assert.deepEqual(ops.map(o=>[o.accion,o.equipo]),Array(2).fill(["proyectar","samsung-fold"]));
  assert.equal(v.proyeccion.senal,undefined);
  await assert.rejects(reabrirFold({...v,fuente:"otra"}));
  await assert.rejects(reabrirFold({...v,ctx:{fetch:async()=>Response.json({ok:false})}}));
});

test("Solo el aviso de la revisión encolada se sustituye por el rechazo de Bubble",async()=>{
  const {avisoTaza}=await import("./win95-xpaceos-proyeccion.mjs");
  const p={taza:"Taza · en cola, sin acuse",gifEnCola:123};
  const taza={pieza:{revision:123},falloTaza:11303};
  assert.match(avisoTaza(p,taza),/rechazado.*11303/);
  assert.equal(avisoTaza({...p,gifEnCola:124},taza),p.taza);
  assert.equal(avisoTaza({...p,enviando:true},taza),p.taza);
  assert.equal(avisoTaza(p,null),p.taza);
});
