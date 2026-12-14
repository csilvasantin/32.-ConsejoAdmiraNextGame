/** Captura local de la capa de escritorio de Win95. Solo se copian fondo,
 * iconos y barra de tareas. Nunca se duplica la ventana de XpaceOS ni
 * se solicitan permisos de grabación, se abren iframes o se suben imágenes. */
const css = `
*{box-sizing:border-box} .escritorio{position:relative;overflow:hidden;color:white;font:11px/13px Tahoma,Arial,sans-serif}
.icon{position:absolute;text-align:center}.icon svg,.icon img{display:block;width:32px;height:32px;margin:0 auto 3px}
.icon.sel span{background:navy}.icon i{display:none}
.fondo{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden}
.fondo svg{width:200px;max-width:90%;height:auto}.fondo img{width:100%;height:100%;position:absolute;object-fit:cover}
.barra,.barra>div,.barra button,.task,.barra [data-ico]{display:flex;align-items:center;gap:3px}
.barra{position:absolute;background:silver;border-top:2px outset white;color:black;padding:2px;white-space:nowrap}
.barra svg,.barra img{width:16px;height:16px}.barra button,.task{height:22px;border:2px outset silver;background:silver;font:inherit;padding:0 4px}
.task{width:150px;min-width:32px;overflow:hidden}.task.on{background:#eee;border-style:inset;font-weight:bold}
#tasks{flex:1;overflow:hidden}#tray{margin-left:auto;border:2px inset silver;padding:0 4px}
`;

function capa(el) {
  const copia=el.cloneNode(true);
  for(const n of copia.querySelectorAll("script,style,iframe,object,embed,foreignObject,video,audio,form,input,textarea")) n.remove();
  for(const n of [copia,...copia.querySelectorAll("*")]) {
    for(const a of [...n.attributes]) {
      if(/^on|^srcset$|^srcdoc$/i.test(a.name) ||
         (/^(src|href|xlink:href)$/i.test(a.name) && !/^(?:#|data:image\/)/i.test(a.value)) ||
         (a.name==="style" && /url\s*\(/i.test(a.value))) n.removeAttribute(a.name);
    }
  }
  return copia;
}

export function capturarEscritorio(escena) {
  const escritorio=escena.querySelector("#desk"), barra=escena.querySelector("#taskbar");
  const ancho=escena.clientWidth,alto=escena.clientHeight;
  if(!escritorio || !barra || !ancho || !alto) return "";
  const doc=escena.ownerDocument, crear=clase=>{const el=doc.createElement("div");el.className=clase;return el;};
  const raiz=crear("escritorio");
  raiz.style.width=ancho+"px";raiz.style.height=alto+"px";
  raiz.style.backgroundColor=doc.defaultView.getComputedStyle(escena).backgroundColor||"#008080";
  const estilo=doc.createElement("style");estilo.textContent=css;raiz.append(estilo);
  const fondo=escritorio.querySelector("#wall");
  if(fondo && doc.defaultView.getComputedStyle(fondo).visibility!=="hidden") {
    const pared=crear("fondo");
    pared.style.height=escritorio.clientHeight+"px";
    const logo=fondo.querySelector(".art svg"), imagen=fondo.querySelector("img");
    if(logo) pared.append(capa(logo));
    if(imagen?.complete && imagen.naturalWidth) {
      // Reducir el fondo ya cargado en memoria. Si es externo sin CORS,
      // el navegador impide leerlo y se mantiene el color del escritorio.
      try {
        const c=doc.createElement("canvas"), k=Math.min(1,640/imagen.naturalWidth);
        c.width=imagen.naturalWidth*k;c.height=imagen.naturalHeight*k;
        c.getContext("2d").drawImage(imagen,0,0,c.width,c.height);
        const im=doc.createElement("img");im.src=c.toDataURL();pared.append(im);
      } catch {}
    }
    raiz.append(pared);
  }
  for(const el of escritorio.querySelectorAll(":scope > .icon")) {
    if(!el.offsetWidth || el.hidden)continue;
    const icono=capa(el);
    icono.style.cssText="left:"+el.offsetLeft+"px;top:"+el.offsetTop+"px;width:"+el.offsetWidth+"px";
    raiz.append(icono);
  }
  if(barra.offsetHeight && barra.getBoundingClientRect().top<escena.getBoundingClientRect().bottom) {
    const b=capa(barra);
    b.classList.add("barra");
    b.style.cssText="left:0;bottom:0;width:100%;height:"+barra.offsetHeight+"px";
    raiz.append(b);
  }
  const xml=new doc.defaultView.XMLSerializer().serializeToString(raiz);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+ancho+'" height="'+alto+'" viewBox="0 0 '+ancho+' '+alto+'"><foreignObject width="100%" height="100%">'+xml+'</foreignObject></svg>';
}

// La miniatura sigue los cambios reales del escritorio y del reloj. No observa
// la lista ni los previos de vídeo, que generarían un bucle de captura.
export function montarEspejo(host, numero) {
  const escena=host.closest("#stage");
  if(!escena)return;
  const doc=host.ownerDocument;
  const caja=doc.createElement("div");caja.className="xo-espejo";
  const img=doc.createElement("img"); img.alt="Escritorio de Win95 en este navegador";img.draggable=false;
  const etiqueta=doc.createElement("span");
  etiqueta.textContent=numero+" · Win95";
  const logo=escena.querySelector("#start svg");
  if(logo){const mini=capa(logo);mini.removeAttribute("id");etiqueta.prepend(mini);}
  caja.append(img,etiqueta);host.append(caja);
  let ultima="";
  return ()=>{
    if(doc.hidden||!caja.isConnected)return;
    const firma=[escena.clientWidth,escena.clientHeight,escena.className,
      ...Array.from(escena.querySelectorAll("#desk > .icon"),el=>[el.className,el.offsetLeft,el.offsetTop,el.textContent].join("|")),
      escena.querySelector("#wall")?.className,escena.querySelector("#wall img")?.currentSrc,
      escena.querySelector("#taskbar")?.textContent,escena.querySelector("#tasks .on")?.textContent].join(";");
    if(firma===ultima)return;
    const svg=capturarEscritorio(escena);
    if(!svg)return;
    ultima=firma;
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  };
}
