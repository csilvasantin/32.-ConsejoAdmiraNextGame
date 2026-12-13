import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparar, conservarTinta, estadoTintaVisible, resumenFila, cabecera } from "./win95-xpaceos-hoja.mjs";
import { IOT, turno } from "./win95-xpaceos-lista.mjs";
import { leerSalida } from "./win95-xpaceos-mural.mjs";
import { configurada, estadoDirecto, estadoTinta, inventario } from "./functions/api/win95/iot.js";
import { onRequestGet, onRequestPost } from "./functions/api/win95/salidas-iot.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import * as D from "./win95-xpaceos-lib.mjs";
const cat=D.normalizarCatalogo(JSON.parse(readFileSync("windows95/xpaceos-gemelos-copia.json"))).gemelos;

test("Hoja ordenable, orden numérico, sin recuento al final en los dos sentidos",()=>{
  assert.match(cabecera(),/Playlist.*Total.*Descargados.*Última señal.*Último envío/);
  const a=[null,11,0,2].map((total,numero)=>({total,numero}));
  for(const dir of [1,-1])assert.deepEqual(a.slice().sort((x,y)=>comparar(x,y,"total",dir)).map(x=>x.total),dir===1?[0,2,11,null]:[11,2,0,null]);
});
test("Cada cierre reagrupa por huella y mantiene principal y bajas sin duplicar la ficha",()=>{
  const base=D.configuracionBasica({ancho:1440,alto:1159},cat).disp;
  const todo=D.agregarEquipos(base,cat,cat.map(x=>x.id));
  for (const e of todo.elementos.slice(1)){
    const d=D.quitar(D.marcarPrincipal(todo,e.id),e.id);
    assert.equal(d.elementos.length,10);
    assert.equal(d.elementos.filter(x=>x.principal).length,1);
    assert.equal(D.cajaTotal(d.elementos).w,d.elementos.reduce((sum,x)=>sum+D.huella(x).w,0));
    assert.equal(D.incorporarMonitores(d,cat,{[e.gemelo]:{estado:"pausa"}},[e.gemelo]),d);
    assert.equal(D.agregarEquipos(d,cat,[e.gemelo]).elementos.length,11);
  }
});
test("El Corsair USB conserva pausa, segundos y total. Las doce teclas no prueban descargas",()=>{
  const canal="corsair-galleon-100",ahora=Date.now();
  const x={screen:canal,lastSeen:ahora-9000,ip:"privado",item:{type:"video",id:IOT[1].id,playback:{paused:true,seconds:169.72},playlist:{name:"iPhone Pro Max",total:6,keys:Array(12).fill("privado")}}};
  const dato=estadoDirecto(x,canal,ahora);
  assert.equal(dato.estado,"pausa");assert.equal(dato.pieza.segundos,169.72);
  assert.equal(dato.total,6);assert.equal(dato.descargados,null);assert.doesNotMatch(JSON.stringify(dato),/privado/);
  assert.equal(estadoDirecto(x,canal,ahora+46000).estado,"desconectado");
  assert.equal(estadoDirecto(x,"otro").estado,"desconocido");
  x.item.playback.paused=false;
  assert.equal(estadoDirecto(x,canal,ahora).pieza.segundos,178.72);
});
test("Tinta separa la última imagen, un fallo BLE y la actividad del puente",()=>{
  const ahora=Date.now(),a={screen:"eink-sy11-ab",lastSeen:ahora,item:{id:IOT[2].id},device:{eink:{status:"ok",lastSendAt:new Date(ahora-83000).toISOString(),sends:1279}}};
  const s=estadoTinta(a,ahora);
  assert.equal(s.envio,ahora-83000);assert.equal(s.descargados,null);assert.match(estadoTintaVisible(s),/Online/);
  a.device.eink.status="error";
  assert.match(estadoTintaVisible(estadoTinta(a,ahora)),/error de envío/);
  assert.match(estadoTintaVisible(estadoTinta(a,ahora+245000)),/Sin señal reciente/);
});
test("No mezclar descargas de otra playlist ni contar la posición de reproducción",()=>{
  const cfg=configurada({ok:true,draft:{screen:"duo",name:"Música",items:[{stockId:"a"}]},auto:[{stockId:"a"},{stockId:"b"}]},"duo");
  assert.equal(cfg.total,2);
  assert.equal(resumenFila({pantalla:"otra"},cfg).total,null);
  assert.equal(resumenFila({total:4},cfg).playlist,null);
  assert.equal(inventario({total:3,index:1}).descargados,null);
  assert.equal(inventario({total:3,downloaded:0}).descargados,0);
  assert.equal(inventario({total:3,downloaded:4}).descargados,null);
});
test("#IoT tiene 5 vídeos distintos, salidas válidas y reloj común incluso al reiniciar el ciclo",()=>{
  assert.equal(new Set(IOT.map(x=>x.id)).size,5);
  const lista=IOT.map((x,i)=>({...x,ms:1000*(i+1)}));
  assert.equal(turno(lista,15000).pieza.id,IOT[0].id);
  assert.equal(turno(lista,1000).pieza.id,IOT[1].id);
  assert.equal(turno(lista,14999).pieza.segundos,4.999);
  assert.equal(turno(IOT,0),null);
  for(const modo of ["sincro","extendido"])assert.equal(leerSalida("?modo="+modo+"&fuente=iot&plano=500,500&zona=100,0,400,400").fuente,"iot");
});
test("Acuses de salida web con sesión, mismo origen, límite de 5, caducidad y descarga acotada",async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()};
  const base="https://www.admira.live/api/win95/salidas-iot";
  const {valor}=await emitir(env.PUERTA_FIRMA,"agente","Prueba");
  const headers={cookie:COOKIE+"="+valor,"content-type":"application/json",origin:new URL(base).origin};
  const salida="a".repeat(32);
  let valorKV;
  env.RECORTE_KV={put:async(k,v)=>{valorKV=JSON.parse(v)},get:async()=>valorKV};
  const post=body=>onRequestPost({env,request:new Request(base,{method:"POST",headers,body:JSON.stringify(body)})});
  assert.equal((await post({salida,n:6})).status,400);
  assert.equal((await post({salida,n:0})).status,200);
  assert.equal((await (await post({leer:[salida]})).json()).salidas[salida].n,0);
  valorKV.at-=95000;
  assert.deepEqual((await (await post({leer:[salida]})).json()).salidas,{});
  assert.equal((await onRequestGet({env,request:new Request(base+"?id=../../../",{headers})})).status,404);
  headers.origin="https://otro.invalid";
  assert.equal((await post({salida,n:5})).status,403);
});

test("SY11-ab toma sólo el reloj de presencia si /now no se ha reescrito",()=>{
  const ahora=Date.now(),screen="eink-sy11-ab",last_seen=ahora-14000;
  const d={screen,lastSeen:ahora-250000,item:{id:IOT[1].id,title:"Cartela"},device:{eink:{status:"ok",lastSendAt:new Date(ahora-310000).toISOString()}}};
  const otro={screen:"otra",online:true,last_seen:ahora};
  const registro={screen,online:true,last_seen,machine:"privado",device:{eink:{status:"error",lastError:"privado"}}};
  const censo={screens:[otro,registro]};
  const s=estadoTinta(d,ahora,censo);
  assert.equal(s.visto,last_seen);assert.equal(s.envio,ahora-310000);
  assert.equal(s.incidencia,false);assert.equal(s.estado,"ultimo");
  assert.doesNotMatch(JSON.stringify(s),/privado/);
  assert.match(estadoTintaVisible(s),/Puente activo/);
  assert.equal(estadoTinta(null,ahora,censo).pieza,undefined);
  assert.equal(estadoTinta(null,ahora,censo).estado,"conectado");
  for(const r of [otro,{...registro,online:false},{...registro,last_seen:ahora-360000},{...registro,last_seen:ahora+9999}])
    assert.equal(estadoTinta(d,ahora,{screens:[r]}).puente,false);
});
test("Una transferencia fallida o sin lectura no reemplaza la imagen válida del SY11-ab",()=>{
  const ahora=Date.now(),screen="eink-sy11-ab";
  function dato(i,status,seg){
    return estadoTinta({screen,lastSeen:ahora,item:{id:IOT[i].id,title:"Foto "+i},
      device:{eink:{status,lastSendAt:new Date(ahora-seg*1000).toISOString()}}},ahora);
  }
  const bien=dato(1,"ok",110),fallo=dato(2,"error",3);
  assert.equal(fallo.pieza,undefined);assert.equal(fallo.envio,null);
  const x=conservarTinta(fallo,bien);
  assert.equal(x.pieza.id,bien.pieza.id);assert.equal(x.envio,bien.envio);assert.equal(x.titulo,bien.titulo);
  assert.match(estadoTintaVisible(x),/error de envío/);
  assert.match(estadoTintaVisible(conservarTinta(dato(2,"error",5000),bien)),/fallo anterior/);
  const y=conservarTinta(undefined,x);
  assert.match(estadoTintaVisible(y),/sin lectura/);
  assert.equal(y.puente,false);assert.equal(y.envio,bien.envio);
  const z=dato(3,"ok",0);
  assert.equal(conservarTinta(z,y),z);
  assert.equal(conservarTinta(bien,z).pieza.id,z.pieza.id);
});
