/** Todos los recortes de un fotograma parten del mismo plano (incluidas las coordenadas negativas). */
export function marco(modo, plano, pantalla, ancho, alto) {
  const zona = modo === "extendido" ? plano : pantalla;
  if (![zona.w,zona.h,pantalla.w,pantalla.h,ancho,alto].every(n=>Number.isFinite(n)&&n>0)) return null;
  const k = (modo === "extendido" ? Math.max : Math.min)(zona.w/ancho,zona.h/alto);
  return {x:zona.x-pantalla.x+(zona.w-ancho*k)/2,y:zona.y-pantalla.y+(zona.h-alto*k)/2,w:ancho*k,h:alto*k};
}

export function dibujar(lienzo, medio, modo, plano, pantalla, encajar=false) {
  const w = medio.videoWidth || medio.naturalWidth, h = medio.videoHeight || medio.naturalHeight;
  const r = marco(modo,plano,pantalla,w,h);
  if (!r) return false;
  const ctx=lienzo.getContext("2d",{alpha:false});
  if (!ctx) return false;
  const sx=lienzo.width/pantalla.w, sy=lienzo.height/pantalla.h;
  ctx.fillStyle="#000";
  ctx.fillRect(0,0,lienzo.width,lienzo.height);
  if (encajar && sx!==sy) {
    const k=Math.min(sx,sy), w=pantalla.w*k, h=pantalla.h*k;
    const x=(lienzo.width-w)/2, y=(lienzo.height-h)/2;
    ctx.save();
    try {
      ctx.beginPath();
      ctx.rect(x,y,w,h);
      ctx.clip();
      ctx.drawImage(medio,x+r.x*k,y+r.y*k,r.w*k,r.h*k);
    } finally { ctx.restore(); }
  } else ctx.drawImage(medio,r.x*sx,r.y*sy,r.w*sx,r.h*sy);
  return true;
}

export function pararMural(v) {
  const m=v.mural;
  if (!m) return;
  if (m.raf) cancelAnimationFrame(m.raf);
  for (const fila of m.salas) fila.caja.remove();
  v.mural=null;
}

export function pintarMural(v,fuente,salas,plano) {
  pararMural(v);
  if (!salas.length) return;
  const m=v.mural={salas,raf:0};
  let ultimo=-Infinity;
  function cuadro(ahora) {
    if (v.mural!==m || document.hidden || !v.cuerpo.isConnected) return;
    if (ahora-ultimo>=30) {
      ultimo=ahora;
      const medio=fuente?.media;
      const listo=medio && (medio.tagName==="VIDEO"? medio.readyState>=2 : medio.complete && medio.naturalWidth);
      for (const s of salas) {
        if (listo && dibujar(s.canvas,medio,v.modo,plano,s.rect)) {
          s.aviso.textContent="";
          s.canvas.hidden=false;
        } else {
          s.canvas.hidden=true;
          s.aviso.textContent=fuente?.aviso?.textContent || "Fuente sin señal";
        }
      }
    }
    m.raf=requestAnimationFrame(cuadro);
  }
  m.raf=requestAnimationFrame(cuadro);
}

/** Enlace reproducible en otra pantalla con sesión. Solo transporta geometría y canal, nunca cookies ni URLs de medios. */
export function enlaceSalida(origen,modo,fuente,plano,pantalla) {
  const url=new URL("/windows95/salida-xpaceos.html",origen);
  url.searchParams.set("modo",modo);
  url.searchParams.set("fuente",fuente);
  url.searchParams.set("plano",[plano.w,plano.h].join(","));
  url.searchParams.set("zona",[pantalla.x-plano.x,pantalla.y-plano.y,pantalla.w,pantalla.h].join(","));
  return url.href;
}

export function leerSalida(busqueda) {
  const q=new URLSearchParams(busqueda);
  const modo=q.get("modo"),fuente=q.get("fuente");
  if (!["sincro","extendido"].includes(modo)||!["win95","iot","samsung-fold","galaxy-z-fold5","iphone-duo-fisico","iphone-pro-max","iphone-14-pro-max-macstudio","apple-watch-ultra","galleon-100","taza","eink-sy11-ab"].includes(fuente)) return null;
  const [w,h]=String(q.get("plano")).split(",").map(Number);
  const [x,y,a,b]=String(q.get("zona")).split(",").map(Number);
  if(![x,y,a,b,w,h].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=500000) || !a || !b || x+a>w || y+b>h) return null;
  return {modo,fuente,plano:{x:0,y:0,w,h},rect:{x,y,w:a,h:b}};
}
