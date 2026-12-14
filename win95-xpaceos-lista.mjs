/** #IoT · selección de Stock a 13/12/2026, solo vídeos con etiqueta musical, más reciente primero. */
export const IOT=[
  {
    "id": "1797023598944-0gaf0t",
    "titulo": "The Best Songs Of 1988 #1988 #music #80smusic",
    "bytes": 26758147
  },
  {
    "id": "1796562059877-6mpula",
    "titulo": "La canción de Mavis y Johnny Zing | Hotel Transylvania | Clip en Español",
    "bytes": 8970428
  },
  {
    "id": "1795901191307-j6fzp0",
    "titulo": "Lenny Kravitz · Mr. Cab Driver (Remastered)",
    "bytes": 2583842
  },
  {
    "id": "1795552365521-i0vqii",
    "titulo": "BEST SONGS OF 1993",
    "bytes": 38895302
  },
  {
    "id": "1795546654121-p9gs3r",
    "titulo": "THE 10 BEST SONGS OF 1995 😳 #throwbacksongs #90smusic #music",
    "bytes": 4736359
  }
];
const cacheId="xpaceos-iot-musica-20261213";
const recurso=x=>"https://stock.admira.store/stock/"+x.id+"/asset.mp4";
const clave=x=>recurso(x)+"?v="+x.bytes;
// Cambio de pieza para esta sesión. El reloj original y el orden del catálogo se conservan.
export function avancePieza(lista,indice,ahora) {
  if(!Number.isInteger(indice)||indice<0||indice>=lista?.length||!turno(lista,ahora))return 0;
  const ciclo=lista.reduce((s,x)=>s+x.ms,0);
  const comienzo=lista.slice(0,indice).reduce((s,x)=>s+x.ms,0);
  return (comienzo+ciclo-Math.floor(ahora)%ciclo)%ciclo;
}
export function turno(lista,ahora) {
  if(!lista?.length || lista.some(x=>!Number.isFinite(x.ms)||x.ms<=0))return null;
  let posicion=ahora%lista.reduce((s,x)=>s+x.ms,0);
  for(const [i,x] of lista.entries()) {
    if(posicion<x.ms) return {estado:"emitiendo",titulo:(i+1)+"/"+lista.length+" · "+x.titulo,
      playlist:"#IoT",total:lista.length,pieza:{id:x.id,tipo:"video",segundos:posicion/1000}};
    posicion-=x.ms;
  }
}
function medir(x) {
  return new Promise(resolve=>{
    const m=document.createElement("video");
    const fin=()=>{
      const ms=Math.round(m.duration*1000);
      clearTimeout(timer);
      m.onloadedmetadata=m.onerror=null;
      if(m.src?.startsWith("blob:"))URL.revokeObjectURL(m.src);
      m.removeAttribute("src");m.load();
      resolve({...x,ms});
    };
    const timer=setTimeout(fin,14000);
    m.onloadedmetadata=m.onerror=fin;
    m.muted=true;m.preload="metadata";
    copia(x.id).then(url=>{if(m.onloadedmetadata)m.src=url||recurso(x);else if(url)URL.revokeObjectURL(url);});
  });
}
export async function leerCopias(v){
  try {
    const cache=await caches.open(cacheId);
    const ok=await Promise.all(IOT.map(async x=>!!await cache.match(clave(x))));
    v.guardados=ok.filter(Boolean).length;
    return cache;
  }catch{v.guardados=null;return null;}
}
export async function descargar(v,actualizar) {
  if(v.descargando)return;
  const control=v.descargando=new AbortController();
  const cache=await leerCopias(v);
  try {
    if(!cache)return;
    for(const x of IOT){
      if(control.signal.aborted)break;
      if(await cache.match(clave(x)))continue;
      try{
        let r=await fetch(clave(x),{credentials:"omit",signal:control.signal}).catch(()=>null);
        if(r?.status!==200)r=await fetch("/api/win95/salidas-iot?id="+x.id,{credentials:"same-origin",signal:control.signal});
        if(r.status!==200)continue;
        const b=await r.blob();
        if(b.size!==x.bytes||!b.type.startsWith("video/"))continue;
        await cache.put(clave(x),new Response(b, {headers:{"Content-Type":b.type}}));
        await leerCopias(v);actualizar();
      }catch{ /* Cada pieza tiene un resultado independiente. */ }
    }
  }finally{v.descargando=null;actualizar();}
}
export async function copia(id){
  const x=IOT.find(p=>p.id===id);
  if(!x)return null;
  try{
    const r=await (await caches.open(cacheId)).match(clave(x));
    if(r){const b=await r.blob();if(b.size===x.bytes)return URL.createObjectURL(b);}
  }catch{}
  return null;
}
export function pararLista(v) {
  clearTimeout(v.relojIoT); v.relojIoT=null;
  v.descargando?.abort();
  v.sesionIoT=null;
}
export async function usarLista(v,actualizar) {
  if(v.sesionIoT)return;
  const sesion=v.sesionIoT={};
  const tick=()=>{
    if(v.sesionIoT!==sesion||!v.cuerpo.isConnected)return;
    const dato=turno(v.lista,Date.now()+(v.desfase||0)+(v.avance||0));
    if(dato && !document.hidden){
      v.senalIoT={...dato,muestra:performance.now()};
      v.datos={...v.datos,iot:v.senalIoT};
      actualizar();
    }
    v.relojIoT=setTimeout(tick,document.hidden?1000:350);
  };
  if(!v.lista){
    const [lista]=await Promise.all([Promise.all(IOT.map(medir)),leerCopias(v)]);
    if(v.sesionIoT!==sesion)return;
    if(!turno(lista,Date.now())){
      v.errorLista="No se ha podido leer la duración de los cinco vídeos. Reintentando…";
      actualizar();
      v.relojIoT=setTimeout(()=>{if(v.sesionIoT===sesion){v.sesionIoT=null;usarLista(v,actualizar);}},10000);
      return;
    }
    v.lista=lista;
  }
  v.errorLista="";tick();
}

export function claveSalida(storage,id) {
  const key="xo-salida-web-1-"+id;
  try{
    let valor=storage.getItem(key);
    if(!/^[a-f0-9]{32}$/.test(valor||"")){
      valor=crypto.randomUUID().replaceAll("-","");
      storage.setItem(key,valor);
    }
    return valor;
  }catch{return "";}
}
export async function acuses(body){
  try{
    const r=await fetch("/api/win95/salidas-iot",{method:"POST",headers:{"Content-Type":"application/json"},
      credentials:"same-origin",cache:"no-store",body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
    return r.ok?await r.json():null;
  }catch{return null;}
}
