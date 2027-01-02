import { cajaTotal,huella,canal } from "./win95-xpaceos-lib.mjs?v=20261214-iot8";
import { colores } from "./win95-xpaceos-taza.mjs?v=20261214-iot8";
import { fuentesStock } from "./win95-xpaceos-live.mjs?v=20261218-protector2";

const api="/api/win95/proyeccion-iot";
const PANTALLAS_MURO={
  "iphone-14-pro-max-macstudio":"iphone14",
  "iphone-duo-fisico":"iphone-duo",
  "samsung-fold":"samsung-galaxy-fold-8-mupi",
  "iphone-pro-max":"iphone-pro-max",
};
const STOCK_URL_OK=/^https:\/\/(?:stock|api)\.admira\.store\/stock\/[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]+$/;

async function enviar(v,datos){
  try {
    const r=await (v.ctx?.fetch||fetch)(api,{method:"POST",credentials:"same-origin",cache:"no-store",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(datos),
      keepalive:!!datos.fin,signal:AbortSignal.timeout(8500)});
    return await r.json();
  }catch{return null;}
}

export function escena(v) {
  const els=v.disp.elementos;
  const fold=els.find(e=>canal(e.gemelo)==="samsung-fold");
  if(!fold)return null;
  const plano=cajaTotal(els),{w,h}=huella(fold);
  return {modo:v.modo,avance:v.avance||0,plano:[plano.w,plano.h],zona:[fold.x-plano.x,fold.y-plano.y,w,h],tiempos:v.lista.map(x=>x.ms)};
}

function mediaMuro(v) {
  if(v.fuente==="iot"){
    if(!Array.isArray(v.lista)||!v.lista.length)return null;
    return {
      kind:"iot",
      lista:v.lista.map(x=>x.id),
      tiempos:v.lista.map(x=>Math.round(x.ms)),
      avance:Math.round(v.avance||0),
    };
  }
  const s=v.datos?.[v.fuente];
  const fuentes=fuentesStock(s?.pieza).filter(([,url])=>STOCK_URL_OK.test(url));
  if(!fuentes.length)return null;
  const [tipo,url]=fuentes[0];
  const seg=Number.isFinite(s?.pieza?.segundos)&&s.pieza.segundos>=0?s.pieza.segundos:0;
  return {
    kind:"single",
    type:tipo==="img"?"image":"video",
    url,
    titulo:s?.titulo||s?.pieza?.titulo||"",
    startedAt:Math.round(Date.now()+(v.desfase||0)-seg*1000),
  };
}

export function escenaMuro(v) {
  if(!v||!["sincro","extendido"].includes(v.modo))return null;
  const els=v.disp?.elementos;
  if(!Array.isArray(els)||!els.length)return null;
  const plano=cajaTotal(els);
  const pw=Math.round(plano.w),ph=Math.round(plano.h);
  if(!(pw>0&&ph>0))return null;
  const zonas={};
  for(const e of els){
    const screen=PANTALLAS_MURO[canal(e.gemelo)];
    if(!screen||zonas[screen])continue;
    const {w,h}=huella(e);
    const rw=Math.round(w),rh=Math.round(h);
    if(!(rw>0&&rh>0))continue;
    const rot=((Number(e.rot??e.giro??e.rotacion)||0)%360+360)%360;
    zonas[screen]=[Math.round(e.x-plano.x),Math.round(e.y-plano.y),rw,rh,rot];
  }
  // fold-carlos-pruebas es otro nombre del Fold 8: misma zona en Sincro y Extendido.
  if(zonas["samsung-galaxy-fold-8-mupi"])zonas["fold-carlos-pruebas"]=[...zonas["samsung-galaxy-fold-8-mupi"]];
  if(!Object.keys(zonas).length)return null;
  const media=mediaMuro(v);
  if(!media)return null;
  return {muro:true,modo:v.modo,plano:[pw,ph],zonas,media,ttlMs:90000};
}

export function finalizar(v){
  const p=v.proyeccion;
  if(!p)return;
  v.proyeccion=null;
  if(p.salida)enviar(v,{salida:p.salida,fin:true});
  if(p.muroActivo||p.firmaMuro)enviar(v,{muro:true,modo:"individual",fin:true});
}

export function enlaceFold(v) {
  return v?.proyeccion?.lista && v.proyeccion.salida ?
    location.origin+api+"#"+v.proyeccion.salida : "";
}

// Reintento explícito desde la fila. El botón conserva el recorte, el reloj
// y la pieza actuales, incluso si la sesión del servidor ha caducado.
export async function reabrirFold(v) {
  const p=v.proyeccion;
  if(!p?.salida || !p.lista || !v.lista?.length || !v.modo || v.fuente!=="iot")
    throw Error("Espera a que se prepare la salida #IoT.");
  const cfg=escena(v);
  if(!cfg)throw Error("El Fold ya no está en el plano.");
  const r=await enviar(v,{...cfg,salida:p.salida,iniciar:true,reabrir:true});
  if(!r?.ok)throw Error("No se pudo reabrir la salida #IoT.");
  if(v.proyeccion===p)p.proxima=0;
  return {usb:true};
}

async function proyectarMuro(v,p,cfg,firma,t){
  p.peticionMuro=true;
  const r=await enviar(v,cfg);
  p.peticionMuro=false;
  if(v.proyeccion!==p)return;
  if(r?.ok){
    p.muroActivo=true;
    p.firmaMuro=firma;
    p.renovadoMuro=t;
    const n=Object.keys(cfg.zonas).length;
    p.muro="Muro admira.tv · "+n+" teléfono"+(n===1?"":"s");
  }else{
    p.muro="Muro admira.tv · sin respuesta";
    p.proximaMuro=t+5000;
  }
}

async function proyectar(v,p,cfg,t){
  p.peticion=true;
  const firma=JSON.stringify(cfg);
  if(!p.salida)p.salida=crypto.randomUUID().replaceAll("-","");
  const cambio=firma!==p.firma||!p.lista||t-p.renovada>45000;
  const r=await enviar(v,cambio?{...cfg,salida:p.salida,iniciar:!p.lista}:{consulta:true,salida:p.salida});
  p.peticion=false;
  if(v.proyeccion!==p)return;
  if((v.avance||0)!==cfg.avance||v.modo!==cfg.modo){p.proxima=0;return;}
  if(!r?.ok){ p.fold="Fold · sin respuesta";p.senal=null;return; }
  if(cambio){
    p.lista=true;p.firma=firma;p.renovada=t;
    if(!p.senal||p.senal.modo!==cfg.modo||(p.senal.avance||0)!==cfg.avance){p.senal=null;p.fold="Fold · esperando salida";}
    return;
  }
  p.senal=r.senal && r.senal.modo===cfg.modo && (r.senal.avance||0)===cfg.avance ? r.senal:null;
  p.fold=p.senal?.pieza===v.senalIoT?.pieza?.id && p.senal?"Fold · pieza confirmada":
    p.senal?"Fold · otra pieza":"Fold · sin confirmar";
}

async function enviarTaza(v,p,pieza,clave) {
  const modo=v.modo;
  p.enviando=true;p.taza="Taza · preparando";
  const cuadros=[];
  if(modo==="extendido"){
    // Muestrear la misma tesela ya recortada que se ve en Win95.
    const lienzo=document.createElement("canvas");lienzo.width=32;lienzo.height=16;
    try{
      const ctx=lienzo.getContext("2d",{willReadFrequently:true});
      for(let i=0;i<6;i++) {
        const c=v.mural?.salas.find(s=>s.id==="taza")?.canvas;
        if(!c||c.hidden||v.modo!==modo||v.senalIoT?.pieza?.id!==pieza||v.proyeccion!==p)throw Error();
        ctx.drawImage(c,0,0,32,16);
        cuadros.push(Array.from(colores(ctx.getImageData(0,0,32,16).data)));
        if(i!==5)await new Promise(r=>setTimeout(r,150));
      }
    }catch{p.taza="Taza · sin fotograma";p.enviando=false;return;}
  }
  const r=await enviar(v,{taza:true,pieza,modo,cuadros});
  p.enviando=false;
  if(v.proyeccion!==p||modo!==v.modo)return;
  if(r?.publicado)p.enviado=clave;
  p.gifEnCola=r?.encolado?r.ts:null;
  p.taza=r?.encolado?"Taza · en cola, sin acuse":r?.publicado?"Taza · GIF publicado, sin puente":
    r?.protegida?"Taza · otro proyecto":"Taza · envío no confirmado";
}

function pintarAviso(v,p){
  const aviso=v.cuerpo?.querySelector?.(".xo-emision-fisica");
  const texto=[p.muro,p.fold,avisoTaza(p,v.datos?.taza)].filter(Boolean).join("   ·   ");
  if(aviso && texto && aviso.textContent!==texto)aviso.textContent=texto;
}

// Sincroniza el muro de admira.tv desde cualquier ordenador al activar Sincro
// o Extendido. El puente físico del Fold y la Taza sigue reservado al Mac Studio en #IoT.
export function distribuir(v) {
  const p=v.proyeccion;
  if(!p||!v.modo)return;
  const t=Date.now();
  const muroCfg=escenaMuro(v);
  if(muroCfg){
    const firmaObj=muroCfg.media.kind==="single"
      ? {...muroCfg,media:{...muroCfg.media,startedAt:Math.round((muroCfg.media.startedAt||0)/3000)}}
      : muroCfg;
    const firma=JSON.stringify(firmaObj);
    const renovar=firma!==p.firmaMuro||!p.muroActivo||t-(p.renovadoMuro||0)>35000;
    if(renovar&&!p.peticionMuro&&(!p.proximaMuro||t>=p.proximaMuro)){
      p.proximaMuro=t+1500;
      proyectarMuro(v,p,muroCfg,firma,t);
    }
  } else if(p.muroActivo||p.firmaMuro){
    p.muroActivo=false;p.firmaMuro=null;p.muro="";
    enviar(v,{muro:true,modo:"individual",fin:true});
  }

  const pieza=v.senalIoT?.pieza?.id;
  if(v.ctx?.macStudio && v.fuente==="iot" && pieza && v.lista){
    if(p.senal && t+(v.desfase||0)-p.senal.ts>15000){p.senal=null;p.fold="Fold · sin confirmar";}
    if(p.senal)p.fold=p.senal.pieza===pieza?"Fold · pieza confirmada":"Fold · cambiando pieza";
    const cfg=escena(v);
    if(cfg&&!p.peticion&&(!p.proxima||t>=p.proxima)){
      p.proxima=t+4000;proyectar(v,p,cfg,t);
    } else if(!cfg&&p.salida) {
      enviar(v,{salida:p.salida,fin:true});
      p.fold="";p.salida=null;p.lista=false;p.senal=null;
    }
    if(v.disp.elementos.some(e=>e.gemelo==="taza")){
      const clave=v.modo+":"+pieza+(v.modo==="extendido"?":"+Math.floor(t/15000):"");
      if(!p.enviando&&clave!==p.enviado&&(!p.intento||t-p.intento>6000)) {
        p.intento=t;enviarTaza(v,p,pieza,clave);
      }
    }else {p.taza="";p.enviado=null;}
  }
  pintarAviso(v,p);
}

export function avisoTaza(p,taza) {
  if(p.taza && !p.enviando && p.gifEnCola && p.gifEnCola===taza?.pieza?.revision && taza.falloTaza===11303)
    return "Taza · envío rechazado, sin conexión (11303)";
  return p.taza;
}
