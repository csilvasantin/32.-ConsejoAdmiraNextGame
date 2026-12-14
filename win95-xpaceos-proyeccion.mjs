import { cajaTotal,huella,canal } from "./win95-xpaceos-lib.mjs?v=20261214-iot8";
import { colores } from "./win95-xpaceos-taza.mjs?v=20261214-iot8";

const api="/api/win95/proyeccion-iot";
async function enviar(v,datos){
  try {
    const r=await (v.ctx.fetch||fetch)(api,{method:"POST",credentials:"same-origin",cache:"no-store",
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

export function finalizar(v){
  const p=v.proyeccion;
  if(!p)return;
  v.proyeccion=null;
  if(p.salida)enviar(v,{salida:p.salida,fin:true});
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

// Solo se arma al pulsar un modo en el Mac Studio. Abrir la página o
// recibir un latido no puede iniciar la emisión en otro dispositivo.
export function distribuir(v) {
  const p=v.proyeccion;
  const pieza=v.senalIoT?.pieza?.id;
  if(!p||!pieza||!v.lista||!v.modo||v.fuente!=="iot")return;
  const t=Date.now();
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
  const aviso=v.cuerpo.querySelector(".xo-emision-fisica");
  const texto=[p.fold,avisoTaza(p,v.datos?.taza)].filter(Boolean).join("   ·   ");
  if(aviso && aviso.textContent!==texto)aviso.textContent=texto;
}

export function avisoTaza(p,taza) {
  if(p.taza && !p.enviando && p.gifEnCola && p.gifEnCola===taza?.pieza?.revision && taza.falloTaza===11303)
    return "Taza · envío rechazado, sin conexión (11303)";
  return p.taza;
}
