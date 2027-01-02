import { miniPagina } from "./win95-xpaceos-mural.mjs?v=20261218-protector2";
/** La clasificación no reordena los elementos del plano. En cualquier dirección, los vacíos van al final. */
export const columnas=[
  ["numero","Previo"],["nombre","Equipo"],["estado","Estado"],["modoContenido","Modo"],["playlist","Playlist"],
  ["total","Total"],["descargados","Descargados"],["hora","Última señal"],["envio","Último envío"],
  ["res","Resolución"],["orientacion","Orientación"],["tipo","Tipo"],["principal","Principal"],["titulo","Contenido"]
];
const numeros=new Intl.Collator("es",{numeric:true,sensitivity:"base"});
const reloj=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const fecha=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"medium"});
const vacio=n=>n===null||n===undefined||n==="";
export function comparar(a,b,col,orden) {
  const x=a[col],y=b[col];
  if(vacio(x)!==vacio(y))return vacio(x)?1:-1;
  const c=vacio(x)?0:typeof x==="number"&&typeof y==="number"?x-y:numeros.compare(x,y);
  return c*orden || a.numero-b.numero;
}
export function resumenFila(s,config,ahora=Date.now()) {
  const valido=config && (!s?.pantalla||s.pantalla===config.canal);
  const c=valido && config.copia;
  const disco=c && ahora-c.at<600000 && c.at<=ahora+3000 && ["emitiendo","pausa","conectado"].includes(s?.estado) &&
    (!s.playlist||s.playlist===config.playlist) && (s.total==null||s.total===c.total) ? c : null;
  // La lista asignada puede estar vacía y la cola efectiva contener piezas de Stock.
  const cola=valido && config.total===0 && (s?.total??disco?.total)>0;
  const coincide=valido && (!s?.playlist||s.playlist===config.playlist) && (s?.total==null||s.total===config.total||cola);
  const total=s?.total??disco?.total??(coincide?config.total:null);
  const playlist=s?.playlist||(coincide?config.playlist:null);
  const descargados=s?.descargados??disco?.descargados??null;
  return {playlist,total,descargados:total!==null&&descargados>total?null:descargados,
    asignada:valido?config.playlist:null,programados:valido?config.total:null,
    cola:!!(cola&&coincide),inventario:s?.descargados==null?disco?.at:null,
    programada:coincide&&(!s?.playlist||s.total==null)};
}
// En memoria y sólo durante esta vista. Un reintento fallido o un cambio de
// puente no puede sustituir la última imagen correcta por la pieza que falló.
export function conservarTinta(actual, anterior) {
  if(anterior?.pantalla!=="eink-sy11-ab" || !anterior.envio || !anterior.pieza) return actual;
  if(actual?.pantalla && actual.pantalla!==anterior.pantalla) return actual;
  if(actual?.envio>=anterior.envio && actual.pieza) return actual;
  const sinLectura=!actual?.pantalla;
  return {...actual,pantalla:anterior.pantalla,estado:"ultimo",retenida:true,sinLectura,
    puente:!!actual?.puente,visto:actual?.visto??anterior.visto,envio:anterior.envio,
    pieza:anterior.pieza,titulo:anterior.titulo,playlist:anterior.playlist,total:anterior.total,descargados:null};
}
export function estadoTintaVisible(s) {
  if(s?.pantalla!=="eink-sy11-ab") return null;
  if(s.sinLectura) return "Última imagen · sin lectura";
  if(!s.puente) return "Sin señal reciente";
  if(s.falloAnterior) return "Puente activo · fallo anterior";
  if(s.incidencia) return "Puente activo · error de envío";
  if(s.pausado) return "Puente activo · pausa";
  if(s.estado==="emitiendo") return "Online · Imagen enviada";
  if(s.pieza) return "Puente activo · última imagen";
  return "Puente activo · en espera";
}
export function cabecera(){
  return '<thead><tr>'+columnas.map(([k,t])=>'<th scope="col" aria-sort="none"><button type="button" data-orden="'+k+'" title="Ordenar por '+(k==="numero"?"número del plano":t)+'">'+t+'</button>'+
    '<span class="xo-borde" role="separator" aria-orientation="vertical" aria-label="Ancho de '+t+'" tabindex="0" title="Arrastra para cambiar el ancho. Doble clic para ajustar al contenido."></span></th>').join("")+'<th scope="col" aria-label="Cerrar"></th></tr></thead>';
}
export function celdaPrevio(){
  return '<div class="xo-miniatura"><canvas width="112" height="64" hidden aria-hidden="true"></canvas><span>—</span></div>';
}

// Copiar el fotograma ya cargado en LIVE, sin otro reproductor ni audio.
// En Extendido el origen es el recorte de cada pantalla, no la imagen completa.
export function fotograma(lienzo,medios) {
  const W=lienzo.width,H=lienzo.height;
  const cols=medios.length>1?Math.ceil(Math.sqrt(medios.length)):1;
  if(!medios.length)return false;
  const w=W/cols,h=H/Math.ceil(medios.length/cols);
  let ctx;
  for(const [i,m] of medios.entries()){
    if(m.hidden || (m.tagName==="VIDEO" && m.readyState<2) || (m.tagName==="IMG" && !m.complete))continue;
    const a=m.tagName==="CANVAS"?m.width:m.videoWidth||m.naturalWidth;
    const b=m.tagName==="CANVAS"?m.height:m.videoHeight||m.naturalHeight;
    if(!a||!b)continue;
    const k=Math.min(w/a,h/b);
    try {
      if(!ctx) {
        ctx=lienzo.getContext("2d",{alpha:false});
        if(!ctx)return false;
        ctx.fillStyle="#080808";
        ctx.fillRect(0,0,W,H);
      }
      ctx.drawImage(m,(i%cols)*w+(w-a*k)/2,Math.floor(i/cols)*h+(h-b*k)/2,a*k,b*k);
    } catch { return false; }
  }
  return !!ctx;
}

export function actualizarMiniaturas(v) {
  const paneles=new Map();
  for(const el of v.cuerpo.querySelectorAll(".xo-el[data-el],.xo-grande[data-el]")){
    const id=el.classList.contains("xo-grande")?el.dataset.el.slice(5):el.dataset.el;
    paneles.set(id,el);
  }
  for(const fila of v.cuerpo.querySelectorAll(".xo-fila")){
    const f=fila._datos,td=fila.cells[0],canvas=td.querySelector("canvas");
    if(!canvas||!f)continue;
    const panel=paneles.get(fila.dataset.el);
    const origen=panel?.querySelector(".xo-retransmision,.xo-espejo") || panel?.querySelector(".xo-previo.xo-fp-previo");
    const local=origen?.classList.contains("xo-espejo");
    // drawImage solo pinta el primer cuadro de un GIF. Reutilizar la URL del
    // gemelo de la taza mientras dure su revisión para conservar la animación.
    const gif=origen?.querySelector('img[src^="/api/win95/iot?imagen=taza&"]:not([hidden])');
    let copia=td.querySelector("img");
    if(gif && copia?.src!==gif.src) {
      copia?.remove();
      copia=gif.cloneNode(false);
      copia.alt="";
      canvas.before(copia);
    } else if(!gif) copia?.remove();
    const pagina=miniPagina(canvas.parentElement,origen);
    const visible=pagina || gif || (origen && fotograma(canvas,origen.querySelectorAll("img,video,canvas")));
    canvas.hidden=pagina||!!gif||!visible;
    const estado=local?"Escritorio de Win95":!visible?"Sin previo":v.modo?"Previo "+v.modo:f.estado;
    const texto=[f.numero+" · "+f.nombre,estado,v.modo?v.datos?.[v.fuente]?.titulo:f.titulo,
      visible&&!local&&!v.modo?"Doble clic para ampliar":""].filter(Boolean).join(" · ");
    const propio=td.querySelector(".xo-miniatura")?.title;
    const final=propio?f.numero+" · "+f.nombre+" · "+propio:texto;
    if(td.title===final)continue;
    td.title=final;
    td.setAttribute("aria-label",final);
  }
}
export function escribirFila(tr,f) {
  tr._datos=f;
  for(const [i,[k]] of columnas.entries()){
    const td=tr.cells[i], valor=f[k], hora=k==="hora"||k==="envio", falta=vacio(valor);
    if(k==="numero") continue; // El lienzo sigue a su equipo al ordenar las filas.
    let etiqueta=falta?"—":hora?reloj.format(valor):String(valor);
    if(falta && k==="descargados" && f.total!=null) etiqueta="Sin dato";
    if(!falta && k==="nombre" && f.principal==="Sí") etiqueta="★ "+etiqueta;
    if(!falta && k==="playlist" && f.programada) etiqueta+=" *";
    let titulo=hora&&!falta?fecha.format(valor)+" · Madrid":etiqueta;
    if(k==="descargados") titulo=falta?"Sin recuento de archivos descargados por el equipo":etiqueta+" archivos completos en el equipo";
    if(k==="playlist" && f.asignada) {
      titulo="Asignada en admira.tv · "+f.asignada+" · "+f.programados+" programados";
      if(f.playlist && f.playlist!==f.asignada) titulo+=" · Activa · "+f.playlist;
      if(f.cola) titulo+=" · Total y Descargados corresponden a la cola del player";
    }
    if(k==="total" && f.cola) titulo=etiqueta+" contenidos en la cola del player";
    if(k==="descargados" && f.inventario) titulo+=" · Inventario del "+fecha.format(f.inventario)+" · Madrid";
    if(k==="estado"&&f.envio) titulo=etiqueta+" · Último envío "+fecha.format(f.envio);
    if(k==="modoContenido" && f.modoContenidoTitulo) titulo=f.modoContenidoTitulo;
    if(k==="res"&&!falta) etiqueta=f.resTxt;
    if(k==="res") titulo=f.resTxt;
    const destino=td.querySelector("[data-monitor]")||td;
    if(k==="playlist" && f.cola) {
      if(!td.querySelector("small") || td.firstChild?.textContent!==etiqueta) {
        td.textContent=etiqueta;
        const nota=td.ownerDocument.createElement("small");
        nota.textContent="0 programados · cola activa";
        td.append(nota);
      }
    } else if(k==="nombre" && destino.querySelector(":scope > .xo-audio")) {
      const icono=destino.querySelector(":scope > .xo-audio");
      const actual=[...destino.childNodes].filter(n=>n!==icono).map(n=>n.textContent).join("");
      if(actual!==etiqueta){destino.textContent=etiqueta;destino.append(icono);}
    } else if((k==="estado"||k==="titulo") && destino.querySelector(":scope > .xo-envio-fila")) {
      const envio=destino.querySelector(":scope > .xo-envio-fila");
      const actual=[...destino.childNodes].filter(n=>n!==envio).map(n=>n.textContent).join("");
      if(actual!==etiqueta){destino.textContent=etiqueta;destino.append(envio);}
    } else if(destino.textContent!==etiqueta) destino.textContent=etiqueta;
    if(k==="estado"&&f.puente&&f.senal!=="emitiendo") destino.dataset.estado="puente";
    td.classList.toggle("xo-sin",falta);
    td.title=titulo;
  }
}
export function ordenar(tabla,col,dir){
  if(!tabla)return;
  for(const b of tabla.querySelectorAll("[data-orden]")) b.parentElement.setAttribute("aria-sort",b.dataset.orden!==col?"none":dir>0?"ascending":"descending");
  const cuerpo=tabla.tBodies?.[0];
  if(!cuerpo)return;
  const filas=Array.from(cuerpo.rows).sort((a,b)=>comparar(a._datos,b._datos,col,dir));
  filas.forEach((tr,i)=>{if(tr!==cuerpo.rows[i]) cuerpo.insertBefore(tr,cuerpo.rows[i]);});
}
