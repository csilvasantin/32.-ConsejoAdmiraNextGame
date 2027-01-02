import { fetchMix } from "./win95-xpaceos-mix.mjs";
/** Admira Media Player → pantallas reales de XpaceOS Planeta (Carlos, 30-dic-2026, 11:28 CET). */
import { canalPlayer, CANALES_PLANETA, nombreCorto } from "./win95-xpaceos-emision-lib.mjs?v=20261230-pl1";
import { vistaPrevia, grupoPrevios, duracionPrevio, cargarPrevio, tiempoPrevio, CSS_PREVIO, montarSegmentos, segmentosArrastrados, limpiarSeleccionSegmentos } from "./win95-xpaceos-previo.mjs?v=20270101-bilingue";
import { pintarEnvios, destellar, CSS_ENVIO } from "./win95-xpaceos-envio-ui.mjs?v=20270101-amp-en";

const API = "/api/win95/xpaceos-emision";
let raiz = null, contexto = null;
let arrastre = null, grupo = null, instalado = false, observador = null, programado = false;
let timer = null, leyendo = false, ultimaLectura = 0, sinPermiso = false;
let generales = {};
const ordenes = new Map(); // pantalla → última orden de esa pantalla
const pendientes = s => s === "enviado" || s === "descargando";

export function idPiezaArrastre(p) {
  if (!p || typeof p !== "object") return "";
  const u = String(p.url || "");
  const m = /^https:\/\/(?:stock\.admira\.store\/stock\/|api\.admira\.store\/stock\/(?:asset\/)?)([A-Za-z0-9][A-Za-z0-9_-]{2,79})(?:[/?#]|$)/i.exec(u);
  if (m) return m[1];
  if (/^(?:blob:|file:|data:)/i.test(u)) return "";
  if (u && !/^https:\/\/(?:stock|api)\.admira\.store\//i.test(u)) return "";
  const id = String(p.stockId || p.id || "").replace(/^(?:stock-|default:)/, "");
  return /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/.test(id) ? id : "";
}

function seleccionActual(){
  const l=contexto?.seleccionadas?.();
  return Array.isArray(l)?l.filter(canalPlayer):[];
}
export function destinosArrastre(id, g = grupo, seleccion = seleccionActual()) {
  if (!canalPlayer(id)) return [];
  const grupos=g&&Array.isArray(g.pantallas)?g.pantallas:[];
  const base=Array.isArray(seleccion)&&seleccion.includes(id)?seleccion:[id];
  const out=[];
  for(const k of base)for(const x of grupos.includes(k)?grupos:[k])if(canalPlayer(x)&&!out.includes(x))out.push(x);
  return out;
}

function nodo(tag, texto, clase) {
  const n = document.createElement(tag);
  if (texto != null) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}
function estilos() {
  if (document.getElementById("xo-arrastre-css")) return;
  const s = document.createElement("style");
  s.id = "xo-arrastre-css";
  s.textContent = [
".xo-arrastre-fantasma{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;max-width:min(360px,calc(100vw - 4px));padding:5px 8px 5px 5px;display:flex;align-items:center;gap:6px;background:#c0c0c0;color:#000;border:2px outset #fff;box-shadow:2px 2px 0 #0008;font:12px 'MS Sans Serif',Tahoma,Arial,sans-serif;white-space:nowrap}",
".xo-arrastre-fantasma .ico{flex:none;display:grid;place-items:center;width:20px;height:18px;background:#000080;color:#fff;font-size:11px}",
".xo-arrastre-fantasma .txt{min-width:0;width:210px}.xo-arrastre-fantasma .dest{overflow:hidden;text-overflow:ellipsis}",
".xo-arrastre-fantasma .tit{font-weight:bold;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;line-height:15px;overflow-wrap:anywhere;margin-bottom:3px}",
".xo-arrastre-fantasma .dur{font-size:11px;margin-bottom:3px;color:#202020;white-space:normal}",
"body.xo-arrastrando .xo-envio-capa{visibility:hidden}",
CSS_PREVIO,CSS_ENVIO,
".xo-arrastre-fantasma .dest{font-size:11px;color:#000080}",
"#xpw .xo-drop-posible{outline:2px dashed #ffff00!important;outline-offset:-2px}",
"#xpw .xo-drop-activo{outline:3px solid #00ff00!important;outline-offset:-3px;background-color:#000080!important;box-shadow:inset 0 0 0 1000px rgba(0,128,0,.22)}",
"#xpw tr.xo-drop-activo>td{background:#000080!important;color:#fff!important}",
"body.xo-arrastrando iframe{pointer-events:none!important}",
"body.xo-arrastrando{user-select:none}",
"#mpList .it[data-mp-id],#mpListAll{cursor:grab}",
".xo-drop-etiqueta{position:fixed;z-index:2147482999;pointer-events:none;padding:2px 6px;background:#008000;color:#fff;border:1px solid #fff;box-shadow:1px 1px 0 #000;font:bold 12px Tahoma,Arial,sans-serif;white-space:nowrap}",
"#mpSt[data-mp-arrastrable]{cursor:grab}",
".xo-descarga{position:absolute;right:3px;bottom:3px;width:5px;height:5px;border-radius:3px;background:#39d353;box-shadow:0 0 2px #000;pointer-events:none;z-index:20;transition:width .2s linear}",
".xo-descarga.lineal{height:3px}",
".xo-arrastre-aviso{position:fixed;right:12px;bottom:36px;z-index:2147482000;width:340px;max-width:calc(100vw - 24px);padding:3px;background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Tahoma,Arial,sans-serif;box-shadow:2px 2px 0 #0006}",
".xo-arrastre-aviso header{display:flex;align-items:center;justify-content:space-between;background:#000080;color:#fff;padding:2px 4px;font-weight:bold}",
".xo-arrastre-aviso header button{min-width:19px;height:19px;padding:0 3px;line-height:15px}",
".xo-arrastre-aviso .cont{padding:7px;max-height:45vh;overflow:auto}",
".xo-arrastre-aviso .fila{padding:3px 0;border-top:1px solid #a0a0a0;margin-top:3px}"
  ].join("\n");
  document.head.appendChild(s);
}

let alcance = "planeta", generacion = 0;
const esMix = (id) => typeof id === "string" && id.startsWith("mix-");
async function pedir(body, query = "", f = contexto?.fetch || fetch) {
  try {
    const r = await f(API + query, body
      ? { method:"POST", credentials:"same-origin", cache:"no-store", headers:{"Content-Type":"application/json",accept:"application/json"}, body:JSON.stringify(body) }
      : { credentials:"same-origin", cache:"no-store", headers:{accept:"application/json"} });
    const d = await r.json().catch(() => ({}));
    return { ok: !!(r.ok && d?.ok), status:r.status, d:d || {} };
  } catch { return { ok:false, status:0, d:{motivo:"Sin conexión con admira.live."} }; }
}

let avisoEl = null, avisoTimer = null;
function aviso(titulo, lineas = [], cerrarMs = 0) {
  if (!avisoEl || !avisoEl.isConnected) {
    avisoEl = nodo("div", null, "win xo-arrastre-aviso");
    avisoEl.setAttribute("data-no-traducir","");
    avisoEl.setAttribute("role","status"); avisoEl.setAttribute("aria-live","polite");
    document.body.appendChild(avisoEl);
  }
  clearTimeout(avisoTimer);
  avisoEl.replaceChildren();
  const h = nodo("header", "Admira Media Player → XpaceOS");
  const c = nodo("button", "×"); c.type="button"; c.setAttribute("aria-label","Cerrar");
  c.onclick=()=>{avisoEl?.remove();avisoEl=null;};
  h.append(c);
  const b=nodo("div",null,"cont"), encabezado=nodo("div",titulo);
  b.append(encabezado);
  for(const l of lineas){const x=nodo("div",l.texto,"fila");x.dataset.estado=l.estado;b.append(x);}
  avisoEl.append(h,b);
  if(cerrarMs)avisoTimer=setTimeout(()=>{avisoEl?.remove();avisoEl=null;},cerrarMs);
}

export function progresoVisible(id, ahora = Date.now()) {
  const o=ordenes.get(id);
  if(o){
    const a=o.acuses[id];
    if(a?.estado==="descargando" && a.descarga && ahora-o.inicio<245000)return a.descarga.pct;
    const g=generales[id];
    if(g && g.token===o.token && a && !pendientes(a.estado))return null;
  }
  const g=generales[id];
  return g && g.estado==="d" && ahora-g.at<240000 ? g.pct : null;
}

export function pintarDescargas(cuerpo=raiz) {
  if(!cuerpo || typeof document==="undefined")return;
  const hosts=[];
  for(const el of cuerpo.querySelectorAll(".xo-area > .xo-el[data-el]"))hosts.push([el.dataset.el,el]);
  for(const el of cuerpo.querySelectorAll(".xo-grande[data-el]"))hosts.push([el.dataset.el.slice(5),el]);
  for(const el of cuerpo.querySelectorAll(".xo-fila[data-el]")){
    const host=el.querySelector(".xo-miniatura");
    if(host)hosts.push([el.dataset.el,host]);
  }
  for(const [id,host] of hosts){
    const p=canalPlayer(id)?progresoVisible(id):null;
    let n=host.querySelector(":scope > .xo-descarga");
    if(p==null){n?.remove();continue;}
    if(!n){
      n=nodo("span",null,"xo-descarga");n.setAttribute("role","progressbar");
      n.setAttribute("aria-label","Descarga del contenido");n.setAttribute("aria-valuemin","0");n.setAttribute("aria-valuemax","100");
      host.appendChild(n);
    }
    const pct=Math.max(0,Math.min(100,Number(p)||0));
    const max=Math.max(5,Math.min(120,(host.clientWidth||40)*.55));
    n.classList.toggle("lineal",pct>0);
    n.style.width=(5+(max-5)*pct/100).toFixed(1)+"px";
    n.setAttribute("aria-valuenow",String(pct));
    n.title="Descargando: "+pct+" %";
  }
  pintarEnvios(cuerpo,ordenes,reintentar,id=>{ordenes.delete(id);pintarDescargas();});
}
function reintentar(id){
  const o=ordenes.get(id);
  if(!o||!o.pieza)return;
  if(esMix(id)!==(alcance==="mix"))return;
  enviarArrastre(id,o.pieza,{reintento:true});
}
let timerEnvios=null;
function seguirEnvios(){
  if(timerEnvios||typeof setInterval==="undefined")return;
  timerEnvios=setInterval(()=>{
    if(!ordenes.size){clearInterval(timerEnvios);timerEnvios=null;return;}
    if(!raiz?.isConnected){pintarEnvios(null,new Map(),reintentar,()=>{});return;}
    pintarEnvios(raiz,contexto?.activoPlaneta?.()===false?new Map():ordenes,reintentar,id=>{ordenes.delete(id);pintarDescargas();});
    const ahora=Date.now();
    for(const [id,o] of ordenes)if(o.fines?.[id]&&ahora-o.fines[id]>6000)ordenes.delete(id);
  },500);
  timerEnvios?.unref?.();
}

async function leerGeneral(forzar=false) {
  if(leyendo || (sinPermiso&&!forzar))return;
  if(!forzar && Date.now()-ultimaLectura<10000)return;
  leyendo=true;ultimaLectura=Date.now();
  const gen=generacion;
  try{
    const r=await pedir(null,"?arrastrar=1");
    if(gen!==generacion)return;
    if(r.ok){grupo=r.d.grupo||null;generales=r.d.descargas||{};sinPermiso=false;}
    else if(r.status===401||r.status===403){sinPermiso=true;grupo=null;generales={};}
    pintarDescargas();
    if(arrastre?.activo)actualizarArrastre(arrastre.x,arrastre.y);
  }finally{if(gen===generacion)leyendo=false;}
}

function pintarOrden(o) {
  o.fines=o.fines||{};
  for(const [k,a] of Object.entries(o.acuses)){
    if(a.estado==="ok"&&!o.fines[k]){
      o.fines[k]=Date.now();
      if(typeof document!=="undefined"){
        setTimeout(()=>{if(ordenes.get(k)===o){ordenes.delete(k);pintarDescargas();}},6100);
        if(a.entregado&&raiz)destellar(raiz,[k]);
      }
    }
  }
  const lineas=Object.entries(o.acuses).map(([,a])=>({
    estado:a.estado,
    texto:(a.estado==="ok"?"✓ ":a.estado==="fallo"?"✗ ":a.estado==="descargando"?"↓ ":"… ")+a.nombre+": "+a.motivo
  }));
  const sigue=Object.values(o.acuses).some(a=>pendientes(a.estado));
  aviso(o.texto+(o.grupo?" · "+(o.grupo==="extendido"?"Extendido":"Clonado"):""),lineas,sigue?0:15000);
  const cab=avisoEl?.querySelector(".cont > div");
  if(cab){
    cab.setAttribute("data-mp-titulo",String(o.texto??""));
    const pz=o.pieza;
    if(pz&&(pz.toda||pz.lista||(pz.segmentos&&pz.segmentos.length>1)))cab.setAttribute("data-mp-generado","");
  }
  pintarDescargas();
}

export async function enviarArrastre(id, pieza, opciones={}) {
  if(!canalPlayer(id)){aviso("Esta pantalla no tiene un player de admira.tv en Planeta.",[],7000);return;}
  if(pieza?.error){aviso(pieza.error,[],8000);return;}
  if(!pieza?.id){aviso("Solo se pueden enviar contenidos del Stock de admira.tv. Los archivos locales no están en el Stock.",[],8000);return;}
  const retry=!!opciones?.reintento;
  const dest=retry?destinosArrastre(id,grupo,[]):destinosArrastre(id);
  const previoInicial={token:"inicial-"+Date.now()+"-"+Math.random(),inicio:Date.now(),pieza,fines:{},
    acuses:Object.fromEntries(dest.map(k=>[k,{nombre:nombreCorto(k),estado:"enviado",motivo:"Enviando"}]))};
  if(typeof document!=="undefined"){
    estilos();
    for(const k of dest)ordenes.set(k,previoInicial);
    destellar(raiz,dest);
    pintarDescargas();seguirEnvios();
  }
  const enviado=(pieza.titulo||"contenido");
  aviso("Enviando «"+enviado+"» a "+dest.map(nombreCorto).join(", ")+"…");
  const cab=avisoEl?.querySelector(".cont > div");
  if(cab&&(pieza.toda||pieza.lista||(pieza.segmentos&&pieza.segmentos.length>1)))cab.setAttribute("data-mp-generado","");
  const em=contexto?.emision || null;
  const seleccion=retry?[]:seleccionActual();
  const lista=Array.isArray(pieza.segmentos)&&pieza.segmentos.length?{segmentos:pieza.segmentos}:
    Array.isArray(pieza.lista)&&pieza.lista.length>1?{lista:pieza.lista,titulo:pieza.nombre||pieza.titulo,...(pieza.tag?{tag:pieza.tag}:{})}:{};
  let fEnvio=contexto?.fetch||fetch;
  if(esMix(id)&&!fEnvio.esMix)fEnvio=fetchMix(fEnvio);
  const r=await pedir({accion:"arrastrar",pantalla:id,pieza:pieza.id,...lista,...(seleccion.length>1&&seleccion.includes(id)?{seleccion}:{}),...(em?.copia?{copia:em.copia}:{})},"",fEnvio);
  if(!r.ok){
    const motivo=r.d.motivo || (r.status===401||r.status===403?"Necesitas una sesión con permiso para mandar a los players.":"No se pudo enviar el contenido.");
    for(const [k,x] of Object.entries(previoInicial.acuses))previoInicial.acuses[k]={...x,estado:"fallo",motivo};
    aviso(motivo,[],10000);pintarDescargas();
    return;
  }
  contexto?.alCambiar?.(r.d);
  const a=r.d.arrastre;
  const o={...a,pieza,fines:{},inicio:previoInicial.inicio,acuses:{...a.acuses}};
  for(const k of dest)if(ordenes.get(k)===previoInicial&&!o.acuses[k])ordenes.delete(k);
  for(const k of Object.keys(o.acuses)){
    const cur=ordenes.get(k);
    if(cur&&cur!==previoInicial&&cur.inicio>o.inicio)continue;
    ordenes.set(k,o);if(generales[k]?.token!==o.token)delete generales[k];
  }
  pintarOrden(o);
  if(!o.recibo){
    for(const [k,x] of Object.entries(o.acuses))if(x.estado==="enviado")o.acuses[k]={...x,motivo:"Enviado; no se pudo guardar el seguimiento del acuse",estado:"fallo"};
    pintarOrden(o);return;
  }
  while(Date.now()-o.inicio<245000 && Object.values(o.acuses).some(x=>pendientes(x.estado))){
    await new Promise(resolve=>setTimeout(resolve,1000));
    const q=await pedir({accion:"arrastrar-acuses",recibo:o.recibo},"",fEnvio);
    if(q.status===401||q.status===403){
      for(const [k,x] of Object.entries(o.acuses))if(pendientes(x.estado))o.acuses[k]={...x,estado:"fallo",motivo:"La sesión ya no tiene permiso",descarga:null};
      break;
    }
    if(q.ok)for(const [k,x] of Object.entries(q.d.acuses||{})){
      const antes=o.acuses[k];
      // Una confirmación ya recibida no desaparece por una lectura atrasada.
      if(antes&&!pendientes(antes.estado)&&pendientes(x.estado))continue;
      o.acuses[k]={...x,...(antes?.entregado?{entregado:true}:{})};
    }
    const visible=Object.keys(o.acuses).some(k=>ordenes.get(k)===o);
    pintarDescargas();
    if(visible)pintarOrden(o);
  }
  for(const [k,x] of Object.entries(o.acuses))if(pendientes(x.estado))o.acuses[k]={...x,estado:"fallo",motivo:"No se recibió confirmación final del player",descarga:null};
  if(Object.keys(o.acuses).some(k=>ordenes.get(k)===o))pintarOrden(o);
  pintarDescargas();
}

function piezaDeEvento(e) {
  const t=e.target?.closest?e.target:null;
  if(!t)return null;
  if(t.closest("#mpList .mp-seg-toggle"))return null;
  const sub=t.closest("#mpList .mp-seg");
  if(sub){const pieza=segmentosArrastrados(sub);return pieza?{zona:sub,pieza}:null;}
  const toda=t.closest("#mpListAll");
  const fila=t.closest("#mpList .it");
  const zona=toda||fila||t.closest("#mpStage,#mpSt");
  if(!zona)return null;
  const det={fila:fila?(fila.hasAttribute("data-local")?"local":Number(fila.getAttribute("data-i"))):null,pieza:null,...(toda?{toda:true}:{})};
  document.dispatchEvent(new CustomEvent("admira-mp-pieza",{detail:det}));
  if(Array.isArray(det.lista)){
    const lista=det.lista;
    if(!lista.length)return null;
    if(toda||lista.length>1){
      const ids=lista.map(idPiezaArrastre);
      const nombre=String(det.titulo||"Playlist");
      let error="";
      if(ids.some(x=>!x))error="La lista contiene archivos locales o contenidos que no están en el Stock de admira.tv. No se ha enviado.";
      else if(ids.length>100)error="Se pueden enviar como máximo 100 contenidos en una playlist.";
      const previos=(Array.isArray(det.previos)?det.previos:lista).map((x,i)=>{const v=vistaPrevia(x);v.id=ids[i]||v.id;return v;});
      return {zona,pieza:{id:ids[0],titulo:lista.length>1?nombre+" · "+lista.length+" piezas":String(lista[0]?.titulo||lista[0]?.title||"Contenido"),nombre,previos,toda:!!toda,lista:ids,...(toda?{tag:det.tag}:{}),...(error?{error}:{})}};
    }
  }
  if(!det.pieza)return null;
  const p=det.pieza;
  const id=idPiezaArrastre(p),v=vistaPrevia(det.previo||p);v.id=id;
  return {zona,pieza:{id,titulo:String(p.titulo||p.title||"Contenido"),previos:[v]}};
}

function destinoEn(x,y) {
  if(!raiz?.isConnected)return null;
  const el=document.elementFromPoint(x,y);
  const d=el?.closest?.(".xo-area > .xo-el[data-el], .xo-fila[data-el], .xo-grande[data-el]");
  if(!d||!raiz.contains(d))return null;
  const id=d.classList.contains("xo-grande")?d.dataset.el.slice(5):d.dataset.el;
  return canalPlayer(id)?{id,el:d}:null;
}
let etiquetaDestino=null;
function limpiarDestinos(){
  etiquetaDestino?.remove();etiquetaDestino=null;
  document.querySelectorAll(".xo-drop-activo,.xo-drop-posible").forEach(el=>el.classList.remove("xo-drop-activo","xo-drop-posible"));
}
function actualizarArrastre(x,y){
  if(!arrastre?.activo)return;
  arrastre.x=x;arrastre.y=y;
  limpiarDestinos();
  for(const el of raiz?.querySelectorAll(".xo-area > .xo-el[data-el],.xo-fila[data-el],.xo-grande[data-el]")||[]){
    const id=el.classList.contains("xo-grande")?el.dataset.el.slice(5):el.dataset.el;
    if(canalPlayer(id))el.classList.add("xo-drop-posible");
  }
  const d=destinoEn(x,y);
  arrastre.destino=d?.id||null;
  if(d){
    const ids=destinosArrastre(d.id);
    for(const el of raiz.querySelectorAll(".xo-area > .xo-el[data-el],.xo-fila[data-el],.xo-grande[data-el]")){
      const id=el.classList.contains("xo-grande")?el.dataset.el.slice(5):el.dataset.el;
      if(ids.includes(id))el.classList.add("xo-drop-activo");
    }
    let modo="";
    const gs=grupo&&Array.isArray(grupo.pantallas)?grupo.pantallas:[];
    if(gs.length&&ids.length===gs.length&&ids.every(x=>gs.includes(x)))modo=grupo.modo==="extendido"?"Extendido":"Clonado";
    const texto=ids.length>1?"Soltar en "+ids.length+" pantallas":"Soltar en "+nombreCorto(d.id);
    arrastre.dest.textContent="→ "+texto+(ids.length>1&&modo?" · "+modo:"");
    etiquetaDestino=nodo("div",texto,"xo-drop-etiqueta");
    etiquetaDestino.setAttribute("data-no-traducir","");
    document.body.appendChild(etiquetaDestino);
    const r=d.el.getBoundingClientRect();
    etiquetaDestino.style.left=Math.max(0,Math.min(innerWidth-(etiquetaDestino.offsetWidth||120),r.left+3))+"px";
    etiquetaDestino.style.top=Math.max(r.top+(etiquetaDestino.offsetHeight||20)>innerHeight?innerHeight-24:0,Math.min(innerHeight-24,r.top+3))+"px";
  }else arrastre.dest.textContent="Suelta sobre una pantalla de XpaceOS";
  const f=arrastre.fantasma;
  let left=x+14,top=y+14;
  const w=f.offsetWidth||200,h=f.offsetHeight||80;
  // Sobre un destino, el previo no tapa su nombre ni la zona donde se suelta.
  if(d){
    const r=d.el.getBoundingClientRect();
    if(r.top-h-8>=0)top=r.top-h-8;
    else if(r.bottom+h+8<=innerHeight)top=r.bottom+8;
    else {top=y+14;}
  }
  f.style.left=Math.max(0,Math.min(innerWidth-w,left))+"px";
  f.style.top=Math.max(0,Math.min(innerHeight-h,top))+"px";
}
function terminar(){
  if(arrastre?.activo){
    arrastre.fantasma.remove();
    document.body.classList.remove("xo-arrastrando");
    try{arrastre.zona.releasePointerCapture?.(arrastre.pointerId);}catch{}
  }
  limpiarDestinos();arrastre=null;
}
function suprimirClick(e){
  e.preventDefault();e.stopImmediatePropagation();
}

function instalar(){
  if(instalado)return;instalado=true;
  estilos();
  document.addEventListener("pointerdown",e=>{
    if(e.button!==0||e.isPrimary===false||!raiz?.isConnected||!contexto?.activoPlaneta?.())return;
    if(!e.target?.closest?.("#mpList .mp-seg"))limpiarSeleccionSegmentos();
    const p=piezaDeEvento(e);if(!p)return;
    arrastre={...p,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,pointerId:e.pointerId,activo:false};
  },true);
  document.addEventListener("pointermove",e=>{
    if(!arrastre||e.pointerId!==arrastre.pointerId)return;
    if(!arrastre.activo){
      if(Math.hypot(e.clientX-arrastre.x0,e.clientY-arrastre.y0)<7)return;
      arrastre.activo=true;
      document.body.classList.add("xo-arrastrando");
      const f=nodo("div",null,"xo-arrastre-fantasma"),txt=nodo("span",null,"txt");
      f.setAttribute("data-no-traducir","");
      arrastre.dest=nodo("div","Suelta sobre una pantalla de XpaceOS","dest");
      const pz=arrastre.pieza;
      const vs=Array.isArray(pz.previos)?pz.previos:[];
      const dur=nodo("div",null,"dur");
      const pintarDur=()=>{
        let ds=vs.map(duracionPrevio);
        const conocida=ds.length>0&&ds.every(v=>v>0);
        const total=ds.reduce((a,b)=>a+b,0);
        const partes=[];
        if(pz.segmentos){
          if(vs.length===1){
            const v=vs[0];
            partes.push("Segmento "+tiempoPrevio(v.inicio)+"–"+(v.fin!=null?tiempoPrevio(v.fin):"fin"));
          }else partes.push(vs.length+" segmentos");
        }else if(pz.toda||vs.length>1)partes.push(vs.length+" piezas");
        if(conocida)partes.push("Duración "+tiempoPrevio(total));
        else if(vs.length===1&&/image|imagen/i.test(vs[0].tipo))partes.push("Imagen");
        else partes.push("Duración no disponible");
        if(pz.segmentos)partes.push("Se transfiere el archivo completo");
        dur.textContent=partes.join(" · ");
      };
      pintarDur();
      vs.slice(0,100).forEach(v=>{if(!duracionPrevio(v)&&!v.segmento)cargarPrevio(v,()=>{if(f.isConnected)pintarDur();});});
      const titulo=pz.toda?String(pz.nombre||"Playlist"):pz.titulo;
      const tit=nodo("div",titulo,"tit");
      if(!pz.toda&&(pz.lista||(pz.segmentos&&pz.segmentos.length>1)))tit.setAttribute("data-mp-generado","");
      if(pz.toda&&/^Selección/.test(titulo)&&pz.nombre==="Selección")tit.setAttribute("data-mp-generado","");
      txt.append(tit,dur,arrastre.dest);
      f.append(vs.length?grupoPrevios(pz):nodo("span","▶","ico"),txt);document.body.append(f);arrastre.fantasma=f;
      try{arrastre.zona.setPointerCapture?.(e.pointerId);}catch{}
      try{window.getSelection()?.removeAllRanges();}catch{}
      leerGeneral(true);
    }
    e.preventDefault();e.stopPropagation();
    actualizarArrastre(e.clientX,e.clientY);
    const lista=document.elementFromPoint(e.clientX,e.clientY)?.closest?.("#xpw .xo-lista");
    if(lista){
      const r=lista.getBoundingClientRect();
      if(e.clientY>r.bottom-22)lista.scrollTop+=12;
      else if(e.clientY<r.top+22)lista.scrollTop-=12;
    }
  },true);
  document.addEventListener("pointerup",e=>{
    if(!arrastre||e.pointerId!==arrastre.pointerId)return;
    if(!arrastre.activo){arrastre=null;return;}
    const d=destinoEn(e.clientX,e.clientY),pieza=arrastre.pieza;
    e.preventDefault();e.stopPropagation();
    terminar();
    window.addEventListener("click",suprimirClick,{capture:true,once:true});
    setTimeout(()=>window.removeEventListener("click",suprimirClick,true),400);
    if(d)enviarArrastre(d.id,pieza);
  },true);
  document.addEventListener("pointercancel",e=>{if(arrastre&&e.pointerId===arrastre.pointerId)terminar();},true);
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&arrastre){if(arrastre.activo){e.preventDefault();e.stopPropagation();}terminar();}},true);
  window.addEventListener("blur",()=>{if(arrastre)terminar();});
  document.addEventListener("dragstart",e=>{
    if(raiz?.isConnected&&contexto?.activoPlaneta?.()&&(arrastre||e.target?.closest?.("#mpList .it,#mpListAll,#mpStage")))e.preventDefault();
  },true);
}
export function desactivarArrastre(cuerpo){
  if(raiz===cuerpo&&contexto)contexto={...contexto,activoPlaneta:()=>false};
}
export function montarArrastre(cuerpo,ctx){
  if(typeof document==="undefined")return;
  const nuevo=ctx?.xpace==="mix"?"mix":"planeta";
  if(nuevo!==alcance){
    alcance=nuevo;generacion++;
    grupo=null;generales={};leyendo=false;ultimaLectura=0;sinPermiso=false;
  }
  raiz=cuerpo;contexto=ctx||{};
  instalar();
  montarSegmentos(contexto);
  const st=document.getElementById("mpSt");
  if(st&&!st.hasAttribute("data-mp-arrastrable")){st.setAttribute("data-mp-arrastrable","");st.title="Arrastra para enviar la pieza actual a una pantalla de XpaceOS";}
  pintarDescargas(cuerpo);
  if(typeof MutationObserver!=="undefined"){
    observador?.disconnect();
    observador=new MutationObserver(cambios=>{
      if(programado)return;
      const propio=n=>n.nodeType===1&&((n.classList.contains("xo-descarga")||n.classList.contains("xo-envio-fila")));
      const relevante=cambios.some(c=>[...c.addedNodes,...c.removedNodes].some(n=>!propio(n)));
      if(!relevante)return;
      programado=true;
      requestAnimationFrame(()=>{programado=false;pintarDescargas();});
    });
    observador.observe(cuerpo,{childList:true,subtree:true});
  }
  leerGeneral();
  if(!timer){
    timer=setInterval(()=>{
      if(!raiz?.isConnected){clearInterval(timer);timer=null;observador?.disconnect();observador=null;return;}
      if(document.hidden||!contexto?.activoPlaneta?.())return;
      pintarDescargas();
      const hay=Object.keys(generales).length>0;
      if(Date.now()-ultimaLectura >= (hay?1500:15000))leerGeneral(true);
    },1500);
    timer?.unref?.();
  }
}
export const PANTALLAS_ARRASTRE=Object.freeze(Object.keys(CANALES_PLANETA));
