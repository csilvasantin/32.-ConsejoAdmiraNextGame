/** Espejo local de Win95. Excluye el panel de XpaceOS y los campos de
 * edición. No graba macOS ni envía imágenes a un servidor. */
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

// Los iconos de Win95 son SVG con PNG locales enlazados. Una imagen SVG
// aislada no puede cargarlos desde disco, por eso se incrustan una sola vez.
const iconos=new Map();
let revision=0;
function recurso(n,url) {
  if(!/^(?:\.\/)?(?:icons\/[a-z0-9._-]+|icono_(?:netscape|napster))\.png(?:\?v=[a-z0-9-]+)?$/i.test(url)||!n.ownerDocument?.defaultView?.Image)return "";
  if(!iconos.has(url) && iconos.size<100) {
    iconos.set(url,"");
    const im=new n.ownerDocument.defaultView.Image();
    im.onload=()=>{
      const datos=fotograma(n.ownerDocument,im);
      if(datos){iconos.set(url,datos);revision++;}
    };
    im.src=url;
  }
  return iconos.get(url)||"";
}

function capa(el) {
  const copia=el.cloneNode(true);
  for(const n of copia.querySelectorAll("script,style,iframe,object,embed,foreignObject,video,audio,form,input,textarea")) n.remove();
  for(const n of [copia,...copia.querySelectorAll("*")]) {
    for(const a of [...n.attributes]) {
      if(/^(src|href|xlink:href)$/i.test(a.name) && n.matches("image,img")) {
        const png=recurso(n,a.value);
        if(png){a.value=png;continue;}
      }
      if(/^on|^srcset$|^srcdoc$/i.test(a.name) ||
         (/^(src|href|xlink:href)$/i.test(a.name) && !/^(?:#|data:image\/)/i.test(a.value)) ||
         (a.name==="style" && /url\s*\(/i.test(a.value))) n.removeAttribute(a.name);
    }
  }
  return copia;
}

// Capas visibles en el sistema invitado. El panel local no se captura a sí
// mismo. No se sigue el contenido de pestañas, iframes ni otras pantallas.
export function ventanasVisibles(escena) {
  const escritorio=escena.querySelector("#desk");
  const ventanas=[...escritorio?.children||[],...escena.children||[]];
  return ventanas.filter(n=>n.id!=="xpw" && n.matches(".win,.skin") && !n.hidden &&
    n.offsetWidth && n.offsetHeight && escena.ownerDocument.defaultView.getComputedStyle(n).visibility!=="hidden")
    .sort((a,b)=>(Number(a.style.zIndex)||0)-(Number(b.style.zIndex)||0));
}

function fotograma(doc,elemento) {
  const ancho=elemento.videoWidth||elemento.naturalWidth||elemento.width;
  const alto=elemento.videoHeight||elemento.naturalHeight||elemento.height;
  if(!ancho||!alto)return "";
  try {
    const c=doc.createElement("canvas"), k=Math.min(1,480/ancho,360/alto);
    c.width=Math.max(1,Math.round(ancho*k)); c.height=Math.max(1,Math.round(alto*k));
    c.getContext("2d").drawImage(elemento,0,0,c.width,c.height);
    return c.toDataURL("image/png");
  } catch { return ""; } // Respeta los límites de origen del navegador.
}

// Componer únicamente la interfaz visible a escala de miniatura. Nunca pasar
// atributos, enlaces, campos editables ni manejadores de la aplicación a la copia.
function pintarVentana(escena,ventana) {
  const doc=escena.ownerDocument, origen=escena.getBoundingClientRect();
  const k=escena.clientWidth/origen.width;
  if(!Number.isFinite(k))return null;
  let restantes=320;
  function pintar(el,base) {
    if(--restantes<0 || el.id==="xpw" ||
       el.matches("script,style,template,noscript,input,textarea,select,[contenteditable=true],[hidden],[data-private]"))return;
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height || r.right<=origen.left||r.left>=origen.right||r.bottom<=origen.top||r.top>=origen.bottom)return;
    const s=doc.defaultView.getComputedStyle(el);
    if(s.visibility==="hidden"||s.display==="none"||s.opacity==="0")return;
    const caja=doc.createElement("div");
    const px=x=>Math.round(x*k)+"px";
    Object.assign(caja.style,{
      position:"absolute",left:px(r.left-base.left),top:px(r.top-base.top),
      width:px(r.width),height:px(r.height),overflow:"hidden",
      backgroundColor:s.backgroundColor,color:s.color,opacity:s.opacity,
      boxShadow:s.boxShadow,borderRadius:s.borderRadius,font:s.font,
      lineHeight:s.lineHeight,textAlign:s.textAlign,whiteSpace:"nowrap"
    });
    if(s.backgroundImage?.includes("gradient(") && !/url|image-set/i.test(s.backgroundImage)) caja.style.backgroundImage=s.backgroundImage;
    if(el.matches("iframe,embed,object")) {
      caja.style.backgroundColor="#20232a";
      caja.style.color="#fff";
      caja.style.display="grid";caja.style.placeItems="center";
      caja.textContent=el.title?.slice(0,60)||"Contenido externo";
    } else if(el.matches("video,canvas,img")) {
      const datos=fotograma(doc,el);
      if(datos) {
        const im=doc.createElement("img");im.src=datos;
        Object.assign(im.style,{width:"100%",height:"100%",objectFit:s.objectFit});
        caja.append(im);
      } else if(el.matches("video")) caja.style.backgroundColor="black";
    } else if(el.matches("svg")) {
      const icono=capa(el);
      icono.style.width=icono.style.height="100%";
      caja.append(icono);
    } else {
      for(const hijo of el.childNodes) {
        if(restantes<=0)break;
        if(hijo.nodeType===1) {
          const pieza=pintar(hijo,r);
          if(pieza)caja.append(pieza);
        } else if(hijo.nodeType===3 && hijo.nodeValue.trim()) {
          // No reproducir mensajes ni documentos privados en la vista reducida.
          if(el.closest(".tb,.menubar,button,.btn,.x,.skin,.icon,[role=toolbar]"))
            caja.append(doc.createTextNode(hijo.nodeValue.slice(0,90)));
          else {
            const trazo=doc.createElement("div");
            Object.assign(trazo.style,{height:"2px",marginTop:"5px",backgroundColor:s.color,
              opacity:".42",width:Math.min(190,hijo.nodeValue.trim().length*5)+"px"});
            caja.append(trazo);
          }
        }
      }
    }
    return caja;
  }
  return pintar(ventana,origen);
}

export function capturarEscritorio(escena,ventanas=ventanasVisibles(escena)) {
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
    if(logo) {
      const dibujo=capa(logo);
      if(fondo.classList.contains("fondo-expandido")) dibujo.style.width="92%";
      pared.append(dibujo);
    }
    if(fondo.classList.contains("fondo-mosaico") && /^url\(["']?data:image\//.test(fondo.style.backgroundImage)) {
      pared.style.backgroundImage=fondo.style.backgroundImage;
      pared.style.backgroundRepeat="repeat"; pared.style.backgroundSize=fondo.style.backgroundSize;
      pared.replaceChildren();
    }
    if(imagen?.complete && imagen.naturalWidth) {
      // Reducir el fondo ya cargado en memoria. Si es externo sin CORS,
      // el navegador impide leerlo y se mantiene el color del escritorio.
      try {
        const c=doc.createElement("canvas"), k=Math.min(1,640/imagen.naturalWidth);
        c.width=imagen.naturalWidth*k;c.height=imagen.naturalHeight*k;
        c.getContext("2d").drawImage(imagen,0,0,c.width,c.height);
        const im=doc.createElement("img");im.src=c.toDataURL();
        if(fondo.classList.contains("fondo-mosaico")) {
          pared.style.backgroundImage="url("+im.src+")";
          pared.style.backgroundSize=imagen.naturalWidth+"px auto";
        } else {
          if(fondo.classList.contains("fondo-expandido"))im.style.objectFit="fill";
          if(fondo.classList.contains("fondo-centrado")){
            im.style.width=imagen.naturalWidth+"px";im.style.height=imagen.naturalHeight+"px";
          }
          pared.append(im);
        }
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
  for(const ventana of ventanas) {
    const capaApp=pintarVentana(escena,ventana);
    if(capaApp)raiz.append(capaApp);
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
  let ultima="", habiaVentanas=false;
  return ()=>{
    if(doc.hidden||!caja.isConnected)return;
    const ventanas=ventanasVisibles(escena);
    const fondo=escena.querySelector("#wall"), foto=escena.querySelector("#wall img");
    const firma=[revision,escena.clientWidth,escena.clientHeight,escena.className,
      ...Array.from(escena.querySelectorAll("#desk > .icon"),el=>[el.className,el.offsetLeft,el.offsetTop,el.textContent].join("|")),
      fondo?.className,fondo?.style.cssText,foto?.currentSrc,foto?.naturalWidth,
      doc.defaultView.getComputedStyle(escena).backgroundColor,
      escena.querySelector("#taskbar")?.textContent,escena.querySelector("#tasks .on")?.textContent].join(";");
    if(firma===ultima && !ventanas.length && !habiaVentanas)return;
    const svg=capturarEscritorio(escena,ventanas);
    habiaVentanas=ventanas.length>0;
    if(!svg)return;
    ultima=firma;
    const url="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
    if(img.src!==url)img.src=url;
  };
}
