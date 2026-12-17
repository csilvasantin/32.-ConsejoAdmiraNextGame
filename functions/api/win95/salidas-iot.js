/** Acuses de copias completas de una SALIDA WEB. Jamás cambian el estado de un aparato físico. */
import { sesionConsejero } from "./ojos-remotos.js";
import { IOT } from "../../../win95-xpaceos-lista.mjs";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json=(dato,status=200)=>Response.json(dato,{status,headers});
const prefijo="xpaceos:web:"+IOT.map(x=>x.id).join(".")+":";
const valida=k=>typeof k==="string"&&/^[a-f0-9]{32}$/.test(k);
export async function onRequestPost({request,env,fetchImpl=fetch}){
  if(request.headers.get("origin")!==new URL(request.url).origin || request.headers.get("content-type")!=="application/json" ||
    !await sesionConsejero(request,env,fetchImpl))return json({},403);
  const kv=env.RECORTE_KV||env.CONSUMOS_KV;
  if(!kv)return json({},503);
  const body=await request.json().catch(()=>null);
  if(Array.isArray(body?.leer)&&body.leer.length<=24&&body.leer.every(valida)){
    const salidas={};
    const ahora=Date.now();
    await Promise.all([...new Set(body.leer)].map(async k=>{
      const dato=await kv.get(prefijo+k,"json");
      if(dato && ahora>=dato.at && ahora-dato.at<90000)salidas[k]=dato;
    }));
    return json({salidas});
  }
  if(!valida(body?.salida)||!Number.isInteger(body.n)||body.n<0||body.n>IOT.length)return json({},400);
  await kv.put(prefijo+body.salida,JSON.stringify({n:body.n,at:Date.now()}),{expirationTtl:180});
  return json({ok:true});
}

// Si el CDN no permite GET con CORS, el panel con sesión puede guardar únicamente estas cinco piezas.
export async function onRequestGet({request,env,fetchImpl=fetch}){
  if(!await sesionConsejero(request,env,fetchImpl))return json({},401);
  const x=IOT.find(p=>p.id===new URL(request.url).searchParams.get("id"));
  if(!x)return json({},404);
  const r=await fetchImpl("https://stock.admira.store/stock/"+x.id+"/asset.mp4?v="+x.bytes,
    {credentials:"omit",redirect:"manual"});
  if(r.status!==200||!/^video\/mp4\b/i.test(r.headers.get("Content-Type")||"")||
    (r.headers.has("content-length") && Number(r.headers.get("content-length"))!==x.bytes))return json({},502);
  return new Response(r.body,{headers:{...headers,"Content-Type":"video/mp4","Cross-Origin-Resource-Policy":"same-origin"}});
}
