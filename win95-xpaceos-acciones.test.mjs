import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { onRequestPost } from "./functions/api/win95/arrancar-iot.js";
import { normalizarCatalogo, canal } from "./win95-xpaceos-lib.mjs";
import { descripcion, enlaceGemelo, tipoArranque, resultadoArranque, solicitarArranque } from "./win95-xpaceos-acciones.mjs";

const {gemelos}=normalizarCatalogo(JSON.parse(readFileSync(new URL("./windows95/xpaceos-gemelos-copia.json",import.meta.url))));
const origen="https://www.admira.live";
const env={PUERTA_FIRMA:crypto.randomUUID()};
const off={estado:"desconectado"};
const ejecutar=async(datos,fetchImpl,rol="persona",origin=origen)=>{
  const headers={"Content-Type":"application/json",Origin:origin};
  if(rol) headers.Cookie=COOKIE+"="+(await emitir(env.PUERTA_FIRMA,rol,"Prueba")).valor;
  const request=new Request(origen+"/api/win95/arrancar-iot",{method:"POST",headers,body:JSON.stringify(datos)});
  return onRequestPost({request,env,fetchImpl});
};

test("La ayuda identifica el aparato incluso cuando no cabe su nombre",()=>{
  const texto=descripcion({nombre:"SY11-ab"},"eink-sy11-ab","Pantalla","","480×800","Online","Pieza 3");
  assert.match(texto,/^SY11-ab\nCargador de móvil con pantalla de tinta electrónica · 480×800\nOnline · Pieza 3$/);
  assert.match(descripcion({nombre:"Corsair Galleon 100 SD"},"galleon-100","Teclado","","720×384","Offline"),/LCD del teclado Corsair/);
});

test("El gemelo corresponde a su objeto original, aunque comparta canal, incluida la taza",()=>{
  for(const g of gemelos) assert.equal(enlaceGemelo(gemelos,g.id),g.url);
  assert.notEqual(enlaceGemelo(gemelos,"iphone-duo"),enlaceGemelo(gemelos,canal("iphone-duo")));
  assert.match(enlaceGemelo(gemelos,"taza"),/studio\/taza\/$/);
  assert.equal(enlaceGemelo(gemelos,null),"");
  for(const url of ["https://ainimation.studio.test/taza/","https://u@ainimation.studio/taza/","http://ainimation.studio/taza/","https://ainimation.studio/login","javascript:alert(1)","data:,hola"]) {
    assert.equal(enlaceGemelo([{id:"taza",url}],"taza"),"");
  }
});

test("El estado manda sobre el arranque y cada destino conserva sus límites",()=>{
  for(const g of gemelos) for(const estado of ["emitiendo","conectado","pausa","desconocido","gemelo"]) {
    assert.equal(tipoArranque(canal(g.id),{estado}),"");
  }
  for(const id of ["iphone-duo","iphone-duo-fisico","samsung-fold","eink-sy11-ab"]) {
    assert.equal(tipoArranque(canal(id),off),"player");
  }
  assert.equal(tipoArranque(canal("galaxy-z-fold5"),off),"local");
  assert.equal(tipoArranque("stream-deck",off),"admiranext01");
  assert.equal(tipoArranque("admiranext05",off),"admiranext05");
  assert.equal(tipoArranque("galleon-100",off),"local");
  assert.equal(tipoArranque("eink-sy11-ab",{estado:"ultimo",puente:false,sinLectura:true}),"");
  assert.equal(tipoArranque("eink-sy11-ab",{estado:"ultimo",puente:true,pausado:true}),"player");
});

test("Una solicitud en cola no es una señal del player. Se agota la espera y se puede reintentar",()=>{
  const p={inicio:100}, s={estado:"emitiendo",muestra:101};
  assert.equal(resultadoArranque(p,s,105),"activo");
  assert.equal(resultadoArranque(p,{...s,muestra:99},120),"esperando");
  assert.equal(resultadoArranque(p,off,45099),"esperando");
  assert.equal(resultadoArranque(p,off,45100),"agotado");
  assert.equal(resultadoArranque({...p,tinta:true},{...s,puente:false},150),"esperando");
  assert.equal(resultadoArranque({...p,tinta:true},{...s,puente:true,retenida:true},150),"esperando");
});

test("Servidor de arranque limitado a usuarios con escritura, origen propio y modelos autorizados",async()=>{
  let n=0;
  const f=async()=>{n++;return Response.json({ok:true})};
  const b={equipo:"samsung-fold"};
  assert.equal((await ejecutar(b,f,"persona","https://otro.test")).status,403);
  assert.equal((await ejecutar(b,f,"agente")).status,403);
  assert.equal((await ejecutar(b,f,null)).status,401);
  for(const datos of [{...b,cmd:"stop"},null,{equipo:["samsung-fold"]},{equipo:"galleon-100"},{equipo:"stream-deck"},{equipo:"__proto__"}]) {
    assert.equal((await ejecutar(datos,f)).status,400);
  }
  assert.equal(n,0);
});

test("Un doble clic solo envía la orden del equipo elegido, sin arrastrar sesión, fuente del mural ni URL",async()=>{
  for(const equipo of ["samsung-fold","iphone-duo-fisico","eink-sy11-ab"]) {
    let n=0;
    await solicitarArranque(async(url,o)=>{
      assert.equal(url,"/api/win95/arrancar-iot");
      assert.deepEqual(JSON.parse(o.body),{equipo});
      return ejecutar({equipo},async(u,op)=>{
        n++;
        assert.equal(op.redirect,"manual");
        assert.equal(op.credentials,"omit");
        assert.equal(new Headers(op.headers).get("cookie"),null);
        const duo=equipo==="iphone-duo-fisico",screen=equipo==="samsung-fold"?"samsung-galaxy-fold-8-mupi":equipo;
        assert.equal(u,duo?"https://admira.tv/api/twin-sync":"https://api.admira.store/locations/cmd");
        assert.deepEqual(JSON.parse(op.body),duo?{screen:"iphone-duo",kind:"cmd",from:"twin",action:"fuente-tv",client:"xpaceos-win95"}:{screen,id:screen,cmd:"resume"});
        return Response.json(duo?{accepted:true}:{ok:true});
      });
    },equipo);
    assert.equal(n,1);
  }
});

test("Los errores de red y rechazos del mando no producen un acuse positivo",async()=>{
  for(const f of [async()=>Response.json({ok:false}),async()=>{throw Error("sin red")},async()=>new Response(null,{status:302})]) {
    const r=await ejecutar({equipo:"samsung-fold"},f);
    assert.equal(r.status,502);
    await assert.rejects(solicitarArranque(async()=>r,"samsung-fold"),/no ha confirmado/);
  }
  await assert.rejects(solicitarArranque(async()=>Response.json({},{status:403}),"samsung-fold"),/permiso/);
});
