/** Pantalla con una autorización temporal exclusiva de la lista #IoT.
 * No usa cookies de operador ni recibe órdenes, rutas o HTML de los equipos. */
export const receptor=String.raw`function receptor() {
  const video=document.querySelector("video"), mensaje=document.querySelector("p"), zona=video.parentElement;
  const clave=location.hash.slice(1);
  let pieza="",config,desfase=0,ultimo=0,intento=0;
  function cuadro() {
    if(!config || document.hidden)return;
    const tiempos=config.tiempos;
    let ms=(Date.now()+desfase+(config.avance||0))%tiempos.reduce((a,b)=>a+b,0),i=0;
    while(ms>=tiempos[i])ms-=tiempos[i++];
    const actual=config.lista[i];
    if(pieza!==actual){
      pieza=actual;
      video.src="https://stock.admira.store/stock/"+actual+"/asset.mp4";
      video.muted=true;video.play().catch(()=>{});
      mensaje.textContent="Preparando #IoT…";
    }
    if(video.readyState<1)return;
    const [w,h]=config.plano,[x,y,a,b]=config.zona;
    // La zona útil de Chrome puede ser apaisada incluso con el Fold abierto.
    // En Sincro usamos todo el visor. En Extendido el recorte conserva la
    // proporción del plano, centrado y sin mostrar partes de la pantalla vecina.
    const extendido=config.modo==="extendido";
    const vw=globalThis.innerWidth||a,vh=globalThis.innerHeight||b;
    const escala=Math.min(vw/a,vh/b);
    const cw=extendido?a*escala:vw,ch=extendido?b*escala:vh;
    if(zona)Object.assign(zona.style,{left:(vw-cw)/2+"px",top:(vh-ch)/2+"px",width:cw+"px",height:ch+"px"});
    const W=extendido?w:cw,H=extendido?h:ch;
    const A=extendido?a:cw,B=extendido?b:ch;
    const k=(extendido?Math.max:Math.min)(W/video.videoWidth,H/video.videoHeight);
    const ancho=video.videoWidth*k,alto=video.videoHeight*k;
    Object.assign(video.style,{width:100*ancho/A+"%",height:100*alto/B+"%",left:100*((W-ancho)/2-(extendido?x:0))/A+"%",top:100*((H-alto)/2-(extendido?y:0))/B+"%"});
    if(!video.seeking && Math.abs(video.currentTime-ms/1000)>.4) video.currentTime=ms/1000;
    if(video.paused){video.play().catch(()=>{mensaje.textContent="Toca para reproducir"});}
    else if(video.readyState>=2)mensaje.textContent="";
  }
  async function consultar() {
    try {
      const t=Date.now();
      const reproduciendo=pieza && !video.paused && video.readyState>=2 && !video.seeking && !document.hidden &&
        video.currentTime!==ultimo;
      ultimo=video.currentTime;
      const r=await fetch(location.pathname,{method:"POST",credentials:"omit",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ver:clave,pieza:reproduciendo?pieza:null,segundos:ultimo,modo:config?.modo,avance:config?.avance||0}),signal:AbortSignal.timeout(6000)});
      if(r.status===403||r.status===410){
        config=null;video.pause();video.removeAttribute("src");video.load();mensaje.textContent="Salida finalizada";return;
      }
      if(!r.ok)throw Error();
      const dato=await r.json();desfase=dato.ahora-(Date.now()+t)/2;
      config=dato;intento=0;cuadro();
    }catch{if(++intento>=5){config=null;video.pause();mensaje.textContent="Reconectando con XpaceOS…";}}
    setTimeout(consultar,3500);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)video.pause();else cuadro();});
  document.addEventListener("click",()=>{video.play().catch(()=>{});document.documentElement.requestFullscreen?.().catch(()=>{});});
  setInterval(cuadro,250);
  if(/^[a-f0-9]{32}$/.test(clave))consultar();
  else mensaje.textContent="Abre el enlace de salida desde XpaceOS";
}`;
