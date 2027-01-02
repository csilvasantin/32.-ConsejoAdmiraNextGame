import {sesion,json,kv} from "../../_lanzadera.js";
import {llaveControlValida} from "./control.js";
import {IOT} from "../../../win95-xpaceos-lista.mjs";
import {gifTaza,textoTaza} from "../../../win95-xpaceos-taza.mjs";
import {receptor} from "../../_xpaceos-receptor.js";
import {igualConstante} from "../../../win95-contador-lib.mjs";

const prefijo="xpaceos:macstudio:salida:";
const TV="https://playertaza.csilvasantin.workers.dev";
const ADMIRA_TV_WALL="https://admira.tv/api/wall";
const clave=k=>typeof k==="string"&&/^[a-f0-9]{32}$/.test(k);
const lista=IOT.map(p=>p.id);
function enteros(v,n,max=500000){
  return Array.isArray(v)&&v.length===n&&v.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=max);
}
export function geometria(p) {
  if(!p||!["sincro","extendido"].includes(p.modo)||!enteros(p.plano,2)||!enteros(p.zona,4)||
    !enteros(p.tiempos,lista.length,3600000)||p.tiempos.some(t=>t<1000))return false;
  const [w,h]=p.plano,[x,y,a,b]=p.zona;
  const avance=p.avance??0;
  if(!Number.isSafeInteger(avance)||avance<0||avance>=p.tiempos.reduce((a,b)=>a+b,0))return false;
  return a>0&&b>0&&x+a<=w&&y+b<=h;
}

export async function encolar(env,equipo,accion="abrir",salida=null) {
  const store=kv(env);
  if(!store || !["samsung-fold","iphone-duo-fisico","iphone-14-pro-max-macstudio"].includes(equipo))return false;
  const id=crypto.randomUUID();
  await store.put(prefijo+"orden:"+id,"1",{expirationTtl:90,metadata:{id,equipo,accion,salida,ts:Date.now()}});
  return true;
}

export async function onRequestGet({request,env}) {
  if(!new URL(request.url).searchParams.has("puente")) {
    // Solo el reproductor vacío. Los contenidos requieren una salida temporal.
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>XpaceOS · #IoT</title><style>body{margin:0;background:#000;color:white;overflow:hidden}main{position:fixed;overflow:hidden;inset:0}video{position:absolute;object-fit:fill}p{position:fixed;top:44%;width:100%;text-align:center;font:20px system-ui}</style><main><video muted playsinline></video></main><p>XpaceOS</p><script>('+receptor+')()</script>',{headers:{
      "Content-Type":"text/html;charset=UTF-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer",
      "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src https://stock.admira.store; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      "X-Robots-Tag":"noindex, nofollow"}});
  }
  if(!await llaveControlValida(request,env))return json({ok:false},401);
  const store=kv(env);
  if(!store)return json({ok:false},503);
  const pendientes=await store.list({prefix:prefijo+"orden:",limit:64});
  const ordenes=pendientes.keys.map(k=>k.metadata).filter(o=>o&&o.ts>Date.now()-45000&&o.ts<=Date.now()+2000)
    .sort((a,b)=>a.ts-b.ts);
  return json({ok:true,ordenes});
}

export async function enviarTaza(f,b) {
  const i=lista.indexOf(b.pieza);
  if(i<0||!["sincro","extendido"].includes(b.modo))return json({ok:false},400);
  const recorte=b.modo==="extendido";
  if(recorte && (!Array.isArray(b.cuadros)||!b.cuadros.length||b.cuadros.length>6||
    b.cuadros.some(p=>!enteros(p,512,255))))return json({ok:false},400);
  const titulo=(recorte?"Mural · ":"")+(i===2?"Lenny Kravitz · Mr. Cab Driver":IOT[i].titulo);
  const opts={credentials:"omit",redirect:"manual",signal:AbortSignal.timeout(6000)};
  const estado=await f(TV+"/api/store-binding",opts);
  if(!estado.ok)return json({ok:false},502);
  const cfg=await estado.json();
  if(!cfg.ok || (cfg.binding?.enabled && !["iphone-duo","fold-carlos-pruebas"].includes(cfg.binding.screen)))return json({ok:false,protegida:true},409);
  const bytes=gifTaza(recorte?b.cuadros:textoTaza(i));
  const r=await f(TV+"/api/twin-gif?title="+encodeURIComponent(titulo),{...opts,
    method:"POST",headers:{"Content-Type":"image/gif"},body:bytes});
  const d=await r.json();
  if(!r.ok||!d?.ok)return json({ok:false},d?.retry_ms?429:502);
  return json({ok:true,publicado:true,encolado:d.bubble?.queued===true,ts:d.gif_at||null});
}


export async function enviarMuro(env,f,b){
  const token=String(env?.VOLCADO_WIN95_TOKEN||"").trim();
  if(!token)return json({ok:false,error:"sin_token_muro"},503);
  const limpiar=b?.fin===true||b?.modo==="individual"||b?.modo==="own";
  let payload;
  if(limpiar){
    payload={group:"xpaceos",mode:"own"};
  }else{
    if(!["sincro","extendido"].includes(b?.modo)||!enteros(b?.plano,2))return json({ok:false},400);
    if(!b?.zonas||typeof b.zonas!=="object"||Array.isArray(b.zonas))return json({ok:false},400);
    const zonas={};
    for(const [k,v] of Object.entries(b.zonas)){
      if(!/^[a-z0-9-]{2,48}$/.test(k))continue;
      if(!Array.isArray(v)||(v.length!==4&&v.length!==5))continue;
      const [x,y,w,h,rot=0]=v;
      if(![x,y,w,h,rot].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=500000)||!(w>0&&h>0))continue;
      zonas[k]=[x,y,w,h,rot%360];
    }
    if(!Object.keys(zonas).length)return json({ok:false},400);
    // También para navegadores con la versión anterior: fold-carlos-pruebas es el Fold 8.
    const fold8=zonas["samsung-galaxy-fold-8-mupi"]||zonas["samsung-fold"];
    if(fold8)zonas["fold-carlos-pruebas"]=[...fold8];
    if(!b?.media||typeof b.media!=="object")return json({ok:false},400);
    const ttlMs=Math.min(180000,Math.max(15000,Number(b.ttlMs)||90000));
    payload={
      group:"xpaceos",
      mode:b.modo==="extendido"?"extended":"sync",
      plano:b.plano,
      zonas,
      media:b.media,
      ttlMs,
    };
  }
  const r=await f(ADMIRA_TV_WALL,{
    method:"POST",
    credentials:"omit",
    redirect:"manual",
    signal:AbortSignal.timeout(6000),
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
    body:JSON.stringify(payload),
  });
  let d=null;
  try{d=await r.json();}catch{}
  if(!r.ok)return json({ok:false,status:r.status,error:d?.error||"wall_error"},502);
  return json({ok:true,muro:d});
}

export async function onRequestPost({request,env,fetchImpl=fetch}){
  if(request.headers.get("Origin")!==new URL(request.url).origin||
    request.headers.get("Content-Type")!=="application/json")return json({ok:false},403);
  const raw=await request.text();
  if(raw.length>16000)return json({ok:false},413);
  let b;
  try {b=JSON.parse(raw);}catch{return json({ok:false},400);}
  const store=kv(env);
  if(!store)return json({ok:false},503);
  if(clave(b?.ver)){
    const p=await store.get(prefijo+"actual","json");
    if(!p||!igualConstante(b.ver,p.salida)||Date.now()-p.ts>150000)return json({ok:false},410);
    if((b.avance??0)===(p.avance??0)&&b.modo===p.modo&&lista.includes(b.pieza)&&Number.isFinite(b.segundos)&&b.segundos>=0&&b.segundos<3600) {
      await store.put(prefijo+"visto:"+p.salida,JSON.stringify({ts:Date.now(),modo:p.modo,avance:p.avance||0,pieza:b.pieza,segundos:b.segundos}),{expirationTtl:90});
    }
    return json({lista,ahora:Date.now(),modo:p.modo,avance:p.avance||0,tiempos:p.tiempos,plano:p.plano,zona:p.zona});
  }
  const user=await sesion(request,env,fetchImpl,{escritura:true});
  if(!user.ok)return json({ok:false},user.status);
  if(b?.muro===true){
    try{return await enviarMuro(env,fetchImpl,b);}catch{return json({ok:false},502);}
  }
  if(b?.taza===true){
    try{return await enviarTaza(fetchImpl,b);}catch{return json({ok:false},502);}
  }
  if(!clave(b?.salida))return json({ok:false},400);
  const actual=await store.get(prefijo+"actual","json");
  const misma=actual?.salida===b.salida;
  if(b.consulta===true){
    const senal=misma?await store.get(prefijo+"visto:"+b.salida,"json"):null;
    return json({ok:true,senal:senal&&senal.ts> Date.now()-15000 && senal.modo===actual.modo&&(senal.avance??0)===(actual.avance??0)?senal:null});
  }
  if(b.fin===true){
    if(misma){
      await store.delete(prefijo+"actual");
      await encolar(env,"samsung-fold","volver",b.salida);
    }
    return json({ok:true});
  }
  if(!geometria(b))return json({ok:false},400);
  if(!misma && !b.iniciar)return json({ok:false},409);
  const p={salida:b.salida,modo:b.modo,avance:b.avance||0,tiempos:b.tiempos,plano:b.plano,zona:b.zona,ts:Date.now()};
  await store.put(prefijo+"actual",JSON.stringify(p),{expirationTtl:180});
  if(!misma||b.reabrir===true)await encolar(env,"samsung-fold","proyectar",p.salida);
  return json({ok:true},202);
}
