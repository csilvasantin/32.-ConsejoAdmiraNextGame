// Escena vectorial de Creativito: el lápiz sigue la geometría del dibujo real.
export function montarEscena(cara, lienzo) {
  const escena = document.createElement('div');
  escena.className = 'asist-taller-escena';
  escena.setAttribute('role','group'); escena.setAttribute('aria-label','Creativito trabajando en tu diseño');
  escena.innerHTML = `<svg class="creativito-actor" viewBox="0 0 600 300" aria-hidden="true">
    <ellipse cx="94" cy="257" rx="71" ry="13" fill="#000" opacity=".22"/>
    <path d="M38 247 Q46 194 82 185 Q122 190 139 247" fill="#74439b" stroke="#45285f" stroke-width="4"/>
    <g class="creativito-cabeza">
      <path d="M43 180 C8 180 5 137 30 126 C29 101 49 85 71 91 C90 55 139 71 142 107 C178 105 190 148 165 166 C147 190 126 186 112 182 C85 201 57 193 43 180Z" fill="#dec2fa" stroke="#74439b" stroke-width="9"/>
      <path d="M48 99 Q65 62 110 67 Q139 70 150 92 Q119 86 103 102Z" fill="#40344d"/>
      <path d="M95 69 l4 -13" fill="none" stroke="#40344d" stroke-width="7" stroke-linecap="round"/>
      <g class="creativito-mirada">
        <rect x="67" y="126" width="33" height="25" rx="8" fill="#f5ebff" stroke="#372c44" stroke-width="4"/>
        <rect x="109" y="126" width="33" height="25" rx="8" fill="#f5ebff" stroke="#372c44" stroke-width="4"/>
        <path d="M100 135 H109" stroke="#372c44" stroke-width="4"/>
        <ellipse cx="86" cy="139" rx="5" ry="7" fill="#263b21"/><ellipse cx="128" cy="139" rx="5" ry="7" fill="#263b21"/>
        <path d="M91 166 Q105 179 119 165" fill="none" stroke="#344b27" stroke-width="4" stroke-linecap="round"/>
      </g>
    </g>
    <g class="creativito-ideas" fill="#f4d57d">
      <circle cx="128" cy="75" r="4"/><circle cx="133" cy="58" r="6"/>
      <g class="creativito-burbuja"><ellipse cx="125" cy="32" rx="27" ry="17" fill="#fff7de"/>
      <circle class="creativito-punto" cx="113" cy="32" r="3" fill="#74439b"/><circle class="creativito-punto" cx="125" cy="32" r="3" fill="#74439b"/><circle class="creativito-punto" cx="137" cy="32" r="3" fill="#74439b"/></g>
    </g>
    <path d="M45 215 Q21 224 31 241" fill="none" stroke="#dec2fa" stroke-width="11" stroke-linecap="round"/>
    <ellipse cx="40" cy="239" rx="28" ry="18" fill="#bb8b55" transform="rotate(-20 40 239)"/>
    <circle cx="25" cy="237" r="5" fill="#eb6b67"/><circle cx="40" cy="229" r="5" fill="#71af82"/><circle cx="51" cy="241" r="5" fill="#8ba9e8"/>
  </svg>
  <div class="creativito-papel"><span class="creativito-papel-titulo">Tu diseño</span></div>
  <svg class="creativito-mano" viewBox="0 0 600 300" aria-hidden="true">
    <path class="creativito-brazo" d="M130 202 Q165 200 179 203" fill="none" stroke="#74439b" stroke-width="17" stroke-linecap="round"/>
    <path class="creativito-brazo-luz" d="M130 202 Q165 200 179 203" fill="none" stroke="#dec2fa" stroke-width="10" stroke-linecap="round"/>
    <g class="creativito-lapiz" transform="translate(179 203)">
      <path d="M0 0 L12 -18 L23 -61 L11 -64 L0 -20 Z" fill="#ffcf57" stroke="#64472c" stroke-width="2"/>
      <path d="M0 0 L4 -10 L9 -7Z" fill="#272530"/>
      <path d="M11 -64 L14 -73 L26 -70 L23 -61Z" fill="#ed8ca2"/>
      <ellipse cx="10" cy="-22" rx="12" ry="8" fill="#dec2fa" stroke="#74439b" stroke-width="3"/>
    </g>
  </svg>
  <span class="creativito-accion" role="status">Listo para diseñar</span>`;
  const papel = escena.querySelector('.creativito-papel'); papel.append(lienzo);
  cara.classList.add('con-taller'); cara.append(escena);
  const estilo = document.createElement('style');
  estilo.textContent = `
    #asistf .asist-cara.con-taller{height:auto;min-height:220px;flex:1 0 220px;background:#282338;position:relative;display:block;overflow:hidden}
    #asistf .asist-cara.con-taller>iframe,#asistf .asist-cara.con-taller>span{display:none!important}
    #asistf .asist-cara.con-taller:before,#asistf .asist-cara.con-taller:after{display:none}
    .asist-taller-escena{position:relative;width:100%;height:100%;min-height:220px;aspect-ratio:2/1;background:radial-gradient(ellipse at 70% 40%,#4a405e,#211e30);overflow:hidden;container-type:inline-size}
    #asistf .asist-cara.con-taller svg.creativito-actor,#asistf .asist-cara.con-taller svg.creativito-mano{position:absolute;inset:0;display:block;flex:none;width:100%;height:100%;max-width:none;max-height:none;margin:0;overflow:visible;pointer-events:none}
    .creativito-actor{z-index:1}.creativito-mano{z-index:3}
    .creativito-papel{position:absolute;left:32%;top:12%;width:64%;height:65%;background:#fff;box-shadow:3px 4px 0 #120f21;border:5px solid #b89a6b;z-index:2;display:flex;flex-direction:column;overflow:hidden}
    .creativito-papel-titulo{font:10px Tahoma,sans-serif;color:#67616f;padding:3px 6px;border-bottom:1px solid #eee}
    #asistf .creativito-papel .lienzo{flex:1;min-height:0;height:auto;width:100%;display:grid;place-items:center;overflow:hidden;background:linear-gradient(90deg,#f1f0f3 1px,transparent 1px),linear-gradient(#f1f0f3 1px,transparent 1px),#fff;background-size:12px 12px}
    #asistf .creativito-papel .lienzo svg{width:90%;height:90%;max-height:100%;overflow:hidden}
    .creativito-cabeza{transform-box:view-box;transform-origin:95px 170px;transition:transform .4s ease}
    .creativito-mirada{transition:transform .4s ease}
    .asist-taller-escena.dibujando .creativito-cabeza{transform:translate(6px,3px) skewY(-6deg) scaleX(.86)}
    .asist-taller-escena.dibujando .creativito-mirada{transform:translateX(10px)}
    .creativito-accion{position:absolute;bottom:5%;left:5%;right:5%;text-align:center;color:#f5eafa;font:11px Tahoma,sans-serif;z-index:4}
    .creativito-ideas{display:none}
    .asist-taller-escena.pensando .creativito-ideas{display:block}
    .asist-taller-escena.pensando .creativito-cabeza{animation:creativitoPensando 2.8s ease-in-out infinite}
    .asist-taller-escena.pensando .creativito-mirada{transform:translate(-3px,-4px)}
    .asist-taller-escena.pensando .creativito-punto{animation:creativitoIdea 1.4s ease-in-out infinite}
    .asist-taller-escena.pensando .creativito-punto:nth-of-type(2){animation-delay:.2s}
    .asist-taller-escena.pensando .creativito-punto:nth-of-type(3){animation-delay:.4s}
    @keyframes creativitoPensando{0%,100%{transform:rotate(-5deg) translateY(0)}50%{transform:rotate(3deg) translateY(-4px)}}
    @keyframes creativitoIdea{0%,75%,100%{opacity:.3;transform:translateY(0)}35%{opacity:1;transform:translateY(-3px)}}
    @media(prefers-reduced-motion:reduce){.creativito-cabeza,.creativito-mirada{transition:none}.asist-taller-escena.pensando .creativito-cabeza,.asist-taller-escena.pensando .creativito-punto{animation:none}}
  `;
  escena.append(estilo);
  let frame=0, restaurar=()=>{}, animacion=0, reloj=0;
  escena.dataset.estado="listo";
  const accion=escena.querySelector('.creativito-accion');
  const overlay=escena.querySelector('.creativito-mano');
  const lapiz=escena.querySelector('.creativito-lapiz');
  function mover(x,y) {
    lapiz.setAttribute('transform',`translate(${x} ${y})`);
    const d=`M130 202 Q${(130+x)/2} ${Math.max(180,y+20)} ${x+10} ${y-22}`;
    escena.querySelector('.creativito-brazo').setAttribute('d',d);
    escena.querySelector('.creativito-brazo-luz').setAttribute('d',d);
  }
  function detener() {
    cancelAnimationFrame(frame); frame=0; animacion++; restaurar(); restaurar=()=>{};
    clearInterval(reloj); reloj=0;
    escena.classList.remove('dibujando','pensando'); escena.dataset.estado="listo"; mover(179,203);
  }
  function pensar(){
    detener(); escena.classList.add('pensando'); escena.dataset.estado='pensando'; mover(143,132);
    const inicioEspera=performance.now();
    const actualizar=()=>{const segundos=Math.floor((performance.now()-inicioEspera)/1000);accion.textContent=(segundos<20?'Creativito está pensando…':'Sigo esperando la respuesta del consejero…')+' · '+segundos+' s';};
    actualizar(); reloj=setInterval(actualizar,1000);
  }
  function dibujar(svg, terminado) {
    detener();
    const secuencia=animacion;
    accion.textContent='Creativito se gira hacia el lienzo…'; escena.classList.add('dibujando'); escena.dataset.estado='dibujando';
    const reducido=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reducido){accion.textContent='Diseño terminado';escena.classList.remove('dibujando');escena.dataset.estado='terminado';terminado();return;}
    const piezas=[...svg.children].filter(p=>typeof p.getBBox==='function');
    const originales=piezas.map(p=>({p,stroke:p.getAttribute('stroke'),fill:p.getAttribute('fill'),ancho:p.getAttribute('stroke-width'),style:p.getAttribute('style')}));
    const atributo=(el,n,v)=>v===null?el.removeAttribute(n):el.setAttribute(n,v);
    restaurar=()=>originales.forEach(o=>{atributo(o.p,'stroke',o.stroke);atributo(o.p,'fill',o.fill);atributo(o.p,'stroke-width',o.ancho);atributo(o.p,'style',o.style);o.p.removeAttribute('stroke-dasharray');o.p.removeAttribute('stroke-dashoffset');});
    const peso=piezas.map(p=>{try{return Math.max(12,Math.min(800,p.getTotalLength()));}catch{return 60;}});
    const total=peso.reduce((a,b)=>a+b,0)||1;
    const duracion=Math.min(7500,Math.max(3600,total*4));
    piezas.forEach(p=>p.style.opacity='0');
    let inicio, anterior=-1;
    function tick(ahora) {
      if(secuencia!==animacion||!escena.isConnected)return;
      if(!inicio)inicio=ahora;
      const t=ahora-inicio-450;
      if(t<0){frame=requestAnimationFrame(tick);return;}
      accion.textContent='Creativito está dibujando tu encargo';
      const progreso=Math.min(1,t/duracion); let resto=progreso*total,i=0;
      while(i<peso.length-1&&resto>=peso[i]){resto-=peso[i];i++;}
      const local=Math.min(1,resto/(peso[i]||1)),p=piezas[i];
      if(p){
        if(i!==anterior){
          for(let j=0;j<i;j++){const o=originales[j];atributo(o.p,'stroke',o.stroke);atributo(o.p,'fill',o.fill);atributo(o.p,'stroke-width',o.ancho);atributo(o.p,'style',o.style);o.p.removeAttribute('stroke-dasharray');o.p.removeAttribute('stroke-dashoffset');}
          p.style.opacity='1';anterior=i;
        }
        let punto;
        try {
          const longitud=p.getTotalLength();punto=p.getPointAtLength(longitud*local);
          p.setAttribute('stroke',originales[i].fill&&originales[i].fill!=='none'?originales[i].fill:'#74439b');
          p.setAttribute('fill','none');p.setAttribute('stroke-width',String(Math.max(svg.viewBox.baseVal.width/300,.25)));
          p.setAttribute('stroke-dasharray',String(longitud));p.setAttribute('stroke-dashoffset',String(longitud*(1-local)));
        }catch{const b=p.getBBox();punto={x:b.x+b.width*local,y:b.y+b.height*.6};p.style.opacity=String(local);}
        const matriz=p.getScreenCTM(),inversa=overlay.getScreenCTM();
        if(matriz&&inversa){const pt=new DOMPoint(punto.x,punto.y).matrixTransform(matriz).matrixTransform(inversa.inverse());mover(pt.x,pt.y);}
      }
      if(progreso<1)frame=requestAnimationFrame(tick);
      else{restaurar();restaurar=()=>{};escena.classList.remove('dibujando');mover(179,203);accion.textContent='¡Listo! ¿Qué dibujamos ahora?';escena.dataset.estado='terminado';terminado();frame=0;}
    }
    frame=requestAnimationFrame(tick);
  }
  return {pensar,dibujar,detener,fallo(){detener();accion.textContent='Esperando tu siguiente indicación';},destruir(){detener();escena.remove();cara.classList.remove('con-taller');}};
}
