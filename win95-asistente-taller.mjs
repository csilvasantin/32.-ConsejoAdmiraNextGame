import { pedirDiseno } from './win95-asistente-diseno.mjs';
import { montarEscena } from './win95-asistente-escena.mjs';
let turno = 0, cancelar = () => {};
const borradores = new Map();
export async function mostrarTaller(id) {
  const ventana = document.querySelector('#asistf');
  if (!ventana) return;
  cancelar();
  const actual = ++turno;
  document.querySelector('#asistTaller')?.remove();
  if (id !== 'creativo' && id !== 'admirito') return;
  if (!document.querySelector('#asistTallerEstilo')) {
    const estilo = document.createElement('style'); estilo.id = 'asistTallerEstilo';
    estilo.textContent = `
      #asistf:has(#asistTaller) .body{overflow-y:auto;min-width:0}
      #asistf:has(#asistTaller) .asist-cara{height:100px;flex-shrink:0}
      #asistTaller{flex:none;min-width:0;border:2px inset #eee;background:#fff;margin:0 0 5px;color:#111;font:11px Tahoma,sans-serif}
      #asistTaller header{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 5px;background:#dfdfdf;flex-wrap:wrap}
      #asistTaller form{display:flex;flex-wrap:wrap;gap:4px;padding:5px;background:#dfdfdf}
      #asistTaller label{flex:1 0 100%;font-weight:bold}
      #asistTaller input{flex:1 1 160px;min-width:0;font:12px Tahoma;padding:4px;border:2px inset #ddd}
      #asistTaller button,#asistTaller a{font:11px Tahoma,sans-serif}
      #asistTaller .lienzo{min-height:90px;height:clamp(90px,18vh,260px);display:grid;place-items:center;overflow:hidden;background:linear-gradient(90deg,#eee 1px,transparent 1px),linear-gradient(#eee 1px,transparent 1px),#fff;background-size:12px 12px}
      #asistTaller svg{width:90%;height:90%;max-height:100%;overflow:hidden}
      #asistTaller footer{padding:3px 5px;min-height:14px}
      #asistTaller .pasos{display:flex;gap:5px;padding:12px 6px;flex-wrap:wrap}
      #asistTaller .pasos span{border:1px solid #888;padding:5px;background:#ffffe1}
      #asistf.max #asistTaller .lienzo{height:clamp(120px,32vh,480px)}
    `;
    document.head.append(estilo);
  }
  const panel = document.createElement('section'); panel.id = 'asistTaller';
  panel.setAttribute('aria-label', id === 'creativo' ? 'Taller de diseño de Creativito' : 'Demo de Admirito');
  panel.innerHTML = '<header><b></b><button type="button" class="btn">Repetir</button></header><div class="lienzo"></div><footer role="status" aria-live="polite"></footer>';
  document.querySelector('#asistGlobo').after(panel);
  const titulo = panel.querySelector('b'), lienzo = panel.querySelector('.lienzo'), estado = panel.querySelector('footer'), repetir = panel.querySelector('button');
  let animaciones=[], controller, urlDescarga, escena;
  const vigente = () => turno === actual && panel.isConnected;
  cancelar = () => { escena?.destruir(); controller?.abort(); animaciones.forEach(a => a.cancel()); if(urlDescarga) URL.revokeObjectURL(urlDescarga); };
  if (id === 'admirito') {
    titulo.textContent = 'Admirito · así te acompaño';
    repetir.onclick = () => {
      animaciones.forEach(a=>a.cancel()); lienzo.replaceChildren();
      const pasos=document.createElement('div'); pasos.className='pasos';
      ['1. Te escucho','2. Te oriento','3. Abrimos una demo'].forEach((t,i)=>{
        const paso=document.createElement('span'); paso.textContent=t; pasos.append(paso);
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches) animaciones.push(paso.animate([{opacity:0},{opacity:1}],{duration:400,delay:i*600,fill:'both'}));
      });
      lienzo.append(pasos); estado.textContent='Elige una demo en la fila inferior y pulsa ▶ para probarla.';
    };
    repetir.click(); return;
  }
  titulo.textContent='Creativito · Walt Disney · Leyendas';
  escena=montarEscena(document.querySelector('#asistCara')||document.querySelector('#asistf .asist-cara'),lienzo);
  const form=document.createElement('form');
  form.innerHTML='<label for="asistEncargo">Misión · ¿qué quieres diseñar?</label><input id="asistEncargo" name="encargo" maxlength="800" required autocomplete="off"><button type="submit" class="btn">Diseñar</button><button type="button" class="btn cancelar-espera" hidden title="Cancelar la espera y conservar el encargo">Cancelar espera</button>';
  panel.querySelector('header').after(form);
  const entrada=form.querySelector('input'), enviar=form.querySelector('button'), parar=form.querySelector('.cancelar-espera');
  parar.onclick=()=>{controller?.abort();escena.fallo();estado.textContent='Espera cancelada. Puedes cambiar el encargo o volver a intentarlo.';};
  entrada.value=borradores.get(id)||'Dibuja el logo de Admira';
  entrada.addEventListener('input',()=>borradores.set(id,entrada.value));
  const descargar=document.createElement('a'); descargar.textContent='Guardar SVG'; descargar.hidden=true; panel.querySelector('header').append(descargar);
  const ns='http://www.w3.org/2000/svg';
  const nuevoSvg = (viewBox, nombre) => {
    const svg=document.createElementNS(ns,'svg'); svg.setAttribute('viewBox',viewBox); svg.setAttribute('xmlns',ns); svg.setAttribute('role','img'); svg.setAttribute('aria-label',nombre); return svg;
  };
  function animar(svg, mensaje, encargo) {
    animaciones.forEach(a=>a.cancel()); lienzo.replaceChildren(svg);
    if(urlDescarga) URL.revokeObjectURL(urlDescarga);
    urlDescarga=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    descargar.href=urlDescarga; descargar.download='creativito-diseno.svg'; descargar.hidden=false;
    estado.textContent='Dibujando: '+encargo; // no el campo: pudo cambiar durante la espera
    escena.dibujar(svg,()=>{if(vigente()) estado.textContent=mensaje;});
  }
  async function disenar() {
    const encargo=entrada.value.trim(); if(!encargo){ entrada.reportValidity(); return; }
    controller?.abort(); controller=new AbortController(); const solicitud=controller;
    const limiteEspera=setTimeout(()=>solicitud.abort(new DOMException('El diseño ha tardado demasiado. Puedes reintentar sin perder el encargo.','TimeoutError')),185000);
    escena.pensar();
    lienzo.replaceChildren(); descargar.hidden=true;
    if(urlDescarga){URL.revokeObjectURL(urlDescarga);urlDescarga=null;}
    borradores.set(id,encargo); enviar.disabled=true; repetir.disabled=true; parar.hidden=false; panel.setAttribute('aria-busy','true'); estado.textContent='Creativito está pensando en tu encargo…';
    try {
      let svg, mensaje;
      if (/^(?:dibuja(?:r)?\s+)?(?:el\s+)?logo\s+de\s+admira[.!]?$/i.test(encargo)) {
        const r=await fetch('/admira-logo-retro.svg',{signal:solicitud.signal}); if(!r.ok) throw Error('No se pudo cargar el logo de Admira. Puedes reintentar.');
        const original=new DOMParser().parseFromString(await r.text(),'image/svg+xml').documentElement;
        if(original.localName!=='svg') throw Error('El logo no se pudo leer.');
        svg=nuevoSvg(original.getAttribute('viewBox'),'Logo de Admira');
        for(const rect of original.querySelectorAll('rect')) {
          const p=document.createElementNS(ns,'rect'); for(const a of ['x','y','width','height']) p.setAttribute(a,rect.getAttribute(a)); p.setAttribute('fill',original.getAttribute('fill')||'#689840'); svg.append(p);
        }
        mensaje='Logo de Admira · demo local, sin encargo al consejero.';
      } else if (/^(?:dibuja(?:r)?\s+)?(?:el\s+)?logo\s+de\s+nike[.!]?$/i.test(encargo)) {
        svg=nuevoSvg('0 0 600 240','Boceto del símbolo de Nike');
        const trazo=document.createElementNS(ns,'path');
        trazo.setAttribute('d','M 112 74 C 78 114 66 151 92 166 C 110 177 132 170 158 159 L 510 36 L 168 124 C 135 132 113 128 112 111 C 110 101 111 88 112 74 Z');
        trazo.setAttribute('fill','#111111'); svg.append(trazo);
        mensaje='Nike · demo local, sin encargo al consejero; no es un archivo oficial. Puedes ajustar el encargo.';
      } else {
        const dibujo=await pedirDiseno(encargo,{signal:solicitud.signal,onEstado:t=>{if(vigente()&&controller===solicitud) estado.textContent='Walt Disney · encargo #'+(t.encargo||'sin confirmar')+' · '+({pending:'esperando acuse',ack:'recibido',in_progress:'diseñando',done:'dibujo recibido'}[t.estado]||t.estado);}});
        svg=nuevoSvg('0 0 600 240',dibujo.titulo);
        for(const pieza of dibujo.piezas) {
          const p=document.createElementNS(ns,pieza.tipo);
          for(const [k,v] of Object.entries(pieza)) if(k==='texto') p.textContent=v; else if(k!=='tipo') p.setAttribute(k,String(v));
          if(pieza.tipo==='text') p.setAttribute('font-family','Arial, sans-serif'); svg.append(p);
        }
        mensaje=dibujo.titulo+' · encargo #'+dibujo.encargo+' a Walt Disney · boceto vectorial. Puedes ajustar el encargo y volver a diseñar.';
      }
      if(vigente()&&controller===solicitud) animar(svg,mensaje,encargo);
    } catch(e) { if(vigente()&&controller===solicitud&&e.name!=='AbortError'){escena.fallo();estado.textContent=e.message;} }
    finally { clearTimeout(limiteEspera); if(vigente()&&controller===solicitud){enviar.disabled=false;repetir.disabled=false;parar.hidden=true;panel.removeAttribute('aria-busy');} }
  }
  form.onsubmit=e=>{e.preventDefault();disenar();}; repetir.onclick=disenar;
  // Abrir el taller no genera encargos nuevos ni consume IA automáticamente.
  const guardado=entrada.value;
  if(guardado==='Dibuja el logo de Admira') disenar();
  else estado.textContent='Tu misión está guardada. Pulsa Diseñar para ejecutarla.';
}
