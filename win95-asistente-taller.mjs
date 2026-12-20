// Demostración local de capacidades: usa el logo vectorial de Admira que ya incluye el escritorio.
let turno = 0;
export async function mostrarTaller(id) {
  const ventana = document.querySelector('#asistf');
  if (!ventana) return;
  const actual = ++turno;
  document.querySelector('#asistTaller')?.remove();
  if (id !== 'creativo' && id !== 'admirito') return;
  if (!document.querySelector('#asistTallerEstilo')) {
    const estilo = document.createElement('style');
    estilo.id = 'asistTallerEstilo';
    estilo.textContent = `
      #asistf:has(#asistTaller) .body{overflow-y:auto}
      #asistf:has(#asistTaller) .asist-cara{height:100px}
      #asistTaller{flex:none;border:2px inset #eee;background:#fff;margin:0 0 5px;color:#111;font:11px Tahoma,sans-serif}
      #asistTaller header{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 5px;background:#dfdfdf}
      #asistTaller button{font:11px Tahoma,sans-serif}
      #asistTaller .lienzo{height:76px;display:grid;place-items:center;overflow:hidden;background:linear-gradient(90deg,#eee 1px,transparent 1px),linear-gradient(#eee 1px,transparent 1px),#fff;background-size:12px 12px}
      #asistTaller svg{width:80%;height:58px;overflow:visible}
      #asistTaller footer{padding:3px 5px;min-height:14px}
      #asistTaller .pasos{display:flex;gap:5px;padding:12px 6px;flex-wrap:wrap}
      #asistTaller .pasos span{border:1px solid #888;padding:5px;background:#ffffe1}
    `;
    document.head.append(estilo);
  }
  const panel = document.createElement('section');
  panel.id = 'asistTaller';
  panel.setAttribute('aria-label', id === 'creativo' ? 'Demo de diseño de Creativito' : 'Demo de Admirito');
  panel.innerHTML = '<header><b></b><button type="button" class="btn">Repetir</button></header><div class="lienzo"></div><footer role="status" aria-live="polite"></footer>';
  document.querySelector('#asistGlobo').after(panel);
  const titulo = panel.querySelector('b'), lienzo = panel.querySelector('.lienzo'), estado = panel.querySelector('footer');
  const boton = panel.querySelector('button');
  if (id === 'admirito') {
    titulo.textContent = 'Admirito · así te acompaño';
    const repetir = () => {
      lienzo.replaceChildren();
      const pasos = document.createElement('div'); pasos.className = 'pasos';
      ['1. Te escucho', '2. Te oriento', '3. Abrimos una demo'].forEach((t, i) => {
        const paso = document.createElement('span'); paso.textContent = t; pasos.append(paso);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) paso.animate([{opacity:0},{opacity:1}], {duration:400,delay:i*600,fill:'both'});
      });
      lienzo.append(pasos); estado.textContent = 'Elige una demo en la fila inferior y pulsa ▶ para probarla.';
    };
    boton.onclick = repetir; repetir(); return;
  }
  titulo.textContent = 'Creativito · dibujar el logo de Admira';
  estado.textContent = 'Preparando el lienzo…';
  try {
    const respuesta = await fetch('/admira-logo-retro.svg');
    if (!respuesta.ok) throw Error('logo');
    const documento = new DOMParser().parseFromString(await respuesta.text(), 'image/svg+xml');
    const original = documento.documentElement;
    if (original.localName !== 'svg' || documento.querySelector('parsererror')) throw Error('svg');
    if (turno !== actual || !panel.isConnected) return;
    // Copiar solo los rectángulos del recurso local, sin insertar HTML de la respuesta.
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox', original.getAttribute('viewBox'));
    svg.setAttribute('role','img'); svg.setAttribute('aria-label','Logo de Admira dibujado por Creativito');
    const piezas = [...original.querySelectorAll('rect')].map(r => {
      const pieza = document.createElementNS(ns,'rect');
      for (const a of ['x','y','width','height']) pieza.setAttribute(a,r.getAttribute(a));
      pieza.setAttribute('fill',original.getAttribute('fill') || '#689840'); svg.append(pieza); return pieza;
    });
    lienzo.append(svg);
    let animaciones = [];
    const dibujar = () => {
      animaciones.forEach(a => a.cancel());
      estado.textContent = 'Logo de Admira · dibujo terminado.';
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      estado.textContent = 'Dibujando el símbolo y las letras…';
      animaciones = piezas.map((p,i) => p.animate([{opacity:0},{opacity:1}],{duration:120,delay:i*18,fill:'both'}));
      Promise.all(animaciones.map(a => a.finished)).then(() => {
        if (panel.isConnected) estado.textContent = 'Logo de Admira · dibujo terminado. Puedes repetir la demo.';
      }).catch(() => {});
    };
    boton.onclick = dibujar; dibujar();
  } catch {
    if (turno === actual && panel.isConnected) {
      estado.textContent = 'No se pudo cargar el logo. Pulsa Reintentar.';
      boton.textContent = 'Reintentar'; boton.onclick = () => mostrarTaller(id);
    }
  }
}
