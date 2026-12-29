/** Medidas en píxeles del escritorio virtual. No afectan a las resoluciones físicas. */
const limites=(v,min,max)=>Math.round(Math.max(min,Math.min(max,v)));
const bases={numero:70,nombre:177,estado:168,modoContenido:146,playlist:142,total:59,descargados:106,hora:100,envio:100,
  res:93,orientacion:91,tipo:76,principal:74,titulo:218};
const minimo=k=>k==="numero"?65:44;
const maximo=1200;
const minAlto=82;
// Reparto adaptable: [mínimo, peso]. Las columnas secundarias ceden antes y se ocultan si no cabe el mínimo.
const ajuste={numero:[66,0.3],nombre:[110,2],estado:[84,1.6],modoContenido:[84,1.6],playlist:[64,1.4],total:[40,0.3],descargados:[48,0.4],
  hora:[66,1],envio:[60,0.7],res:[66,0.6],orientacion:[62,0.5],tipo:[60,0.9],principal:[44,0.3],titulo:[90,3]};
const ocultables=["envio","descargados","principal","total","orientacion","tipo","playlist","res"];
const CERRAR=27;
// Con el contenido medido: cuánto puede recortarse cada columna antes de ocultar una secundaria.
const recorte={nombre:0,estado:0.25,modoContenido:0.05,playlist:0.3,hora:0.25,titulo:0.2};
const tope={playlist:260,titulo:320,estado:260,modoContenido:240,nombre:280};
/** Anchos que llenan exactamente el espacio disponible. 0 = columna oculta. Los anchos manuales se respetan.
 *  ideal (opcional): ancho que necesita el contenido real de cada columna. */
export function anchos(columnas,guardados,disponible,ideal){
  guardados=guardados||{};
  const fijo=k=>Number.isFinite(guardados[k]);
  if(!(disponible>0))return [...columnas.map(([k])=>fijo(k)?limites(guardados[k],minimo(k),maximo):bases[k]),CERRAR];
  disponible=Math.floor(disponible);
  const medido=k=>Number.isFinite(ideal?.[k]);
  const meta=k=>medido(k)?Math.max(minimo(k),Math.min(tope[k]||200,ideal[k])):(bases[k]||0);
  const min=k=>{
    if(fijo(k))return limites(guardados[k],minimo(k),maximo);
    const suelo=ajuste[k]?.[0]??minimo(k);
    if(!medido(k))return suelo;
    return Math.max(minimo(k),Math.min(Math.max(suelo,190),Math.round(meta(k)*(1-(recorte[k]??0)))));
  };
  const ocultas=new Set();
  let usado=CERRAR+columnas.reduce((s,[k])=>s+min(k),0);
  for(const k of ocultables){
    if(usado<=disponible)break;
    if(fijo(k)||!columnas.some(([c])=>c===k))continue;
    ocultas.add(k);usado-=min(k);
  }
  const medidas=columnas.map(([k])=>ocultas.has(k)?0:min(k));
  const libres=columnas.map(([k],i)=>i).filter(i=>!ocultas.has(columnas[i][0])&&!fijo(columnas[i][0]));
  // Si aun sin secundarias no cabe, se aprieta hasta el mínimo absoluto antes de sacar barra horizontal.
  if(ideal&&usado>disponible){
    const margen=libres.map(i=>Math.max(0,medidas[i]-(ajuste[columnas[i][0]]?.[0]??minimo(columnas[i][0]))));
    const total=margen.reduce((x,y)=>x+y,0),quitar=Math.min(total,usado-disponible);
    if(quitar>0)libres.forEach((i,j)=>{const n=Math.min(margen[j],Math.ceil(quitar*margen[j]/total));medidas[i]-=n;usado-=n;});
  }
  let resto=disponible-usado;
  const repartir=(peso,limitado)=>{
    if(resto<=0)return;
    const pesos=libres.map(i=>Math.max(0,peso(columnas[i][0],i))),total=pesos.reduce((x,y)=>x+y,0);
    if(!total)return;
    const dar=limitado?Math.min(resto,total):resto;
    let dado=0;
    libres.forEach((i,j)=>{const n=Math.floor(dar*pesos[j]/total);medidas[i]+=n;dado+=n;});
    resto-=dado;
  };
  repartir((k,i)=>meta(k)-medidas[i],true);
  if(ideal)repartir((k,i)=>medido(k)?Math.min(600,ideal[k])-medidas[i]:0,true);
  repartir(k=>ajuste[k]?.[1]??1,false);
  if(resto>0&&libres.length)medidas[libres[libres.length-1]]+=resto;
  medidas.push(CERRAR);
  return medidas;
}
export function leerMedidas(storage,clave){
  let j;
  try { j=JSON.parse(storage?.getItem(clave)); } catch {}
  const prefs={anchos:{}};
  if(Number.isFinite(j?.alto))prefs.alto=limites(j.alto,minAlto,8192);
  for(const k of Object.keys(bases)){
    if(Number.isFinite(j?.anchos?.[k]))prefs.anchos[k]=limites(j.anchos[k],minimo(k),maximo);
  }
  return prefs;
}
function control(el,vertical,valor,aplicar,terminar,restaurar){
  let inicio=null;
  const pos=ev=>vertical?ev.clientX:-ev.clientY;
  const parar=ev=>{ev.preventDefault();ev.stopPropagation();};
  function fin(ev,cancelar=false){
    if(!inicio || (ev.pointerId!=null&&inicio.id!==ev.pointerId))return;
    const i=inicio;inicio=null;
    el.classList.remove("ajustando");
    if(el.hasPointerCapture?.(i.id))el.releasePointerCapture(i.id);
    if(cancelar)restaurar(i.previo);
    terminar();
  }
  el.addEventListener("pointerdown",ev=>{
    if(ev.button!==0||inicio)return;
    parar(ev);
    const ref=el.closest(".body");
    const escala=ref.getBoundingClientRect().width/ref.offsetWidth||1;
    inicio={...valor(),escala,punto:pos(ev),id:ev.pointerId};
    el.focus({preventScroll:true});
    el.setPointerCapture(ev.pointerId);
    el.classList.add("ajustando");
  });
  el.addEventListener("pointermove",ev=>{
    if(!inicio||inicio.id!==ev.pointerId)return;
    parar(ev);
    aplicar(inicio.px+(pos(ev)-inicio.punto)/inicio.escala);
  });
  el.addEventListener("pointerup",ev=>fin(ev));
  el.addEventListener("lostpointercapture",ev=>fin(ev,true));
  el.addEventListener("pointercancel",ev=>fin(ev,true));
  el.addEventListener("click",parar);
  el.addEventListener("dblclick",ev=>{parar(ev);aplicar(null);terminar();});
  el.addEventListener("keydown",ev=>{
    if(ev.key==="Escape"&&inicio){parar(ev);fin(ev,true);return;}
    const inc=vertical?"ArrowRight":"ArrowUp",dec=vertical?"ArrowLeft":"ArrowDown";
    if(![inc,dec,"Enter","Home","End"].includes(ev.key))return;
    parar(ev);
    const paso=ev.shiftKey?1:10;
    aplicar(ev.key==="Enter"?null:ev.key==="Home"?0:ev.key==="End"?maximo:valor().px+(ev.key===inc?paso:-paso));
    terminar();
  });
}
function ajustarTexto(tabla,i,k,lienzo){
  // Medir la cabecera y las celdas completas, aunque estén recortadas.
  const ctx=lienzo||tabla.ownerDocument.createElement("canvas").getContext("2d");
  let ancho=minimo(k);
  if(!ctx?.measureText)return bases[k];
  function medir(nodo,txt,extra){
    const s=getComputedStyle(nodo);
    ctx.font=s.fontWeight+" "+s.fontSize+" "+s.fontFamily;
    ancho=Math.max(ancho,Math.ceil(ctx.measureText(txt).width)+extra);
  }
  const b=tabla.tHead.rows[0].cells[i].querySelector("button");
  medir(b,b.textContent,28);
  for(const tr of tabla.tBodies[0].rows){
    const td=tr.cells[i],sub=td.querySelector("small"),estado=td.querySelector(".xo-tv");
    medir(estado||td,sub?td.firstChild.textContent:td.textContent,estado?31:16);
    if(sub)medir(sub,sub.textContent,16);
  }
  return ancho;
}
export function montarMedidas(cuerpo,ctx,columnas,redibujar){
  const tabla=cuerpo.querySelector(".xo-hoja"),zona=cuerpo.querySelector(".xo-lista");
  if(!tabla.tHead)return;
  const area=cuerpo.querySelector(".xo-area"),barra=cuerpo.querySelector(".xo-separador");
  const clave="admira-win95-xpaceos-medidas:"+ctx.activo.id;
  const prefs=leerMedidas(ctx.storage,clave);
  // Los anchos anteriores al reparto adaptable dejaban huecos y columnas cortadas: se parte una vez del automático.
  try{if(JSON.parse(ctx.storage?.getItem(clave)||"null")?.v!==2)prefs.anchos={};}catch{}
  prefs.v=2;
  const guardar=()=>{
    cuerpo.classList.remove("xo-midiendo");
    try{ctx.storage?.setItem(clave,JSON.stringify(prefs));}catch{}
  };
  const grupo=document.createElement("colgroup");
  const cols=Array.from(tabla.tHead.rows[0].cells,()=>grupo.appendChild(document.createElement("col")));
  tabla.prepend(grupo);
  const bordes=Array.from(tabla.querySelectorAll(".xo-borde"));
  const cierre=tabla.tHead.rows[0].cells[columnas.length];
  let ideal=null;
  function medirContenido(){
    if(!tabla.isConnected)return;
    const lienzo=tabla.ownerDocument.createElement("canvas").getContext?.("2d");
    if(!lienzo?.measureText)return;
    const r={};
    columnas.forEach(([k],i)=>{if(k!=="numero")r[k]=tabla.tHead.rows[0].cells[i].hidden&&ideal?.[k]?ideal[k]:ajustarTexto(tabla,i,k,lienzo)+4;});
    ideal=r;
  }
  function pintarAnchos(){
    if(!ideal)medirContenido();
    const an=anchos(columnas,prefs.anchos,zona.clientWidth-4,ideal);
    tabla.style.width=an.reduce((a,b)=>a+b,0)+"px";
    cols.forEach((col,i)=>{
      col.style.width=an[i]+"px";
      col.hidden=an[i]===0;
      bordes[i]?.setAttribute("aria-valuenow",an[i]);
    });
    for(const tr of tabla.rows)for(let i=0;i<columnas.length;i++){const c=tr.cells[i];if(c&&c.hidden!==(an[i]===0))c.hidden=an[i]===0;}
    const manual=Object.keys(prefs.anchos).length>0;
    let auto=cierre?.querySelector(".xo-auto-anchos");
    if(manual&&!auto&&cierre){
      auto=document.createElement("button");auto.type="button";auto.className="xo-auto-anchos";auto.textContent="↔";
      auto.title="Volver al ancho automático de todas las columnas";auto.setAttribute("aria-label",auto.title);
      auto.addEventListener("click",ev=>{ev.stopPropagation();prefs.anchos={};guardar();pintarAnchos();});
      cierre.append(auto);
    }else if(!manual)auto?.remove();
  }
  function restaurar(k,n){
    if(n===undefined)delete prefs.anchos[k];else prefs.anchos[k]=n;
    pintarAnchos();
  }
  bordes.forEach((b,i)=>{
    const k=columnas[i][0];
    b.setAttribute("aria-valuemin",minimo(k));
    b.setAttribute("aria-valuemax",maximo);
    control(b,true,()=>{
      cuerpo.classList.add("xo-midiendo");
      return {px:b.parentElement.offsetWidth,previo:prefs.anchos[k]};
    },n=>restaurar(k,limites(n??ajustarTexto(tabla,i,k),minimo(k),maximo)),guardar,n=>restaurar(k,n));
  });
  // El mínimo del lienzo cambia con el tamaño de la ventana virtual, no con
  // la resolución ni con el zoom de la pantalla física.
  const altoMax=()=>{
    const minimoLienzo=parseFloat(area.ownerDocument.defaultView.getComputedStyle(area).minHeight)||130;
    return Math.max(minAlto,zona.offsetHeight+area.clientHeight-minimoLienzo);
  };
  function actualizarBarra(){
    barra.setAttribute("aria-valuemin",minAlto);
    barra.setAttribute("aria-valuemax",altoMax());
    barra.setAttribute("aria-valuenow",zona.offsetHeight);
    barra.setAttribute("aria-valuetext","Tabla de "+zona.offsetHeight+" píxeles");
  }
  function altura(n){
    if(n==null){delete prefs.alto;zona.style.height="";}
    else {prefs.alto=n;zona.style.height=n+"px";}
    zona.classList.toggle("xo-altura",n!=null);
    actualizarBarra();
  }
  control(barra,false,()=>{
    cuerpo.classList.add("xo-midiendo");
    return {px:zona.offsetHeight,previo:prefs.alto};
  },n=>altura(n===null?null:limites(n,minAlto,altoMax())),guardar,altura);
  altura(prefs.alto);
  pintarAnchos();
  if(typeof ResizeObserver==="undefined")return;
  let espera=0;
  const cambios=typeof MutationObserver==="undefined"?null:new MutationObserver(()=>{
    if(espera)return;
    espera=setTimeout(()=>{espera=0;if(!tabla.isConnected||cuerpo.classList.contains("xo-midiendo"))return;medirContenido();pintarAnchos();},400);
  });
  if(tabla.tBodies[0])cambios?.observe(tabla.tBodies[0],{childList:true,subtree:true,characterData:true});
  const observer=new ResizeObserver(entries=>{
    if(!area.isConnected){observer.disconnect();cambios?.disconnect();clearTimeout(espera);return;}
    if(entries.some(entry=>entry.target===zona))pintarAnchos();
    actualizarBarra();
    redibujar();
  });
  observer.observe(area);observer.observe(zona);
  return ()=>{observer.disconnect();cambios?.disconnect();clearTimeout(espera);};
}
