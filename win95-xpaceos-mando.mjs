import {canal,EQUIPOS} from "./win95-xpaceos-lib.mjs?v=20261214-iot9";
import {pantalla,destino,externo,fijo} from "./win95-xpaceos-canales.mjs?v=20261215-iot12";
import {posicion} from "./win95-xpaceos-live.mjs?v=20261215-iot12";

const API="/api/win95/mando-iot";
const INK="eink-sy11-ab", DUO="iphone-duo-fisico";
const botones=[
  ["prev","|◀ Anterior","Contenido anterior en el equipo"],
  ["next","Siguiente ▶|","Contenido siguiente en el equipo"],
  ["mute","Silenciar","Silenciar el equipo"],
  ["unmute","Dar sonido","Activar el sonido en el equipo"],
  ["oir","Escuchar aquí","Oír solo este previo en el navegador"],
];
const controles=botones.map(([id,n,t])=>'<button type="button" class="btn" data-mando="'+id+'" title="'+t+'">'+n+'</button>').join("");
export const barraMando='<div class="xo-bar xo-mando" role="group" aria-label="Mando a distancia"><b>Mando</b>'+
  '<select aria-label="Pantalla del mando" data-xo="destino"><option value="">Elegir pantalla…</option></select>'+
  controles+'<button type="button" class="btn" data-mando="lista" aria-haspopup="dialog">Playlist…</button>'+
  '<button type="button" class="btn" data-xo="rotar" aria-pressed="false" disabled>Rotar</button>'+
  '<span role="status" class="xo-respuesta"></span></div>';

function actual(v) {
  const e=v.disp.elementos.find(x=>x.id===v.mando.sel);
  const id=canal(e?.gemelo),s=v.datos?.[id];
  return {e,s,k:destino(id,s),p:v.previos.get(v.modo?"fuente-"+v.fuente:v.lupa?"zoom-"+e?.id:e?.id)};
}
function permiteAudio(v,p) {
  return v.live&&p&&p.s?.estado==="emitiendo"&&(p.media?.tagName==="VIDEO"||
    (p.s.pieza?.audio&&/^\d{12,14}-[a-z0-9_-]{2,64}$/i.test(p.id)));
}
export function callar(v) {
  const a=v.escucha;
  v.escucha=null;
  if(!a)return;
  a.media.muted=true;
  if(a.propia){a.media.onloadedmetadata=a.media.onerror=null;a.media.pause();a.media.removeAttribute("src");a.media.load();}
}
// Una sola pista por ventana. Aprovecha el vídeo ya sincronizado. Solo se crea
// un elemento de audio si el propio player ha identificado la pieza como audio.
function escuchar(v,p) {
  callar(v);
  if(!permiteAudio(v,p))return;
  const propia=!!p.s.pieza.audio;
  const media=propia?document.createElement("audio"):p.media;
  const a=v.escucha={media,propia,id:p.id,sel:v.mando.sel};
  const fallo=()=>{
    if(v.escucha!==a)return;
    callar(v);
    v.mando.aviso="El navegador no pudo reproducir el audio. Vuelve a pulsar Escuchar aquí.";
    actualizarMando(v,v.mando.sel);
  };
  if(propia){
    media.src="https://api.admira.store/stock/asset/"+p.id;
    media.onloadedmetadata=()=>{if(v.escucha===a)ajustarAudio(p,media);};
    media.onerror=fallo;
  }
  media.muted=false;
  try { media.play()?.catch(fallo); } catch { fallo(); }
}
function ajustarAudio(p,m){
  const t=posicion(p.s,(performance.now()-p.muestra)/1000,m.duration);
  if(Number.isFinite(t)&&Math.abs(m.currentTime-t)>.8)try{m.currentTime=t;}catch{}
}
function refrescarAudio(v,p){
  const a=v.escucha;
  if(!a)return;
  if(a.sel!==v.mando.sel||!permiteAudio(v,p))return callar(v);
  if(a.id!==p.id||(!a.propia&&a.media!==p.media))escuchar(v,p);
  else if(a.propia)ajustarAudio(p,a.media);
}
function accesible(v,k,s){
  if(v.modo||!pantalla(k)||externo(k))return false;
  return k==="taza"||["emitiendo","pausa","conectado"].includes(s?.estado)||(k===INK&&s?.puente&&!s?.pausado);
}
function bloquear(v,k,s) {
  return !accesible(v,k,s)||v.mando.pendientes.has(k);
}
function estado(v,k,s){
  if(v.modo)return "Pulsa LIVE para controlar cada equipo por separado.";
  if(!k)return "Clic derecho en un IoT para elegir contenido.";
  if(!pantalla(k))return "Este equipo no ofrece mando ni playlist.";
  if(externo(k))return k==="galleon-100"?"Mando físico en el gemelo del Corsair.":"Playlist de consulta.";
  if(!accesible(v,k,s))return "Sin señal. Puedes consultar la playlist.";
  if(k===INK)return "La selección detiene el seguimiento del Corsair.";
  if(k==="taza")return "Envía el título como GIF de 32 × 16.";
  return "";
}
export function actualizarMando(v,sel) {
  const m=v.mando;
  if(!m)return;
  if(sel!==m.sel){m.aviso="";m.sel=sel;}
  const {e,s,k,p}=actual(v);
  if(m.dialogo&&(m.dialogo.sel!==sel||m.dialogo.k!==k))m.dialogo.cerrar();
  refrescarAudio(v,p);
  const bar=v.cuerpo.querySelector(".xo-mando");
  if(!bar)return;
  bar.querySelector("select").value=e&&EQUIPOS.includes(e.gemelo)?sel:"";
  const bloqueado=bloquear(v,k,s);
  const infoActual=m.informes.get(k);
  const msg=m.aviso||(v.modo?estado(v,k,s):infoActual||estado(v,k,s));
  for(const zona of [bar,m.dialogo?.el].filter(Boolean)){
    const info=zona.querySelector(".xo-respuesta");
    info.title=info.textContent=msg;
    for(const b of zona.querySelectorAll("[data-mando]")){
      const a=b.dataset.mando;
      if(a==="oir"){
        b.textContent=v.escucha?"Dejar de escuchar":"Escuchar aquí";
        b.setAttribute("aria-pressed",String(!!v.escucha));
        b.disabled=!permiteAudio(v,p);
        b.title=!v.live?"Activa LIVE primero":b.disabled?"Sin vídeo o audio en reproducción":"Escucha local de una sola pantalla";
      }else if(a==="lista")b.disabled=!pantalla(k);
      else b.disabled=bloqueado||(fijo(k)&&(a==="mute"||a==="unmute"));
    }
    for(const b of zona.querySelectorAll("[data-pieza]")){
      b.disabled=bloqueado||b.dataset.elegible!=="true";
      b.classList.toggle("actual",!!s?.pieza&&b.dataset.pieza===s.pieza.id);
    }
  }
}
async function pedir(v,query,body) {
  const op={cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(18000)};
  if(body)Object.assign(op,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const f=v.ctx.fetch||fetch;
  const r=await f(API+(query?"?"+new URLSearchParams(query):""),op);
  const d=await r.json().catch(()=>null);
  if(!r.ok||!d?.ok)throw Error(d?.protegida?"La taza tiene otro enlace protegido.":r.status===409?"La lista ha cambiado. Vuelve a abrirla.":r.status===429?"Espera unos segundos antes de repetir.":[401,403].includes(r.status)?"Revisa tu sesión y permisos.":"Sin respuesta válida del servicio.");
  return d;
}
async function leerLista(v,k){
  const d=await pedir(v,{equipo:k});
  if(d.equipo!==k||!Array.isArray(d.items))throw Error("Lista no disponible.");
  return d;
}
export function vecino(items,id,delta) {
  const i=items.findIndex(x=>x.id===id);
  if(!items.length)return -1;
  if(i<0)return delta===1?0:items.length-1;
  return (i+delta+items.length)%items.length;
}
const error=err=>err.name==="TimeoutError"?"Tiempo agotado. Comprueba el equipo.":err.message;
async function enviar(v,accion,seleccion) {
  const m=v.mando,{k,s,e}=actual(v);
  if(bloquear(v,k,s))return;
  const operacion=Symbol();
  const vigente=()=>v.mando===m&&m.ultima.get(k)===operacion&&v.cuerpo.isConnected;
  const decir=msg=>{
    if(!vigente())return;
    m.informes.set(k,msg);
    actualizarMando(v,m.sel);
  };
  m.ultima.set(k,operacion);m.pendientes.add(k);m.aviso="";
  decir("Preparando orden…");
  try{
    if(fijo(k)&&["next","prev"].includes(accion)){
      const {items}=await leerLista(v,k);
      if(!vigente()||e.id!==m.sel||actual(v).k!==k||!accesible(v,k,actual(v).s))return;
      const indice=vecino(items,m.ultimaPieza.get(k)||s?.pieza?.id,accion==="next"?1:-1);
      if(indice<0)throw Error("Lista vacía.");
      seleccion={indice,id:items[indice].id};accion="elegir";
    }
    const d=await pedir(v,null,{equipo:k,accion,...seleccion});
    if(!vigente())return;
    if(fijo(k)&&seleccion)m.ultimaPieza.set(k,seleccion.id);
    if(accion==="seguir")m.ultimaPieza.delete(k);
    decir(d.publicado?"GIF publicado · recepción sin confirmar.":"Orden enviada · sin confirmar.");
    if(!d.comprobante)return;
    for(const retraso of [600,1100,2000,3500,5000]){
      await new Promise(resolve=>setTimeout(resolve,retraso));
      if(!vigente())return;
      const ack=await pedir(v,{equipo:k,...d.comprobante}).catch(()=>null);
      if(ack?.estado==="executed"){decir("Orden confirmada por el equipo.");return;}
      if(ack?.estado==="failed"){
        if(vigente())m.ultimaPieza.delete(k);
        decir("El equipo rechazó la orden.");return;
      }
    }
  }catch(err){decir(error(err));}
  finally{
    if(vigente()){
      m.pendientes.delete(k);
      if(m.informes.get(k)==="Preparando orden…")m.informes.delete(k);
      actualizarMando(v,m.sel);
      setTimeout(()=>{if(vigente()){m.informes.delete(k);actualizarMando(v,m.sel);}},10000).unref?.();
    }
  }
}
function botonesZona(v,zona) {
  for(const b of zona.querySelectorAll("[data-mando]"))b.onclick=()=>{
    const a=b.dataset.mando,m=v.mando;
    if(a==="lista")return abrirLista(v);
    if(a==="oir"){
      m.aviso="";
      if(v.escucha)callar(v);else escuchar(v,actual(v).p);
      actualizarMando(v,m.sel);return;
    }
    enviar(v,a);
  };
}
async function abrirLista(v) {
  const m=v.mando,{k,e,s}=actual(v);
  if(!pantalla(k))return;
  m.dialogo?.cerrar();
  const el=document.createElement("dialog");
  el.className="xo-playlist";
  el.setAttribute("aria-label","Mando y playlist de "+e.nombre);
  el.innerHTML='<header><b></b><button type="button" class="btn" aria-label="Cerrar playlist">×</button></header>'+
    '<div class="xo-acciones">'+controles+'</div><div class="xo-respuesta" role="status"></div>'+
    '<div class="xo-asignada"></div><div class="xo-canciones" aria-label="Contenidos">Cargando playlist…</div>'+
    '<footer></footer>';
  el.querySelector("b").textContent="Mando · "+e.nombre;
  const pie=el.querySelector("footer");
  const lista=el.querySelector(".xo-canciones");
  const nombre=el.querySelector(".xo-asignada");
  nombre.textContent=s?.playlist||v.iot.listas?.datos?.[k]?.playlist||"Playlist";
  if(k===INK||k===DUO){
    const b=document.createElement("button");b.type="button";b.className="btn";
    b.dataset.mando=k===INK?"seguir":"volver";
    b.textContent=k===INK?"Volver a seguir al Corsair":"Volver a la lista completa";
    pie.append(b);
  }else if(k==="galleon-100"){
    const mostrar=document.createElement("button");mostrar.className="btn";mostrar.type="button";
    mostrar.textContent="Mando del Corsair";
    mostrar.onclick=()=>{
      const frame=el.querySelector("iframe");
      if(frame){frame.remove();mostrar.textContent="Mando del Corsair";return;}
      const visor=document.createElement("iframe");
      visor.title="Controles del Corsair en Admira TV";
      visor.src="https://admira.tv/galleon-twin/";
      visor.referrerPolicy="no-referrer";
      el.insertBefore(visor,pie);mostrar.textContent="Ocultar mando";
    };
    pie.append(mostrar," ");
    const a=document.createElement("a");a.href="https://admira.tv/galleon-twin/";a.target="_blank";a.rel="noopener noreferrer";
    a.textContent="Abrir el mando del Corsair en Admira TV";pie.append(a);
  }
  const dlg=m.dialogo={el,k,sel:e.id,cerrar(){
    if(m.dialogo===dlg)m.dialogo=null;
    if(el.open)el.close();
    el.remove();
  }};
  el.querySelector("header button").onclick=dlg.cerrar;
  el.oncancel=ev=>{ev.preventDefault();dlg.cerrar();};
  el.addEventListener("keydown",ev=>ev.stopPropagation());
  el.onclick=ev=>{if(ev.target===el)dlg.cerrar();};
  botonesZona(v,el);document.body.appendChild(el);
  el.showModal();
  actualizarMando(v,m.sel);
  try{
    const data=await leerLista(v,k);
    if(m.dialogo!==dlg)return;
    nombre.textContent=[data.nombre,data.fuente,data.items.length+" contenidos"].filter(Boolean).join(" · ");
    lista.textContent=data.items.length?"":"Esta playlist está vacía.";
    const frag=document.createDocumentFragment();
    data.items.forEach((x,i)=>{
      const b=document.createElement("button");b.type="button";b.dataset.pieza=x.id;b.dataset.elegible=String(x.elegible);
      b.textContent=(i+1)+" · "+(x.grupo?x.grupo+" · ":"")+x.titulo;
      b.title=x.elegible?"Mostrar en "+e.nombre:k===DUO?"Sin tecla asignada en el Duo":"Sin selección directa en este equipo";
      if(!x.elegible&&k===DUO)b.textContent+=" · sin tecla";
      b.onclick=()=>{if(m.dialogo===dlg)enviar(v,"elegir",{indice:i,id:x.id});};
      frag.append(b);
    });
    lista.append(frag);
    if(data.items.length&&!data.items.some(x=>x.elegible)&&!externo(k))pie.append("El player aún no publica el orden de su cola.");
    actualizarMando(v,m.sel);
    lista.querySelector(".actual")?.scrollIntoView?.({block:"nearest"});
  }catch(err){if(m.dialogo===dlg)lista.textContent=error(err);}
}
export function cerrarMando(v){
  callar(v);v.mando?.dialogo?.cerrar();v.mando=null;
}
export function montarMando(v,d,num,seleccionar){
  const m=v.mando||={pendientes:new Set(),ultima:new Map(),informes:new Map(),ultimaPieza:new Map()};
  const bar=v.cuerpo.querySelector(".xo-mando"), select=bar.querySelector("select");
  for(const e of d.elementos.filter(x=>EQUIPOS.includes(x.gemelo))){
    const o=document.createElement("option");o.value=e.id;o.textContent=num[e.id]+" · "+e.nombre;select.append(o);
  }
  select.options[0].disabled=true;
  select.onchange=()=>seleccionar(select.value);
  botonesZona(v,bar);
  for(const el of v.cuerpo.querySelectorAll(".xo-el,.xo-fila,.xo-grande")){
    const id=el.classList.contains("xo-grande")?v.lupa?.id:el.dataset.el;
    const e=d.elementos.find(x=>x.id===id);
    if(!pantalla(canal(e?.gemelo)))continue;
    el.setAttribute("aria-haspopup","dialog");
    const abrir=ev=>{
      ev.preventDefault();ev.stopPropagation();
      seleccionar(id);
      if(m.sel===id)abrirLista(v);
    };
    el.addEventListener("contextmenu",abrir);
    el.addEventListener("keydown",ev=>{if(ev.key==="ContextMenu"||(ev.key==="F10"&&ev.shiftKey))abrir(ev);});
  }
}
