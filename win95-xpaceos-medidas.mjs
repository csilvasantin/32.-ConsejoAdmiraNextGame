/** Medidas en píxeles del escritorio virtual. No afectan a las resoluciones físicas. */
const limites=(v,min,max)=>Math.round(Math.max(min,Math.min(max,v)));
const bases={numero:70,nombre:177,estado:168,modoContenido:146,playlist:142,total:59,descargados:106,hora:100,envio:100,
  res:93,orientacion:91,tipo:76,principal:74,titulo:218};
const minimo=k=>k==="numero"?65:44;
const maximo=1200;
const minAlto=82;
export function anchos(columnas,guardados,disponible){
  const medidas=columnas.map(([k])=>Number.isFinite(guardados[k])?limites(guardados[k],minimo(k),maximo):bases[k]);
  medidas.push(27); // cerrar
  const sobra=disponible-medidas.reduce((a,b)=>a+b,0);
  if(sobra>0&&!Number.isFinite(guardados.titulo))medidas[medidas.length-2]+=sobra;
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
function ajustarTexto(tabla,i,k){
  // Medir la cabecera y las celdas completas, aunque estén recortadas.
  const ctx=tabla.ownerDocument.createElement("canvas").getContext("2d");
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
  const guardar=()=>{
    cuerpo.classList.remove("xo-midiendo");
    try{ctx.storage?.setItem(clave,JSON.stringify(prefs));}catch{}
  };
  const grupo=document.createElement("colgroup");
  const cols=Array.from(tabla.tHead.rows[0].cells,()=>grupo.appendChild(document.createElement("col")));
  tabla.prepend(grupo);
  const bordes=Array.from(tabla.querySelectorAll(".xo-borde"));
  function pintarAnchos(){
    const an=anchos(columnas,prefs.anchos,zona.clientWidth-4);
    tabla.style.width=an.reduce((a,b)=>a+b,0)+"px";
    cols.forEach((col,i)=>{
      col.style.width=an[i]+"px";
      bordes[i]?.setAttribute("aria-valuenow",an[i]);
    });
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
  const observer=new ResizeObserver(entries=>{
    if(!area.isConnected){observer.disconnect();return;}
    if(entries.some(entry=>entry.target===zona))pintarAnchos();
    actualizarBarra();
    redibujar();
  });
  observer.observe(area);observer.observe(zona);
  return ()=>observer.disconnect();
}
