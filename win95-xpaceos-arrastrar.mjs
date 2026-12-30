/** Admira Media Player → pantallas reales de XpaceOS Planeta (Carlos, 30-dic-2026, 11:28 CET). */
import { canalPlayer, CANALES_PLANETA, nombreCorto } from "./win95-xpaceos-emision-lib.mjs?v=20261230-pl1";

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
".xo-arrastre-fantasma{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;max-width:250px;padding:3px 7px 3px 4px;display:flex;align-items:center;gap:6px;background:#c0c0c0;color:#000;border:2px outset #fff;box-shadow:2px 2px 0 #0008;font:12px 'MS Sans Serif',Tahoma,Arial,sans-serif;white-space:nowrap}",
".xo-arrastre-fantasma .ico{flex:none;display:grid;place-items:center;width:20px;height:18px;background:#000080;color:#fff;font-size:11px}",
".xo-arrastre-fantasma .txt{min-width:0}.xo-arrastre-fantasma .tit,.xo-arrastre-fantasma .dest{overflow:hidden;text-overflow:ellipsis}",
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

async function pedir(body, query = "") {
  const f = contexto?.fetch || fetch;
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
    avisoEl.setAttribute("role","status"); avisoEl.setAttribute("aria-live","polite");
    document.body.appendChild(avisoEl);
  }
  clearTimeout(avisoTimer);
  avisoEl.replaceChildren();
  const h = nodo("header", "Admira Media Player → XpaceOS");
  const c = nodo("button", "×"); c.type="button"; c.setAttribute("aria-label","Cerrar");
  c.onclick=()=>{avisoEl?.remove();avisoEl=null;};
  h.append(c);
  const b=nodo("div",null,"cont"); b.append(nodo("div",titulo));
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
}

async function leerGeneral(forzar=false) {
  if(leyendo || (sinPermiso&&!forzar))return;
  if(!forzar && Date.now()-ultimaLectura<10000)return;
  leyendo=true;ultimaLectura=Date.now();
  try{
    const r=await pedir(null,"?arrastrar=1");
    if(r.ok){grupo=r.d.grupo||null;generales=r.d.descargas||{};sinPermiso=false;}
    else if(r.status===401||r.status===403){sinPermiso=true;grupo=null;generales={};}
    pintarDescargas();
    if(arrastre?.activo)actualizarArrastre(arrastre.x,arrastre.y);
  }finally{leyendo=false;}
}

function pintarOrden(o) {
  const lineas=Object.entries(o.acuses).map(([,a])=>({
    estado:a.estado,
    texto:(a.estado==="ok"?"✓ ":a.estado==="fallo"?"✗ ":a.estado==="descargando"?"↓ ":"… ")+a.nombre+": "+a.motivo
  }));
  const sigue=Object.values(o.acuses).some(a=>pendientes(a.estado));
  aviso(o.texto+(o.grupo?" · "+(o.grupo==="extendido"?"Extendido":"Clonado"):""),lineas,sigue?0:15000);
  pintarDescargas();
}

export async function enviarArrastre(id, pieza) {
  if(!canalPlayer(id)){aviso("Esta pantalla no tiene un player de admira.tv en Planeta.",[],7000);return;}
  if(pieza?.error){aviso(pieza.error,[],8000);return;}
  if(!pieza?.id){aviso("Solo se pueden enviar contenidos del Stock de admira.tv. Los archivos locales no están en el Stock.",[],8000);return;}
  const dest=destinosArrastre(id);
  aviso("Enviando «"+(pieza.titulo||"contenido")+"» a "+dest.map(nombreCorto).join(", ")+"…");
  const em=contexto?.emision || null;
  const seleccion=seleccionActual();
  const lista=Array.isArray(pieza.lista)&&pieza.lista.length>1?{lista:pieza.lista,titulo:pieza.nombre||pieza.titulo,...(pieza.tag?{tag:pieza.tag}:{})}:{};
  const r=await pedir({accion:"arrastrar",pantalla:id,pieza:pieza.id,...lista,...(seleccion.length>1&&seleccion.includes(id)?{seleccion}:{}),...(em?.copia?{copia:em.copia}:{})});
  if(!r.ok){
    aviso(r.d.motivo || (r.status===401||r.status===403?"Necesitas una sesión con permiso para mandar a los players.":"No se pudo enviar el contenido."),[],10000);
    return;
  }
  contexto?.alCambiar?.(r.d);
  const a=r.d.arrastre;
  const o={...a,inicio:Date.now(),acuses:{...a.acuses}};
  for(const k of Object.keys(o.acuses)){ordenes.set(k,o);if(generales[k]?.token!==o.token)delete generales[k];}
  pintarOrden(o);
  if(!o.recibo){
    for(const [k,x] of Object.entries(o.acuses))if(x.estado==="enviado")o.acuses[k]={...x,motivo:"Enviado; no se pudo guardar el seguimiento del acuse",estado:"fallo"};
    pintarOrden(o);return;
  }
  while(Date.now()-o.inicio<245000 && Object.values(o.acuses).some(x=>pendientes(x.estado))){
    await new Promise(resolve=>setTimeout(resolve,1000));
    const q=await pedir({accion:"arrastrar-acuses",recibo:o.recibo});
    if(q.status===401||q.status===403){
      for(const [k,x] of Object.entries(o.acuses))if(pendientes(x.estado))o.acuses[k]={...x,estado:"fallo",motivo:"La sesión ya no tiene permiso",descarga:null};
      break;
    }
    if(q.ok)for(const [k,x] of Object.entries(q.d.acuses||{}))o.acuses[k]=x;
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
      return {zona,pieza:{id:ids[0],titulo:lista.length>1?nombre+" · "+lista.length+" piezas":String(lista[0]?.titulo||lista[0]?.title||"Contenido"),nombre,lista:ids,...(toda?{tag:det.tag}:{}),...(error?{error}:{})}};
    }
  }
  if(!det.pieza)return null;
  const p=det.pieza;
  return {zona,pieza:{id:idPiezaArrastre(p),titulo:String(p.titulo||p.title||"Contenido")}};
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
    document.body.appendChild(etiquetaDestino);
    const r=d.el.getBoundingClientRect();
    etiquetaDestino.style.left=Math.max(0,Math.min(innerWidth-(etiquetaDestino.offsetWidth||120),r.left+3))+"px";
    etiquetaDestino.style.top=Math.max(r.top+(etiquetaDestino.offsetHeight||20)>innerHeight?innerHeight-24:0,Math.min(innerHeight-24,r.top+3))+"px";
  }else arrastre.dest.textContent="Suelta sobre una pantalla de XpaceOS";
  const f=arrastre.fantasma;
  f.style.left=Math.max(0,Math.min(innerWidth-(f.offsetWidth||200),x+12))+"px";
  f.style.top=Math.max(0,Math.min(innerHeight-40,y+12))+"px";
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
      arrastre.dest=nodo("div","Suelta sobre una pantalla de XpaceOS","dest");
      txt.append(nodo("div",arrastre.pieza.titulo,"tit"),arrastre.dest);
      f.append(nodo("span","▶","ico"),txt);document.body.append(f);arrastre.fantasma=f;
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
export function montarArrastre(cuerpo,ctx){
  if(typeof document==="undefined")return;
  raiz=cuerpo;contexto=ctx||{};
  instalar();
  const st=document.getElementById("mpSt");
  if(st&&!st.hasAttribute("data-mp-arrastrable")){st.setAttribute("data-mp-arrastrable","");st.title="Arrastra para enviar la pieza actual a una pantalla de XpaceOS";}
  pintarDescargas(cuerpo);
  if(typeof MutationObserver!=="undefined"){
    observador?.disconnect();
    observador=new MutationObserver(cambios=>{
      if(programado)return;
      const propio=n=>n.nodeType===1&&(n.classList.contains("xo-descarga"));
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
