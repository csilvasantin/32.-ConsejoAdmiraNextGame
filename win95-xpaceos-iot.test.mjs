import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDirecto, estadoGalleon, estadoTinta, estadoConsola, estadoTaza, estadoTV, onRequestGet } from "./functions/api/win95/iot.js";
import { fuentesStock, fuenteDisponible } from "./win95-xpaceos-live.mjs";
import { marco, dibujar, enlaceSalida, leerSalida } from "./win95-xpaceos-mural.mjs";
import * as D from "./win95-xpaceos-lib.mjs";
import { emitir, COOKIE } from "./functions/_puerta.js";
const cat=D.normalizarCatalogo(JSON.parse(readFileSync("windows95/xpaceos-gemelos-copia.json"))).gemelos;
const id="1792107501173-fncafo";
const tinta={screen:"eink-sy11-ab",lastSeen:Date.now(),device:{eink:{status:"ok"}},item:{id,title:"Cartela",url:"privado"}};

test("El gemelo USB del iPhone 14 recibe el vídeo de iphone14 sin duplicar la pantalla",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const request=new Request("https://www.admira.live/api/win95/iot",{headers:{cookie:COOKIE+"="+valor}});
  const t=Date.now(), consultas=[];
  const fetchImpl=async url=>{
    const u=new URL(url);
    if(u.pathname!=="/signage/now")return new Response(null,{status:404});
    const screen=u.searchParams.get("screen");
    consultas.push(screen);
    return Response.json({ok:true,screen,lastSeen:t,item:screen==="iphone14"?
      {id:"default:"+id,type:"video",startedAt:t-13000,ts:t,visible:true}:null});
  };
  const {monitores}=await (await onRequestGet({env,request,fetchImpl})).json();
  assert.equal(consultas.filter(s=>s==="iphone14").length,1);
  assert.ok(!consultas.includes(D.IPHONE14));
  assert.equal(monitores.iphone14,undefined);
  assert.equal(monitores["iphone-pro-max"].pieza,undefined);
  const s=monitores[D.IPHONE14];
  assert.equal(s.pantalla,"iphone14");
  assert.equal(s.estado,"emitiendo");
  assert.equal(s.pieza.id,id);
  assert.ok(s.pieza.segundos>=13 && s.pieza.segundos<=13+(Date.now()-t)/1000);
  assert.equal(fuentesStock(s.pieza)[0][0],"video");
});
test("iPhone 14 · un fallo temporal permite un reintento y nunca inventa una emisión",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const request=new Request("https://www.admira.live/api/win95/iot",{headers:{cookie:COOKIE+"="+valor}});
  async function probar(fallo,recuperar) {
    let n=0;
    const fetchImpl=async url=>{
      if(!url.endsWith("/signage/now?screen=iphone14"))return new Response(null,{status:404});
      n++;
      if(n===2 && recuperar)return Response.json({screen:"iphone14",lastSeen:Date.now(),item:{id,type:"video"}});
      if(!fallo)throw new Error("Tiempo agotado");
      return new Response(null,{status:fallo});
    };
    const {monitores}=await (await onRequestGet({env,request,fetchImpl})).json();
    return [n,monitores[D.IPHONE14].estado];
  }
  assert.deepEqual(await probar(503,true),[2,"emitiendo"]);
  assert.deepEqual(await probar(null,true),[2,"emitiendo"]);
  assert.deepEqual(await probar(503,false),[2,"desconocido"]);
  assert.deepEqual(await probar(403,true),[1,"desconocido"]);
});
test("El reloj del previo iOS respeta pausas, posición explícita, señal caducada y contenido oculto",()=>{
  const t=Date.now(),screen="iphone14";
  const leer=(item={},cambios={})=>estadoDirecto({screen,lastSeen:t-2000,
    item:{id,type:"video",startedAt:t-13000,ts:t-2000,...item},...cambios},screen,t);
  assert.equal(leer().pieza.segundos,13);
  assert.equal(leer({playback:{paused:true}}).pieza.segundos,11);
  assert.equal(leer({position:0}).pieza.segundos,2);
  assert.equal(leer({startedAt:t+1000}).pieza.segundos,null);
  assert.equal(leer({visible:false}).pieza,undefined);
  assert.equal(leer({},{lastSeen:t-171000}).pieza,undefined);
  assert.equal(leer({},{screen:"iphone-pro-max"}).pieza,undefined);
});
test("La tinta conserva el último póster y deja de contar como conectada al perder la señal",()=>{
  const v=estadoTinta(tinta);
  assert.equal(v.estado,"emitiendo"); assert.ok(fuentesStock(v.pieza)[0][1].endsWith("/poster.jpg"));
  assert.equal(estadoTinta(tinta,Date.now()+241000).estado,"ultimo");
  assert.equal(estadoTinta({...tinta,standby:true}).estado,"ultimo");
  assert.equal(estadoTinta({...tinta,screen:"distinta"}).estado,"desconocido");
  assert.equal(estadoTinta({...tinta,item:{id:"https://ajeno"}}).pieza,undefined);
  assert.equal(estadoTinta({...tinta,device:{eink:{status:"error"}}}).estado,"ultimo");
});
test("La taza solo anuncia el GIF y no expone nombres ni confirma el panel",()=>{
  const t=estadoTaza({ok:true,gif_at:1792000000000,status:{name:"privado"}});
  assert.equal(t.estado,"gemelo"); assert.doesNotMatch(JSON.stringify(t),/privado/);
  assert.equal(fuentesStock(t.pieza)[0][1],"/api/win95/iot?imagen=taza&v=1792000000000");
  assert.equal(estadoTaza(null).estado,"desconocido");
});
test("Stream Deck y ventiladores solo muestran caras de un puente reciente",()=>{
  const d={ok:true,enLinea:true,visto:Date.now(),hash:"abcd",miniaturas:["1",3,6,9,38,3]};
  assert.equal(estadoConsola(d,"stream-deck").estado,"emitiendo");
  assert.equal(estadoConsola(d,"stream-deck",Date.now()+32000).estado,"desconectado");
  assert.equal(estadoConsola(d,"otro").estado,"desconocido");
  assert.equal(fuentesStock(estadoConsola(d,"admiranext05").pieza).length,3);
  assert.equal(estadoTV({screen:"otro",online:true,age_s:5},"apple-watch-ultra").pieza,undefined);
});
test("Todos los IoT respeta el plano, bajas, agrupación y 32 por 16 del GIF",()=>{
  let d=D.configuracionBasica({ancho:1440,alto:1159},cat).disp;
  d=D.agregarEquipos(d,cat,["eink-sy11-ab","stream-deck","taza"]);
  const taza=d.elementos.at(-1);
  assert.equal(D.tamano(taza).w,32);assert.equal(D.huella(taza).w,640);
  const vieja={...d,elementos:d.elementos.map(e=>e===taza?{...e,resolucion:null}:e)};
  const nueva=D.actualizarTaza(vieja);
  assert.equal(nueva.elementos.at(-1).resolucion.alto,16);
  const todo=D.agregarEquipos(d,cat,cat.map(x=>x.id));
  assert.equal(todo.elementos.length,12);
  for(const a of todo.elementos) for(const b of todo.elementos) if(a!==b) assert.equal(D.solapan(a,b),false);
  assert.equal(D.agregarEquipos(todo,cat,cat.map(x=>x.id)),todo);
  assert.equal(D.agregarEquipos(d,cat,["iphone-duo","galaxy-z-fold5","galleon-100"],["galleon-100"]).elementos.at(-1).gemelo,"galaxy-z-fold5");
});
test("Extendido conserva la continuidad con posiciones negativas. Sincro muestra la pieza completa",()=>{
  const p={x:-400,y:-200,w:1000,h:400},a={...p,w:400},b={...p,x:0,w:600};
  const aa=marco("extendido",p,a,1280,720),bb=marco("extendido",p,b,1280,720);
  assert.equal(aa.x-a.w,bb.x); assert.equal(aa.w,bb.w);assert.equal(aa.y,bb.y);
  assert.deepEqual(marco("sincro",p,a,1280,720),{x:0,y:87.5,w:400,h:225});
  assert.equal(marco("extendido",p,a,0,720),null);
  const medio={videoWidth:1280,videoHeight:720},llamadas=[];
  const canvas={width:400,height:400,getContext:()=>({fillRect(){},drawImage:(...args)=>llamadas.push(args)})};
  dibujar(canvas,medio,"extendido",p,a);dibujar(canvas,medio,"extendido",p,b);
  assert.equal(llamadas.length,2);assert.equal(llamadas[0][0],llamadas[1][0]);
  assert.equal(fuenteDisponible({"eink-sy11-ab":estadoTinta(tinta)}),"eink-sy11-ab");
});
test("El lector de IoT exige sesión, no reenvía credenciales y solo pide imágenes de destinos registrados",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const base="https://www.admira.live/api/win95/iot";
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const peticion=s=>new Request(base+s,{headers:{cookie:COOKIE+"="+valor}});
  let n=0;
  const fetchImpl=async(u,o)=>{
    n++;assert.equal(o.redirect,"manual");assert.equal(o.credentials,"omit");assert.equal(new Headers(o.headers).get("cookie"),null);
    if(u.includes("signage/now")) return Response.json(tinta);
    if(u.endsWith("/gif.gif"))return new Response("<html>",{headers:{"content-type":"text/html"}});
    if(u.includes("/api/mug-status"))return Response.json({ok:true,gif_at:Date.now()});
    throw Error("offline");
  };
  const get=request=>onRequestGet({env,request,fetchImpl});
  assert.equal((await get(new Request(base))).status,401);
  assert.equal((await get(peticion("?imagen=constructor"))).status,404);
  assert.equal((await get(peticion("?imagen=admiranext01&lcd=../"))).status,404);assert.equal(n,0);
  assert.equal((await get(peticion("?imagen=taza"))).status,404);
  const r=await get(peticion(""));
  const j=await r.json();assert.equal(j.monitores.taza.estado,"gemelo");assert.equal(j.monitores["eink-sy11-ab"].estado,"emitiendo");
  assert.doesNotMatch(JSON.stringify(j),/privado/);
});

test("Enlaces de pantalla normalizados y acotados al canal, sin rutas ni URLs arbitrarias",()=>{
  const origen="https://www.admira.live";
  const p={x:-400,y:-200,w:1000,h:400},r={x:0,y:-200,w:600,h:400};
  const u=new URL(enlaceSalida(origen,"extendido","samsung-fold",p,r));
  assert.deepEqual(leerSalida(u.search).rect,{x:400,y:0,w:600,h:400});
  u.searchParams.set("zona","-9,0,9,10"); assert.equal(leerSalida(u.search),null);
  u.searchParams.set("zona","0,0,9,10");u.searchParams.set("fuente","https://otro");assert.equal(leerSalida(u.search),null);
});

const corsair="corsair-galleon-100";
function ejemploGalleon(ahora) {
  const d={screen:corsair,lastSeen:ahora-146000,producer:"galleon-usb-"+corsair,
    item:{id,type:"video",title:"Pieza",playlist:{name:"Música",total:6},
      playback:{paused:true,seconds:169.72386}}};
  const usb={state:{received:ahora-5000,paused:true,id,seconds:169.72386,selection:"privado"}};
  const fila={screen:corsair,role:"galleon",showing_id:id,last_seen:ahora-5000,online:true};
  return {d,usb,fila};
}
test("Galleon en pausa, ficha de 146 s y señal de 5 s. Se conserva el fotograma y caduca sin latidos",()=>{
  const ahora=Date.now(),{d,usb,fila}=ejemploGalleon(ahora);
  const actual=estadoGalleon(d,usb,null,ahora);
  assert.equal(actual.estado,"pausa");assert.equal(actual.visto,usb.state.received);
  assert.equal(actual.pieza.segundos,169.72386);assert.equal(actual.total,6);
  assert.equal(actual.playlist,"Música");assert.equal(actual.descargados,null);
  assert.doesNotMatch(JSON.stringify(actual),/privado/);
  const censo={screens:[fila]};
  assert.equal(estadoGalleon(d,null,censo,ahora).estado,"pausa");
  assert.equal(estadoGalleon(d,usb,censo,ahora+45000).estado,"desconectado");
  assert.equal(estadoGalleon(d,null,{screens:[{...fila,screen:"otro"}]},ahora).estado,"desconectado");
  assert.equal(estadoGalleon(d,null,{screens:[{...fila,showing_id:"otra"}]},ahora).estado,"conectado");
});
test("Galleon, reanudar, cambiar de pieza o ceder USB no arrastra el reloj de la ficha anterior",()=>{
  const ahora=Date.now(),{d,usb}=ejemploGalleon(ahora);
  usb.state.paused=false;
  const vivo=estadoGalleon(d,usb,null,ahora);
  assert.equal(vivo.estado,"emitiendo");assert.equal(vivo.pieza.segundos,174.72386);
  usb.state.id="1794501557972-nueva";
  const cambio=estadoGalleon(d,usb,null,ahora);
  assert.equal(cambio.pieza.tipo,"auto");assert.equal(cambio.pieza.id,usb.state.id);
  assert.equal(cambio.titulo,"");assert.equal(cambio.total,null);
  const reposo=estadoGalleon({...d,lastSeen:ahora,standby:true},usb,null,ahora);
  assert.equal(reposo.estado,"conectado");assert.equal(reposo.pieza,undefined);
  assert.equal(estadoGalleon(null,usb,null,ahora).estado,"emitiendo");
  assert.equal(estadoGalleon(d,{state:{...usb.state,received:ahora+5000}},null,ahora).estado,"desconectado");
  assert.equal(estadoGalleon(d,{state:{...usb.state,id:"https://ajeno"}},null,ahora).estado,"desconectado");
});
test("XpaceOS consulta el USB solo con sesión y comparte el censo con la tinta si falla el adaptador",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const url="https://www.admira.live/api/win95/iot?grupo=iot";
  const request=new Request(url,{headers:{cookie:COOKIE+"="+valor}});
  const {d,usb,fila}=ejemploGalleon(Date.now());
  let consultas=0,registros=0,fallo=false;
  const fetchImpl=async(u,o)=>{
    if(o.credentials!=="omit"||o.redirect!=="manual"||new Headers(o.headers).has("cookie"))throw Error("sesión");
    if(u==="https://admira.tv/api/galleon-usb-state"){consultas++;return fallo?new Response("",{status:503}):Response.json(usb);}
    if(u.endsWith("/signage/screens")){registros++;return Response.json({screens:[fila]});}
    if(u.endsWith("?screen="+corsair))return Response.json(d);
    if(u.endsWith("?screen=eink-sy11-ab") && !fallo)return Response.json(tinta);
    return new Response("",{status:404});
  };
  assert.equal((await onRequestGet({env,request:new Request(url),fetchImpl})).status,401);
  assert.equal(consultas,0);
  for(const n of [1,2]){
    fallo=n===2;
    const j=await (await onRequestGet({env,request,fetchImpl})).json();
    assert.equal(j.monitores["galleon-100"].estado,"pausa");
    assert.equal(consultas,n);assert.equal(registros,n-1);
  }
});

test("Taza · último rechazo de Bubble, sin marcar en línea ni filtrar el registro",()=>{
  const ts=1797281807692, text="Lenny Kravitz · Mr. Cab Driver";
  const d={ok:true,gif_at:ts,status:{ts,text,via:"gemelo",name:"privado"}};
  const pub={ts:ts+320,author:"Gemelo",via:"gemelo",text:text+" · enviado desde el gemelo"};
  const err={ts:ts+2007,author:"PlayerTaza",via:"editor",text:"GIF 36 fotograma(s) · CarlosGdG: RPC 11303 · 设备不在线"};
  const evaluar=(messages,ahora=ts+2500)=>estadoTaza(d,{ok:true,messages},ahora);
  const taza=evaluar([pub,err]);
  assert.equal(taza.falloTaza,11303);
  assert.equal(taza.estado,"gemelo");
  assert.equal(taza.pieza.revision,ts);
  assert.match(taza.titulo,/Lenny Kravitz.*11303/);
  assert.doesNotMatch(JSON.stringify(taza),/privado|CarlosGdG|设备/);
  for(const mensajes of [[pub],[err],[pub,err,err],[pub,{...err,ts:ts-1}],
    [pub,{...err,text:err.text.replace("36","28")}],[{...pub,text:"Otro GIF"},err],
    [pub,{...err,via:"web"}],[pub,{...err,text:"GIF 36 fotograma(s) · La taza ha aceptado el GIF."}]]){
    assert.equal(evaluar(mensajes).falloTaza,undefined);
    assert.equal(evaluar(mensajes).estado,"gemelo");
  }
  assert.equal(evaluar([pub,err],ts+300001).falloTaza,undefined);
  assert.equal(estadoTaza({...d,gif_at:ts+5},{ok:true,messages:[pub,err]},ts+4500).falloTaza,undefined);
});

test("El rechazo de un mural exige las seis imágenes del recorte de la taza",()=>{
  const ts=Date.now()-4000,text="Mural · BEST SONGS OF 1993";
  const d={ok:true,gif_at:ts,status:{ts,text,via:"gemelo"}};
  const messages=[{ts:ts+200,author:"Gemelo",via:"gemelo",text:text+" · enviado desde el gemelo"},
    {ts:ts+2933,author:"PlayerTaza",via:"editor",text:"GIF 6 fotograma(s) · CarlosGdG: RPC 11303 · 设备不在线"}];
  assert.equal(estadoTaza(d,{ok:true,messages}).falloTaza,11303);
  assert.equal(estadoTaza(d,{ok:false,messages}).falloTaza,undefined);
});
