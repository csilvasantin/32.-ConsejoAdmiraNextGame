/** Señales lentas del catálogo. Separadas de los móviles para no bloquear su reloj.
 * Solo destinos conocidos, sin reenviar la sesión ni exponer datos del puente. */
import { sesionConsejero } from "./ojos-remotos.js";
import { pantalla } from "../../../win95-xpaceos-canales.mjs";
import { IOT } from "../../../win95-xpaceos-lista.mjs";
import { textoTaza } from "../../../win95-xpaceos-taza.mjs";
const TAZA = "https://playertaza.csilvasantin.workers.dev";
const TAZA_ALT = "https://www.ainimation.studio/taza";
const STORE = "https://www.admira.store";
const CONSOLAS = {
  "stream-deck": STORE + "/objeto/stream-deck/api",
  admiranext01: STORE + "/supercomputer/api",
  admiranext05: STORE + "/supercomputer/pc-cocina/api",
};
// Se conserva la clave del plano. El previo, la lista y el mando consultan el mismo canal.
const IPHONE14 = "iphone-14-pro-max-macstudio";
const TV = Object.fromEntries([IPHONE14,"apple-watch-ultra","iphone-pro-max","galleon-100"]
  .map(id => [id, pantalla(id)]));
const tinta = "eink-sy11-ab";
const hdr = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
const json = (v, status=200) => Response.json(v, {status,headers:hdr});
const stock = id => typeof id==="string" && /^\d{12,14}-[a-z0-9_-]{2,64}$/i.test(id);
const nombre = s => typeof s === "string" ? s.replace(/[\x00-\x1f]/g," ").trim().slice(0,100) : "";
const sin = (d, titulo="") => ({estado:d?"desconectado":"desconocido",titulo});
const vigente = (t, ahora, max) => Number.isFinite(t) && t<=ahora+3000 && ahora-t < max;

const cuenta = x => Number.isSafeInteger(x) && x>=0 && x<=100000 ? x : null;

// No confundir canales/posiciones, teclas preparadas ni bytes de caché con ficheros completos.
export function inventario(p, totalAlternativo=null) {
  const total=cuenta(p?.total) ?? cuenta(totalAlternativo);
  const descargados=cuenta(p?.downloaded) ?? cuenta(p?.downloadedCount);
  return {playlist:nombre(p?.name),total,
    descargados:descargados!==null && (total===null || descargados<=total) ? descargados : null};
}
// /screen/cache conserva hasta 10 minutos el inventario de la cola del player.
// No es un latido. Solo salen recuentos, nunca la lista de archivos del equipo.
function disco(datos,canal,claves,ahora) {
  const c=datos?.cache;
  if(!datos?.ok || datos.screen!==canal || !vigente(c?.at,ahora,600000) ||
     cuenta(c.total)===null || !Array.isArray(c.ready) || c.ready.length>300) return null;
  const ids=new Set();
  for(const id of c.ready) {
    if(typeof id!=="string" || !id.trim() || id.length>80) return null;
    ids.add(id.replace(/^default:/,""));
  }
  if(ids.size>c.total || (c.ready.length===300 && c.total>300))return null;
  // Con lista explícita, los archivos tienen que pertenecer a esa programación.
  if(claves.size && (c.total!==claves.size || [...ids].some(id=>!claves.has(id)))) return null;
  return {total:c.total,descargados:ids.size,at:c.at};
}
export function configurada(d,canal,datosDisco=null,ahora=Date.now()) {
  const p=d?.draft;
  if (!d?.ok || p?.screen!==canal || !Array.isArray(p.items)) return null;
  const claves=new Set();
  for(const item of [...p.items,...(Array.isArray(d.auto)?d.auto:[])]) {
    const k=item?.stockId || item?.id;
    if(typeof k!=="string"||!k.trim())return null;
    claves.add(k.replace(/^default:/,""));
  }
  const copia=disco(datosDisco,canal,claves,ahora);
  return {playlist:nombre(p.name)||"Por defecto",total:claves.size,canal,...(copia?{copia}:{})};
}
export function estadoDirecto(d,canal,ahora=Date.now()) {
  if(!d || d.screen!==canal || d.ok===false || !Number.isFinite(d.lastSeen) || d.lastSeen>ahora+3000) return sin(null);
  const visto=d.lastSeen;
  if(!vigente(visto,ahora,canal==="corsair-galleon-100"?45000:170000)) return {...sin(d),visto};
  const esIPhone14=canal===TV[IPHONE14];
  const item=d.standby||(esIPhone14 && d.item?.visible===false)?null:d.item;
  const p=item?.playback;
  const paused=p?.paused===true || d.health?.paused===true;
  // El player nativo marca inicio y latido en ms según el mismo reloj del móvil.
  // El tiempo desde la recepción se suma solo una vez, y nunca durante la pausa.
  const relojIOS=esIPhone14 && Number.isFinite(item?.ts) &&
    Number.isFinite(item.startedAt) && item.startedAt>0 && item.startedAt<=item.ts;
  const seg=p?.seconds??item?.position??(relojIOS?(item.ts-item.startedAt)/1000:null);
  const t=Number.isFinite(seg)&&seg>=0 ? seg+(paused?0:Math.max(0,ahora-visto)/1000) : null;
  const id=typeof item?.id==="string"?item.id.replace(/^[a-z0-9._-]+:/i,""):"";
  const estado=estadoTV({screen:canal,online:true,age_s:0,
    playing:{id,kind:item?.type,paused,title:item?.title,elapsed_s:t}},canal);
  return {...estado,visto,...inventario(item?.playlist)};
}

// El adaptador publica cada 10 s. En pausa, /now puede mantener el mismo
// documento 240 s. La fecha de escritura de la pieza no mide la presencia USB.
const galleon=TV["galleon-100"];
const usbVigente=(u,ahora)=>vigente(u?.received,ahora,30000) && stock(u.id) &&
  typeof u.paused==="boolean" && Number.isFinite(u.seconds) && u.seconds>=0;

export function estadoGalleon(d,usb,registro,ahora=Date.now()) {
  const ficha=d?.screen===galleon && d.ok!==false && vigente(d.lastSeen,ahora,Number.MAX_SAFE_INTEGER)
    && (!d.producer || d.producer==="galleon-usb-"+galleon) ? d : null;
  const u=usb?.state;
  if(usbVigente(u,ahora) && (!ficha || u.received>=ficha.lastSeen ||
      (!ficha.standby && ficha.item?.id===u.id && ficha.lastSeen-u.received<1000))) {
    // Solo asociar título, formato y lista cuando coincida la pieza. Durante
    // un cambio puede llegar el nuevo fotograma antes que los metadatos.
    const item=ficha?.item?.id===u.id ? ficha.item : null;
    const segundos=u.seconds+(u.paused?0:Math.max(0,ahora-u.received)/1000);
    const tipo=item?.type==="audio"?"poster":["video","image"].includes(item?.type)?item.type:"auto";
    return {estado:u.paused?"pausa":"emitiendo",pantalla:galleon,visto:u.received,
      pieza:{id:u.id,tipo,segundos,...(item?.type==="audio"?{audio:true}:{})},titulo:nombre(item?.title),...inventario(item?.playlist)};
  }
  const directo=estadoDirecto(ficha,galleon,ahora);
  if(vigente(ficha?.lastSeen,ahora,45000)) return directo;
  // El censo es el respaldo si se pierde la consulta USB. El indicador general
  // de 6 min no basta para este teclado. No animar una imagen antigua.
  const r=Array.isArray(registro?.screens) && registro.screens.find(x=>x?.screen===galleon);
  if(r?.role!=="galleon" || r.online!==true || !vigente(r.last_seen,ahora,45000)) return directo;
  if(ficha && vigente(ficha.lastSeen,ahora,270000) && ficha.item?.playback?.paused===true &&
     r.showing_id===ficha.item.id && stock(r.showing_id)) {
    return estadoDirecto({...ficha,lastSeen:r.last_seen},galleon,ahora);
  }
  return {estado:"conectado",pantalla:galleon,visto:r.last_seen,titulo:""};
}

async function leerTV(f,canal,censo) {
  const [d,usb]=await Promise.all([
    // Un único reintento de lectura para el iPhone si falla el transporte.
    // 2 × 3,4 s quedan dentro del límite de 8 s de la vista.
    leer(f,"https://api.admira.store/signage/now?screen="+canal,false,canal===TV[IPHONE14]),
    canal===galleon ? leer(f,"https://admira.tv/api/galleon-usb-state") : null,
  ]);
  if(canal!==galleon) return estadoDirecto(d,canal);
  const s=estadoGalleon(d,usb,null);
  if(s.estado!=="desconocido" && s.estado!=="desconectado") return s;
  return estadoGalleon(d,usb,await censo());
}

// /now puede conservar la misma ficha 4 minutos. /screens actualiza el reloj con
// cada latido, pero su contenido y la última incidencia pueden ser mucho más viejos.
// De ese registro sólo se toma la presencia de este canal.
export function estadoTinta(d, ahora=Date.now(), registro=null) {
  const panel=Array.isArray(registro?.screens) && registro.screens.find(r=>r?.screen===tinta);
  const presente=panel?.online===true && vigente(panel.last_seen,ahora,360000);
  if (!d || d.screen!==tinta || d.ok===false) {
    return presente ? {estado:"conectado",pantalla:tinta,puente:true,visto:panel.last_seen} : sin(null);
  }
  const a=d.device?.eink, it=d.item;
  const visto=vigente(d.lastSeen,ahora,Number.MAX_SAFE_INTEGER)?d.lastSeen:null;
  const vivo=vigente(visto,ahora,240000);
  const puente=presente || (vivo && !!a);
  const incidencia=!!(a?.lastError || a?.status==="error");
  const pausado=!!(a?.paused||d.standby);
  const fecha=Date.parse(a?.lastSendAt);
  const envio=Number.isFinite(fecha) && fecha>0 && fecha<=ahora+3000 && a?.status==="ok" && !incidencia ? fecha : null;
  const pieza=stock(it?.id) && !incidencia ? {pieza:{id:it.id,tipo:a?.pin && it.type==="image"?"image":"poster"}} : {};
  // La presencia por sí sola nunca certifica un envío ni una descarga.
  const bien=vivo && a?.status==="ok" && !incidencia && !pausado;
  const estado=bien && pieza.pieza ? "emitiendo" : pieza.pieza || incidencia ? "ultimo" : puente ? "conectado" : "desconectado";
  return {estado,pantalla:tinta,titulo:incidencia?"":nombre(it?.title),...pieza,
    visto:presente?Math.max(visto||0,panel.last_seen):visto,envio,puente,incidencia,pausado,
    falloAnterior:incidencia && Number.isFinite(fecha) && fecha>0 && ahora-fecha>=360000,
    playlist:a?.pin?"Imagen fija":"Imagen de tinta",total:stock(it?.id)?1:null,descargados:null};
}

async function leerTinta(f,cargarCenso) {
  const actual=await leer(f,"https://api.admira.store/signage/now?screen="+tinta);
  // Evitar leer el censo en cada refresco de un panel que acaba de informar.
  const censo=actual?.screen===tinta && actual.device?.eink && vigente(actual.lastSeen,Date.now(),150000) ?
    null : await cargarCenso();
  return estadoTinta(actual,Date.now(),censo);
}

// El registro público aporta diagnósticos, nunca prueba de reproducción.
// No devolver entradas, nombres de cuentas ni texto libre del registro.
const rotulos=IOT.map((p,i)=>i===2?"Lenny Kravitz · Mr. Cab Driver":p.titulo);
const cuadros=rotulos.map((_,i)=>textoTaza(i).length);
function gifIoT(d,ahora) {
  const x=d?.status;
  if(!d?.ok || !Number.isSafeInteger(d.gif_at) || x?.ts!==d.gif_at || x.via!=="gemelo" ||
     !vigente(x.ts,ahora,300000))return null;
  if(typeof x.text!=="string")return null;
  const mural=x.text.startsWith("Mural · ");
  const i=rotulos.findIndex(t=>((mural?"Mural · ":"")+t).slice(0,60)===x.text);
  return i<0?null:{titulo:x.text,cuadros:mural?6:cuadros[i]};
}

function falloEnRegistro(registro,gif,ts,ahora) {
  if(!registro?.ok || !Array.isArray(registro.messages))return false;
  const eventos=registro.messages.filter(m=>Number.isSafeInteger(m?.ts) && m.ts>=ts &&
    m.ts<=Math.min(ts+25000,ahora+3000) && (m.via==="gemelo" ||
    (m.author==="PlayerTaza" && m.via==="editor" && typeof m.text==="string" && /^GIF [0-9]+ fotograma/.test(m.text))));
  // Sin ID compartido, exigir un único par publicación-respuesta contiguo.
  const [publicacion,resultado]=eventos;
  return eventos.length===2 && publicacion.author==="Gemelo" && publicacion.via==="gemelo" &&
    publicacion.ts-ts<=5000 && publicacion.text===gif.titulo+" · enviado desde el gemelo" &&
    resultado.ts>=publicacion.ts && resultado.via==="editor" &&
    resultado.text.startsWith("GIF "+gif.cuadros+" fotograma(s) · CarlosGdG: RPC 11303 ·");
}

export function estadoTaza(d,registro,ahora=Date.now()) {
  // El GIF del gemelo y el acuse físico son cosas distintas. El Worker no certifica el panel.
  if (!d?.ok || !Number.isSafeInteger(d.gif_at) || d.gif_at < 1) return sin(null,"Sin GIF confirmado");
  const gif=gifIoT(d,ahora);
  const fallo=gif && falloEnRegistro(registro,gif,d.gif_at,ahora);
  return {estado:"gemelo",pantalla:"playertaza",playlist:"GIF de la taza",total:1,
    ...(fallo?{falloTaza:11303}:{}),
    titulo:gif?gif.titulo+(fallo?" · Envío rechazado (11303)":" · Sin confirmar"):"Último GIF publicado · recepción física sin confirmar",
    pieza:{tipo:"taza",id:"taza-"+d.gif_at,revision:d.gif_at}};
}

async function leerTaza(f) {
  const d=await taza(f,"/api/mug-status");
  const registro=gifIoT(d,Date.now())?await leer(f,TAZA+"/api/log"):null;
  return estadoTaza(d,registro);
}

export function estadoTV(s, canal) {
  if (!s || s.screen!==canal || !Number.isFinite(s.age_s) || s.age_s<0) return sin(null);
  if (!s.online || s.age_s>170) return sin(s);
  const p=s.playing;
  const pieza = stock(p?.id) && ["video","image","audio"].includes(p.kind) ?
    {pieza:{id:p.id,tipo:p.kind==="audio"?"poster":p.kind,...(p.kind==="audio"?{audio:true}:{}),segundos:Number.isFinite(p.elapsed_s)?p.elapsed_s:null}} : {};
  return {estado:!pieza.pieza?"conectado":p.paused===true?"pausa":"emitiendo",pantalla:canal,titulo:nombre(p?.title),...pieza};
}

export function estadoConsola(d,id,ahora=Date.now()) {
  if (!d?.ok || !Object.hasOwn(CONSOLAS,id)) return sin(null);
  if (!d.enLinea || !vigente(d.visto,ahora,30000)) return sin(d);
  const deck=id==="stream-deck";
  const caras=deck ? [0] : [...new Set((Array.isArray(d.miniaturas)?d.miniaturas:[]).map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=7))];
  const revision=deck && /^[a-z0-9_-]{1,128}$/i.test(d.hash||"") ? d.hash : Math.floor(d.visto/12000);
  return {estado:caras.length?"emitiendo":"conectado",pantalla:id,visto:d.visto,titulo:deck?"Teclas del Stream Deck":caras.length+" LCD",
    ...(caras.length?{pieza:{id:id+"-"+revision,tipo:id,revision,caras}}:{})};
}

async function leer(f,url,imagen=false,reintentar=false,extra={}) {
  try {
    const r=await f(url,{redirect:"manual",credentials:"omit",headers:{accept:imagen?"image/*":"application/json",...extra},signal:AbortSignal.timeout(3400)});
    if (!r.ok) return reintentar && r.status>=500 ? leer(f,url,imagen,false,extra) : null;
    if (!imagen) return await r.json();
    const mime=r.headers.get("content-type")?.split(";")[0];
    const max=mime==="image/gif"?40960:2000000;
    if (!/^image\/(gif|png|jpeg)$/i.test(mime)||Number(r.headers.get("content-length"))>max) return null;
    const b=await r.arrayBuffer();
    if (!b.byteLength||b.byteLength>max) return null;
    return new Response(b,{headers:{...hdr,"Content-Type":mime,"Cross-Origin-Resource-Policy":"same-origin"}});
  } catch { return reintentar ? leer(f,url,imagen,false,extra) : null; }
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
  // #8378: el Stream Deck XL ya no se lee sin identidad; el servidor del Win95 (que ya exige sesión) firma con su clave.
  const lecturaSD=env?.STREAMDECK_LECTURA_KEY?{"X-Streamdeck-Lectura":env.STREAMDECK_LECTURA_KEY}:{};
  if (q.has("imagen")) {
    const id=q.get("imagen"), n=q.get("lcd");
    let r;
    if (id==="taza") r=await taza(fetchImpl,"/gif.gif",true);
    else if (id==="stream-deck") r=await leer(fetchImpl,CONSOLAS[id]+"/face.png",true,false,lecturaSD);
    else if (Object.hasOwn(CONSOLAS,id) && /^[1-7]$/.test(n)) r=await leer(fetchImpl,CONSOLAS[id]+"/miniatura/"+n+".jpg",true);
    return r || json({ok:false},404);
  }
  const monitores={};
  if(q.get("grupo")==="reloj") return json({ahora:Date.now()});
  if(q.get("grupo")==="listas") {
    const canales={"iphone-duo-fisico":"iphone-duo","samsung-fold":pantalla("samsung-fold"),"galaxy-z-fold5":pantalla("galaxy-z-fold5"),...TV};
    await Promise.all(Object.entries(canales).map(async ([id,canal])=>{
      const [d,cache]=await Promise.all([
        leer(fetchImpl,"https://admira.tv/api/playlist?screen="+canal+"&player=1&lang=es"),
        leer(fetchImpl,"https://api.admira.store/screen/cache?screen="+canal),
      ]);
      const lista=configurada(d,canal,cache);
      if(lista) monitores[id]=lista;
    }));
  } else if (q.get("grupo")==="paneles") {
    await Promise.all(Object.entries(CONSOLAS).map(async ([id,url])=>{
      monitores[id]=estadoConsola(await leer(fetchImpl,url+"/estado",false,false,id==="stream-deck"?lecturaSD:{}),id);
    }));
  } else {
    let registro;
    const censo=()=>registro??=leer(fetchImpl,"https://api.admira.store/signage/screens");
    const [e,t,tv]=await Promise.all([
      leerTinta(fetchImpl,censo),
      leerTaza(fetchImpl),
      Promise.all(Object.values(TV).map(canal=>leerTV(fetchImpl,canal,censo))),
    ]);
    monitores[tinta]=e;
    monitores.taza=t;
    Object.keys(TV).forEach((id,i)=>{monitores[id]=tv[i];});
  }
  return json({ok:true,monitores,ahora:Date.now()});
}
