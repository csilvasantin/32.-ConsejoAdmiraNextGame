import test from "node:test";
import assert from "node:assert/strict";
import { fuentesStock } from "./win95-xpaceos-live.mjs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { estadoProtector, onRequestGet } from "./functions/api/win95/monitores.js";
import { canalProtector, usaCanalLocal, pintarSalidaLocal, salidaLocal } from "./win95-xpaceos-protector.mjs";
import { enlaceSalida, leerSalida, encuadrePagina, pintarPagina } from "./win95-xpaceos-mural.mjs";

const screen="virtual-win95", ahora=1797627163100, id="1797366321107-71zuvh";
const item={id:"stock-"+id,type:"video",title:"  Vídeo de prueba  ",ts:ahora-2000,startedAt:ahora-12000,
  url:"https://privado.invalid",playlist:{name:"Prueba",total:5,downloaded:0}};
const datos={ok:true,screen,lastSeen:ahora-2000,item};

test("Solo se pueden seguir los canales virtuales de los ordenadores de Win95",()=>{
  for (const c of [screen,screen+"-macstudio",screen+"-mbp14",screen+"-macmini"]) assert.equal(canalProtector(c),c);
  for (const c of [null,screen+"-iphone-duo","iphone14","samsung-fold",screen+"&ids=1","__proto__"]) assert.equal(canalProtector(c),null);
  assert.equal(usaCanalLocal({protector:true}),true);
  assert.equal(usaCanalLocal({protector:true,modo:"sincro",fuente:"iot"}),false);
  assert.equal(usaCanalLocal({modo:"extendido",fuente:"win95"}),true);
  assert.equal(usaCanalLocal({modo:"",fuente:"win95"}),false);
});
test("El previo usa el reloj del player, respeta la pausa y conserva cero descargas",()=>{
  const s=estadoProtector(datos,screen,ahora);
  assert.deepEqual(s.pieza,{id,tipo:"video",segundos:12});
  assert.equal(s.estado,"emitiendo");
  assert.equal(s.total,5);
  assert.equal(s.descargados,0);
  assert.equal(s.titulo,"Vídeo de prueba");
  const pausa=estadoProtector({...datos,item:{...item,playback:{seconds:4.7,paused:true}}},screen,ahora);
  assert.equal(pausa.estado,"pausa");
  assert.equal(pausa.pieza.segundos,4.7);
});
test("El canal ajeno, oculto, antiguo o sin identificador válido no genera un previo",()=>{
  for (const cambio of [{ok:false},{standby:true},{screen:"iphone14"},{lastSeen:ahora-320000},{lastSeen:ahora+5000},
    {item:{...item,visible:false}},{item:{...item,id:item.url}},{item:{...item,type:"interactive"}},{item:null}]) {
    assert.equal(estadoProtector({...datos,...cambio},screen,ahora).pieza,undefined);
  }
});
test("La API del protector exige sesión y solo consulta la pantalla validada sin propagar cookies",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const url="https://www.admira.live/api/win95/monitores?protector=";
  const llamadas=[];
  const fetchImpl=async(u,o)=>{
    llamadas.push(u);
    assert.equal(o.credentials,"omit");
    assert.equal(o.redirect,"manual");
    assert.equal(new Headers(o.headers).get("cookie"),null);
    return Response.json({...datos,lastSeen:Date.now()});
  };
  const pedir=(canal,login=true)=>onRequestGet({env,fetchImpl,request:new Request(url+canal,login?{headers:{Cookie:COOKIE+"="+valor}}:{})});
  assert.equal((await pedir(screen,false)).status,401);
  assert.equal((await pedir("iphone14")).status,400);
  assert.equal(llamadas.length,0);
  const r=await pedir(screen);
  assert.equal(r.status,200);
  assert.match(r.headers.get("cache-control"),/no-store/);
  const json=await r.json();
  assert.deepEqual(llamadas,["https://api.admira.store/signage/now?screen="+screen]);
  assert.deepEqual(Object.keys(json.monitores),["win95"]);
  assert.equal(json.monitores.win95.pieza.id,id);
  assert.doesNotMatch(JSON.stringify(json),/privado/);
});
function escenario(modo) {
  const medio={tagName:"VIDEO",readyState:4,videoWidth:1600,videoHeight:450};
  const acciones=[];
  const ctx={fillRect(){},drawImage:(...a)=>acciones.push(a),fillText:t=>acciones.push(t),
    save(){},restore(){},clip(){},beginPath(){},rect:(...a)=>acciones.push(a)};
  const canvas={width:800,height:450,getContext:()=>ctx};
  const pantalla=(id,x)=>({id,x,y:-95,resolucion:{ancho:800,alto:450},rot:0});
  const v={modo,mural:{fuente:{media:medio}},disp:{elementos:[pantalla("externa",-800),pantalla("navegador-0",0)]}};
  return {medio,acciones,canvas,v};
}
test("Extendido respeta la posición real de Win95, incluido el origen negativo y los cambios de orden",()=>{
  const {medio,acciones,canvas,v}=escenario("extendido");
  assert.ok(pintarSalidaLocal(canvas,v));
  assert.deepEqual(acciones.pop(),[medio,-800,0,1600,450]);
  const {plano,rect}=salidaLocal(v);
  const url=new URL(enlaceSalida("https://www.admira.live",v.modo,"win95",plano,rect));
  assert.deepEqual(leerSalida(url.search),{modo:v.modo,fuente:"win95",plano:{x:0,y:0,w:1600,h:450},rect:{x:800,y:0,w:800,h:450}});
  v.disp.elementos[0].x=800;
  pintarSalidaLocal(canvas,v);
  assert.deepEqual(acciones.pop(),[medio,0,0,1600,450]);
});
test("Sincro muestra la pieza entera y conserva sus proporciones en el escritorio clásico 640×480",()=>{
  const {medio,acciones,canvas,v}=escenario("sincro");
  pintarSalidaLocal(canvas,v);
  assert.deepEqual(acciones.pop(),[medio,0,112.5,800,225]);
  canvas.width=640;canvas.height=480;
  pintarSalidaLocal(canvas,v);
  assert.deepEqual(acciones,[[0,60,640,360],[medio,0,150,640,180]]);
});
test("Un vídeo vertical mantiene la relación de aspecto. Sin señal avisa y en Individual cede al player",()=>{
  const {medio,acciones,canvas,v}=escenario("sincro");
  medio.videoWidth=360;medio.videoHeight=640;
  pintarSalidaLocal(canvas,v);
  const [,,,w,h]=acciones.pop();
  assert.equal(w/h,9/16);
  medio.readyState=0;
  pintarSalidaLocal(canvas,v);
  assert.match(acciones.pop(),/Esperando/);
  v.modo="";
  assert.equal(pintarSalidaLocal(canvas,v),false);
  assert.equal(pintarSalidaLocal(canvas,null),false);
});
test("Los vídeos automáticos de Stock también llegan al visor, sin aceptar rutas libres",()=>{
  for (const id of ["auto-1163945015c6b1663b06","auto-8985fa5f5f9ec8776256"]) {
    const s=estadoProtector({...datos,item:{...item,id}},screen,ahora);
    assert.equal(s.pieza.id,id);
    assert.deepEqual(fuentesStock(s.pieza)[0],["video","https://api.admira.store/stock/asset/"+id]);
  }
  for(const id of ["auto-abc","auto-1163945015c6b1663b06/../x","auto-1163945015c6b1663b0x"]) {
    assert.equal(estadoProtector({...datos,item:{...item,id}},screen,ahora).pieza,undefined);
    assert.deepEqual(fuentesStock({id,tipo:"video"}),[]);
  }
});
test("Win95 solo reconoce la página canónica de Stock, sin reenviar direcciones",()=>{
  const id="xp-8614edd0fbe8a579", url="https://api.admira.store/stock/asset/"+id;
  const pagina={id,url,type:"interactive"};
  const leer=cambio=>estadoProtector({...datos,item:{...pagina,...cambio}},screen,ahora);
  assert.deepEqual(leer({}).pieza,{id,tipo:"interactivo",segundos:null});
  assert.doesNotMatch(JSON.stringify(leer({})),/https:/);
  for(const cambio of [{id:[id]},{id:"xp-foo"},{url:url+"?extra=1"},{url:"https://externo.invalid/"+id},{type:"video"}])
    assert.equal(leer(cambio).pieza,undefined);
  assert.equal(pintarPagina({},"xp-8614edd0fbe8a579/extra"),false);
});
test("Cada porción HTML conserva el mismo origen y escala que el plano de Win95",()=>{
  const {v}=escenario("extendido");
  const zona=salidaLocal(v);
  const der=encuadrePagina(800,450,zona);
  const izq=encuadrePagina(800,450,{...zona,rect:{...zona.rect,x:-800}});
  assert.equal(der.escala,izq.escala);
  assert.equal(der.tx,izq.tx-800);
  assert.equal(der.ty,izq.ty);
  assert.equal(encuadrePagina(0,0,zona),null);
  const sincro=encuadrePagina(640,480,{...zona,modo:"sincro"});
  assert.deepEqual(sincro,{x:0,y:60,w:640,h:360,tx:0,ty:0,escala:0.5});
});
