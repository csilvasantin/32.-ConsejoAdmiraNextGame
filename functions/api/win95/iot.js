/** Señales lentas del catálogo. Separadas de los móviles para no bloquear su reloj.
 * Solo destinos conocidos, sin reenviar la sesión ni exponer datos del puente. */
import { sesionConsejero } from "./ojos-remotos.js";
const TAZA = "https://playertaza.csilvasantin.workers.dev";
const TAZA_ALT = "https://www.ainimation.studio/taza";
const STORE = "https://www.admira.store";
const CONSOLAS = {
  "stream-deck": STORE + "/objeto/stream-deck/api",
  admiranext01: STORE + "/supercomputer/api",
  admiranext05: STORE + "/supercomputer/pc-cocina/api",
};
const TV = {"apple-watch-ultra":"apple-watch-ultra","iphone-pro-max":"iphone-pro-max","galleon-100":"corsair-galleon-100"};
const tinta = "eink-sy11-ab";
const hdr = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
const json = (v, status=200) => Response.json(v, {status,headers:hdr});
const stock = id => typeof id==="string" && /^\d{12,14}-[a-z0-9_-]{2,64}$/i.test(id);
const nombre = s => typeof s === "string" ? s.replace(/[\x00-\x1f]/g," ").trim().slice(0,100) : "";
const sin = (d, titulo="") => ({estado:d?"desconectado":"desconocido",titulo});
const vigente = (t, ahora, max) => Number.isFinite(t) && t<=ahora+3000 && ahora-t < max;

export function estadoTinta(d, ahora=Date.now()) {
  if (!d || d.screen !== tinta) return sin(null);
  const a = d.device?.eink, it=d.item;
  const pieza = stock(it?.id) ? {pieza:{id:it.id,tipo:"poster"}} : {};
  const vivo = vigente(d.lastSeen,ahora,240000);
  const bien = vivo && a?.status === "ok" && !a.lastError && !d.standby && !a.paused;
  const estado = bien && pieza.pieza ? "emitiendo" : pieza.pieza ? "ultimo" : vivo ? "conectado" : "desconectado";
  return {estado,pantalla:tinta,titulo:nombre(it?.title), ...pieza};
}

export function estadoTaza(d) {
  // El GIF del gemelo y el acuse físico son cosas distintas. El Worker no certifica el panel.
  if (!d?.ok || !Number.isSafeInteger(d.gif_at) || d.gif_at < 1) return sin(null,"Sin GIF confirmado");
  return {estado:"gemelo",pantalla:"playertaza",titulo:"Último GIF publicado · recepción física sin confirmar",
    pieza:{tipo:"taza",id:"taza-"+d.gif_at,revision:d.gif_at}};
}

export function estadoTV(s, canal) {
  if (!s || s.screen!==canal || !Number.isFinite(s.age_s) || s.age_s<0) return sin(null);
  if (!s.online || s.age_s>170) return sin(s);
  const p=s.playing;
  const pieza = stock(p?.id) && ["video","image","audio"].includes(p.kind) ?
    {pieza:{id:p.id,tipo:p.kind==="audio"?"poster":p.kind,segundos:Number.isFinite(p.elapsed_s)?p.elapsed_s:null}} : {};
  return {estado:!pieza.pieza?"conectado":p.paused===true?"pausa":"emitiendo",pantalla:canal,titulo:nombre(p?.title),...pieza};
}

export function estadoConsola(d,id,ahora=Date.now()) {
  if (!d?.ok || !Object.hasOwn(CONSOLAS,id)) return sin(null);
  if (!d.enLinea || !vigente(d.visto,ahora,30000)) return sin(d);
  const deck=id==="stream-deck";
  const caras=deck ? [0] : [...new Set((Array.isArray(d.miniaturas)?d.miniaturas:[]).map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=7))];
  const revision=deck && /^[a-z0-9_-]{1,128}$/i.test(d.hash||"") ? d.hash : Math.floor(d.visto/12000);
  return {estado:caras.length?"emitiendo":"conectado",pantalla:id,titulo:deck?"Teclas del Stream Deck":caras.length+" LCD",
    ...(caras.length?{pieza:{id:id+"-"+revision,tipo:id,revision,caras}}:{})};
}

async function leer(f,url,imagen=false) {
  try {
    const r=await f(url,{redirect:"manual",credentials:"omit",headers:{accept:imagen?"image/*":"application/json"},signal:AbortSignal.timeout(3400)});
    if (!r.ok) return null;
    if (!imagen) return await r.json();
    const mime=r.headers.get("content-type")?.split(";")[0];
    const max=mime==="image/gif"?40960:2000000;
    if (!/^image\/(gif|png|jpeg)$/i.test(mime)||Number(r.headers.get("content-length"))>max) return null;
    const b=await r.arrayBuffer();
    if (!b.byteLength||b.byteLength>max) return null;
    return new Response(b,{headers:{...hdr,"Content-Type":mime,"Cross-Origin-Resource-Policy":"same-origin"}});
  } catch { return null; }
}

async function taza(f,path,im=false) {
  return Promise.any([TAZA,TAZA_ALT].map(async h=>{
    const d=await leer(f,h+path,im);
    if (!d || (!im && !d.ok)) throw Error();
    return d;
  })).catch(()=>null);
}

export async function onRequestGet({request,env,fetchImpl=fetch}) {
  if (!await sesionConsejero(request,env,fetchImpl)) return json({ok:false},401);
  const q=new URL(request.url).searchParams;
  if (q.has("imagen")) {
    const id=q.get("imagen"), n=q.get("lcd");
    let r;
    if (id==="taza") r=await taza(fetchImpl,"/gif.gif",true);
    else if (id==="stream-deck") r=await leer(fetchImpl,CONSOLAS[id]+"/face.png",true);
    else if (Object.hasOwn(CONSOLAS,id) && /^[1-7]$/.test(n)) r=await leer(fetchImpl,CONSOLAS[id]+"/miniatura/"+n+".jpg",true);
    return r || json({ok:false},404);
  }
  const monitores={};
  if (q.get("grupo")==="paneles") {
    await Promise.all(Object.entries(CONSOLAS).map(async ([id,url])=>{
      monitores[id]=estadoConsola(await leer(fetchImpl,url+"/estado"),id);
    }));
  } else {
    const [e,t,tv]=await Promise.all([
      leer(fetchImpl,"https://api.admira.store/signage/now?screen="+tinta),
      taza(fetchImpl,"/api/mug-status"),
      leer(fetchImpl,"https://mcp-tv.admira.store/now?screens="+Object.values(TV).join(",")),
    ]);
    monitores[tinta]=estadoTinta(e);
    monitores.taza=estadoTaza(t);
    for(const [id,canal] of Object.entries(TV)) monitores[id]=estadoTV(tv?.ok&&Array.isArray(tv.screens)&&tv.screens.find(s=>s.screen===canal),canal);
  }
  return json({ok:true,monitores});
}
