function panel(s) {
  const [x,y,a] = s.cloud, [lx,ly,la] = s.lid, [u,v,w] = s.camera;
  const closed = ['finos','cerrados','felices'].includes(s.eyes);
  const eyes = [-12,12].map(i => closed
    ? `<path d="M${i-5} 1 q5 ${s.id===8?-9:4} 10 0" fill="none" stroke="#1d2b12" stroke-width="3"/>`
    : `<g transform="translate(${i+(s.id===2?3:0)} ${s.id===7?4:0})"><ellipse rx="5" ry="7" fill="#1d2b12"/><circle cx="2" cy="-3" r="2" fill="white"/></g>`).join('');
  const lid = `<g transform="translate(${lx} ${ly}) rotate(${la})">
    <circle cy="-82" r="10" fill="#e99f39"/><path d="M-65 -6 Q-62 -76 0 -78 Q62 -76 65 -6Z" fill="#174061"/>
    <path d="M-50 -27 Q-42 -55 -19 -60" fill="none" stroke="#51859b" stroke-linecap="round" stroke-width="7"/>
    <rect x="-73" y="-10" width="146" height="10" rx="5" fill="#e9b05a"/></g>`;
  return `<svg role="img" aria-label="${s.action}" viewBox="${u} ${v} ${w} ${w*9/16}" xmlns="http://www.w3.org/2000/svg">
  <rect width="480" height="270" fill="#b5d8c8"/>
  <path d="M0 94H480M0 161H480M0 228H480M64 0V244M132 0V244M200 0V244M268 0V244M336 0V244M404 0V244" stroke="#d3e6d5" stroke-width="2"/>
  <path d="M0 0H212L89 244H0" fill="#fff3ca" opacity=".34"/>
  ${Array.from({length:12},(_,i)=>`<path transform="translate(${40*i})" d="M0 0H40V28a20 18 0 0 1-40 0Z" fill="${i%2?'#ffebc5':'#d36249'}"/>`).join('')}
  <path d="M0 240H480V270H0" fill="#7f4634"/><path d="M0 238H480V250H0" fill="#d58c59"/>
  <ellipse cx="${x}" cy="245" rx="40" ry="4" fill="#682811" opacity=".25"/>
  <ellipse cx="350" cy="244" rx="85" ry="7" fill="#fff4dd"/>
  ${s.product_visible?`<g transform="translate(350 244)">
    <path d="M-36 -30L-25 0H25L36 -30" fill="#9c4932"/>
    <path d="M-22 -26L-16 -2M-8 -26L-6 -2M8 -26L6 -2M22 -26L16 -2" stroke="#e98754" stroke-width="6"/>
    <path d="M-35 -25Q-48 -39 -27 -45Q-22 -61 0 -57Q23 -60 27 -45Q48 -39 35 -25Z" fill="#f3a332" stroke="#b96323" stroke-width="2"/>
    <path d="M0 -63q1 -14 12 -16" fill="none" stroke="#36512f" stroke-width="3"/>
    <circle cy="-61" r="10" fill="#b82b33"/><circle cx="-3" cy="-65" r="3" fill="#ffae85"/></g>`:''}
  ${s.id===5?lid:''}
  <g transform="translate(${x} ${y}) rotate(${a}) scale(1 ${s.id===4?.48:s.id===5?.63:1})">
    <path d="M-30 -17C-20 -44 20 -44 30 -17C65 -17 57 35 23 24Q0 41 -23 24C-57 35 -65 -17 -30 -17Z" fill="#f3f9e8" stroke="#689840" stroke-width="7"/>
    <g fill="#f5a3a3"><ellipse cx="-21" cy="11" rx="7" ry="4"/><ellipse cx="21" cy="11" rx="7" ry="4"/></g>
    ${eyes}${s.id===6?'<ellipse cy="15" rx="5" ry="6" fill="#1d2b12"/>':`<path d="M-7 12q7 ${s.id===8?11:s.id<3?6:1} 14 0" fill="none" stroke="#1d2b12" stroke-width="3" stroke-linecap="round"/>`}</g>
  ${s.id===5?'':lid}
  ${s.id===2||s.id===3?'<path d="M278 234q-25 -14 -12 -32t-15 -28" fill="none" stroke="#fff9e4" stroke-width="4" stroke-linecap="round"/>':''}
  </svg>`;
}

export function storyboard(b) {
  const cards = b.shots.map(s=>`<article data-end="${s.frame_end}">
    ${panel(s)}<section><small>0${s.id}　${(s.frame_start-1)/b.fps}–${s.frame_end/b.fps} s · ${s.size}</small>
    <h2>${s.title}</h2><p>${s.action}</p><em>${s.gesture}</em></section></article>`).join('');
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${b.series} · #3338</title><style>
  *{box-sizing:border-box}body{margin:0 auto;max-width:1450px;padding:3vw;background:#faf5eb;color:#163a36;font:16px/1.45 system-ui}
  header,nav{display:flex;flex-wrap:wrap;align-items:center;gap:12px}header{justify-content:space-between;margin-bottom:24px}
  h1,h2{font-family:Georgia,serif;margin:4px 0;line-height:1.12}h1{font-size:clamp(32px,4vw,60px)}
  small,em{font:bold 12px/1.5 system-ui;color:#96442e;letter-spacing:.06em;text-transform:uppercase}
  button,nav a{font:600 14px system-ui;cursor:pointer;background:#16443d;border:none;border-radius:30px;padding:12px 18px;color:white;text-decoration:none}
  button:first-child{background:#a4422e}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,257px),1fr));gap:16px}
  article{background:#fffdf8;border:1px solid #e4dace;border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
  svg{display:block;width:100%}section{padding:16px;flex:1;display:flex;flex-direction:column}p{margin:6px 0 14px}em{margin-top:auto;color:#42675e;text-transform:none}
  em:before{content:'◉　'}aside{margin-top:24px;border-top:2px solid;padding-top:16px;columns:2 340px;column-gap:40px}aside div{break-inside:avoid}a{color:inherit}
  dialog{width:min(95vw,130vh);padding:0;border:none;background:#132924;color:white}dialog::backdrop{background:#081816ed}dialog nav{padding:10px}progress{flex:1;accent-color:#edab51}
  @media print{body{padding:0;font-size:10pt}main{grid-template-columns:repeat(2,1fr)}article{break-inside:avoid}section{padding:6px}nav,dialog{display:none}aside{break-before:page}}
  </style><header><div><small>Pixeria　/　admira.studio　 ·　 Stock #3338</small>
  <h1>${b.title}</h1>${b.series}　·　20 s　/　24 fps　/　Mudo</div>
  <nav><button id="play">▶ Ver los 8 planos</button><a href="?format=json">↓ JSON Blender</a><button onclick="print()">Imprimir</button></nav></header>
  <main>${cards}</main><aside>
  <div><h2>Admirito · GOOD</h2><p>${b.character.model}</p>
  <p><a href="${b.character.url}" target="_blank" rel="noopener">digitalavatar.ai</a> · <a href="${b.character.source}">Modelo bdc675b</a></p></div>
  <div><h2>${b.store.name}</h2><p>${b.store.reference} ${b.store.product}. ${b.store.prop}.</p></div>
  <div><h2>Reglas del universo</h2>${b.rules.map(r=>'<p>'+r+'</p>').join('')}</div>
  <div><h2>Captura de gestos</h2><p>${b.capture}</p><a href="${b.stockUrl}">Abrir pieza en Studio</a></div></aside>
  <dialog><div id="frame"></div><nav><button id="pause">Pausa</button><progress max="480"></progress><output></output><button onclick="this.closest('dialog').close()">Cerrar</button></nav></dialog>
  <script>
  const q=s=>document.querySelector(s), dialog=q('dialog'), shots=[...document.querySelectorAll('article')];
  let origin,elapsed,raf,current;
  function tick(){
    elapsed=performance.now()-origin;
    const frame=Math.min(480,1+Math.floor(elapsed*24/1000));
    const shot=shots.find(s=>frame<=Number(s.dataset.end));
    if(shot!==current){q('#frame').replaceChildren(shot.querySelector('svg').cloneNode(true));current=shot}
    q('progress').value=frame;q('output').value=(shots.indexOf(shot)+1)+' / 8';
    if(elapsed<20000)raf=requestAnimationFrame(tick);
    else{raf=null;q('#pause').textContent='Repetir'}
  }
  function resume(){origin=performance.now()-elapsed;q('#pause').textContent='Pausa';tick()}
  q('#play').onclick=()=>{elapsed=0;dialog.showModal();resume()};
  dialog.onclose=()=>{cancelAnimationFrame(raf);raf=null};
  q('#pause').onclick=()=>{if(raf){cancelAnimationFrame(raf);raf=null;q('#pause').textContent='Seguir'}
    else{if(elapsed>=20000)elapsed=0;resume()}};
  </script></html>`;
}
