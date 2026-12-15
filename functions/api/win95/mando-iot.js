/** Mando de XpaceOS. Sólo el servidor traduce la acción en un comando para un canal fijo. */
import { sesion,json } from "../../_lanzadera.js";
import { enviarTaza } from "./proyeccion-iot.js";
import { IOT } from "../../../win95-xpaceos-lista.mjs";
import { pantalla,externo,fijo } from "../../../win95-xpaceos-canales.mjs";

const TV="https://admira.tv/api/", STORE="https://api.admira.store/", CMD=STORE+"locations/cmd";
const INK="eink-sy11-ab", DUO="iphone-duo-fisico";
const acuse=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const texto=x=>typeof x==="string"?x.replace(/[\x00-\x1f]/g," ").trim().slice(0,160):"";
const clave=x=>texto(x?.stockId||x?.id).replace(/^(?:stock-|default:)/,"");
const valido=id=>/^[\w.:-]{1,120}$/.test(id);
const fallo=status=>json({ok:false},status);
const opciones=()=>({credentials:"omit",redirect:"manual",signal:AbortSignal.timeout(6000)});
async function leer(f,url) {
  try {
    const r=await f(url,opciones());
    if(r.ok)return await r.json();
  } catch {}
  return null;
}
function item(x) {
  return {id:clave(x),titulo:texto(x?.title)||texto(x?.titulo)||"Sin título",tipo:texto(x?.type||x?.assetType)};
}
// WindowsiOS da prioridad a #teclaN y luego usa la posición en auto + manual.
export function teclasDuo(items) {
  const keys=new Map();
  for(let n=1;n<=9;n++) {
    const tagged=items.find(x=>Array.isArray(x?.tags)&&x.tags.some(t=>
      ["tecla"+n,"campaigntecla"+n].includes(String(t).toLowerCase().replace(/[^a-z0-9]/g,""))));
    const id=clave(tagged||items[n-1]);
    if(/^[a-zA-Z0-9-]{1,80}$/.test(id)&&!keys.has(id))keys.set(id,n);
  }
  return keys;
}
async function lista(f,equipo) {
  const screen=pantalla(equipo), duo=equipo===DUO;
  const [d,p]=await Promise.all([
    equipo==="taza"?null:leer(f,TV+"playlist?screen="+screen+"&player=1"+(duo?"":"&lang=es")),
    fijo(equipo)||duo?null:leer(f,equipo==="galleon-100"?STORE+"signage/now?screen="+screen:TV+"control/playlist/?screen="+screen)
  ]);
  const draft=d?.ok&&d.draft?.screen===screen&&Array.isArray(d.draft.items)?d.draft:null;
  const plan=draft?[...(Array.isArray(d.auto)?d.auto:[]),...draft.items]:[];
  const nombre=texto(draft?.name)||(draft?"Por defecto":"");
  if(equipo==="taza")return {nombre:"GIF de la taza",fuente:"Títulos de #IoT",items:IOT.map(item)};
  if(equipo===INK) {
    // El puente recibe números de Stock, no índices de playlist.
    const extra=IOT.filter(x=>!plan.some(y=>clave(y)===x.id));
    return {nombre:nombre||"Imagen de tinta",fuente:"Programada + #IoT",items:[...plan,...extra].map(x=>({...item(x),grupo:extra.includes(x)?"#IoT":""}))};
  }
  if(duo){
    const teclas=teclasDuo(plan);
    return draft?{nombre,fuente:"Teclas del Duo",items:plan.map(x=>({...item(x),tecla:teclas.get(clave(x))||null}))}:null;
  }
  if(equipo==="galleon-100"&&p?.screen===screen&&Array.isArray(p.item?.playlist?.keys)){
    const a=p.item.playlist;
    const keys=a.keys.filter(x=>valido(x?.id||"")).sort((x,y)=>x.position-y.position);
    if(keys.length)return {nombre:texto(a.name)||nombre,fuente:"Teclas del Corsair",items:keys.map(item)};
  }
  const efectiva=p?.ok===true&&Array.isArray(p.items)&&(!p.screen||p.screen===screen);
  if(!efectiva&&!draft)return null;
  return {nombre,fuente:efectiva?"Cola del player":"Programada",efectiva,items:(efectiva?p.items:plan).map(item)};
}
async function numeroTinta(f,id) {
  const d=await leer(f,"https://stock.admira.store/stock/index.json");
  const items=Array.isArray(d)?d:d?.items||d?.assets;
  if(!Array.isArray(items))return null;
  const p=items.find(x=>x?.id===id&&!x.oculto&&["image","video","animation"].includes(x.type));
  const n=Number(p?.num);
  return Number.isInteger(n)&&n>0&&n<=999999&&items.find(x=>Number(x?.num)===n)?.id===id?n:null;
}
export async function onRequestGet({request,env,fetchImpl:f=fetch}) {
  const u=await sesion(request,env,f);
  if(!u.ok)return fallo(u.status);
  const q=new URL(request.url).searchParams,equipo=q.get("equipo"),screen=pantalla(equipo);
  if(!screen)return fallo(400);
  if(q.has("acuse")){
    const token=q.get("acuse"),cid=Number(q.get("cid")),cmd=q.get("cmd");
    if(!acuse.test(token)||!Number.isSafeInteger(cid)||cid<=0||!/^(next|prev|audioon|audiooff|goto-\d{1,3}|content-\d{1,6}|follow)$/.test(cmd))return fallo(400);
    const r=await leer(f,CMD+"/ack?id="+screen+"&action="+token+"&_="+Date.now());
    const a=r?.seen&&r.ack;
    const confirmado=a&&a.cid===cid&&a.action===token&&a.screen===screen&&a.cmd===cmd&&["executed","failed"].includes(a.status);
    return json({ok:true,estado:confirmado?a.status:"pendiente"});
  }
  const data=await lista(f,equipo);
  if(!data)return fallo(502);
  const items=data.items.map((x,i)=>({...x,elegible:!externo(equipo)&&valido(x.id)&&(
    fijo(equipo)||!!x.tecla||(data.efectiva===true&&i<1000))}));
  return json({ok:true,equipo,nombre:data.nombre,fuente:data.fuente,items});
}
export async function onRequestPost({request,env,fetchImpl:f=fetch}) {
  if(request.headers.get("Origin")!==new URL(request.url).origin||
     request.headers.get("Content-Type")?.split(";")[0].trim()!=="application/json")return fallo(403);
  const u=await sesion(request,env,f,{escritura:true});
  if(!u.ok)return fallo(u.status);
  const b=await request.json().catch(()=>null);
  const equipo=b?.equipo,screen=pantalla(equipo),duo=equipo===DUO,accion=b?.accion;
  if(!screen||externo(equipo)||Object.keys(b).length!==(accion==="elegir"?4:2))return fallo(400);
  let orden;
  try {
    if(accion==="elegir"){
      if(!Number.isInteger(b.indice)||b.indice<0||b.indice>999||typeof b.id!=="string"||!valido(b.id))return fallo(400);
      // Volver a consultar al mismo equipo evita enviar una posición desfasada.
      const data=await lista(f,equipo);
      const x=data?.items[b.indice];
      if(!x||x.id!==b.id)return fallo(409);
      if(equipo==="taza")return await enviarTaza(f,{modo:"sincro",pieza:x.id});
      if(equipo===INK){
        const n=await numeroTinta(f,x.id);
        if(!n)return fallo(409);
        orden={cmd:"content-"+n};
      }else if(duo&&x.tecla)orden={action:"key",arg:x.tecla};
      else if(data.efectiva===true)orden={cmd:"goto-"+b.indice};
      else return fallo(409);
    }else if(equipo===INK&&accion==="seguir")orden={cmd:"follow"};
    else if(duo&&accion==="volver")orden={action:"key",arg:0};
    else if(!fijo(equipo)&&["next","prev","mute","unmute"].includes(accion)){
      orden=duo?{action:accion}:{cmd:accion==="mute"?"audiooff":accion==="unmute"?"audioon":accion};
    }else return fallo(400);
    const payload=duo?{screen,from:"twin",kind:"cmd",client:"xpaceos-win95",...orden}:{screen,id:screen,...orden};
    const r=await f(duo?TV+"twin-sync":CMD,{...opciones(),method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(!r.ok)return fallo(r.status===429?429:502);
    const d=await r.json();
    if(duo?d?.accepted!==true:d?.ok!==true)return fallo(502);
    const comprobante=!duo&&acuse.test(d.action)&&Number.isSafeInteger(d.cid)&&d.cid>0?{acuse:d.action,cid:d.cid,cmd:orden.cmd}:null;
    return json({ok:true,comprobante},202);
  }catch{return fallo(502);}
}
