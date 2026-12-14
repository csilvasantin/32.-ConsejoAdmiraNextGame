/** Pantalla con una autorización temporal exclusiva de la lista #IoT.
 * No usa cookies de operador ni recibe órdenes, rutas o HTML de los equipos. */
export const receptor=String.raw`function receptor() {
  const video=document.querySelector("video"), mensaje=document.querySelector("p");
  const clave=location.hash.slice(1);
  let pieza="",config,desfase=0,ultimo=0,intento=0;
  function cuadro() {
    if(!config || document.hidden)return;
    const tiempos=config.tiempos;
    let ms=(Date.now()+desfase)%tiempos.reduce((a,b)=>a+b,0),i=0;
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
    const extendido=config.modo==="extendido",W=extendido?w:a,H=extendido?h:b;
    const k=(extendido?Math.max:Math.min)(W/video.videoWidth,H/video.videoHeight);
    const ancho=video.videoWidth*k,alto=video.videoHeight*k;
    Object.assign(video.style,{width:100*ancho/a+"%",height:100*alto/b+"%",left:100*((W-ancho)/2-(extendido?x:0))/a+"%",top:100*((H-alto)/2-(extendido?y:0))/b+"%"});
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
        body:JSON.stringify({ver:clave,pieza:reproduciendo?pieza:null,segundos:ultimo,modo:config?.modo}),signal:AbortSignal.timeout(6000)});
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
