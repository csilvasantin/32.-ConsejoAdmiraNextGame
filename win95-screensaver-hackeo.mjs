/** Screensaver visual Hackeo: código filtrado de un proyecto distinto por equipo. */
import { PROYECTO_PRINCIPAL_PC, PROYECTOS, lineasDeProyecto, lineaSegura } from './win95-hackeo-lib.mjs';
import { traducirLineas } from './win95-hackeo-niveles.mjs';

export async function cargarHackeoSS(d, request, env) {
  if (d.saver !== 'hackeo') return d;
  const clave = PROYECTO_PRINCIPAL_PC[d.pc] || PROYECTO_PRINCIPAL_PC['01'];
  let lineas = [], real = false;
  try {
    if (env && env.ASSETS) {
      const r = await env.ASSETS.fetch(new Request(new URL('/control/hackeo-corpus/' + clave + '.json', request.url)));
      if (r.ok) {
        lineas = lineasDeProyecto(await r.json(), 300);
        real = lineas.length > 0;
      }
    }
  } catch (_) { /* Se muestra la demostración si el corpus no está disponible. */ }
  if (!lineas.length) lineas = [
    '// AdmiraNeXT · código de demostración inventado',
    'const pantalla = abrirPantalla("AdmiraNeXT");',
    'function mostrar(contenido) {',
    '  pantalla.preparar(contenido);',
    '  pantalla.dibujar();',
    '  return contenido;',
    '}',
    'const escena = mostrar("escena");'
  ];
  const filtro = (ls) => ls.map(l => String(l).trim() ? lineaSegura(l) : '').filter(l => l !== null);
  const niveles = {};
  for (const n of ['original', 'go', 'rust', 'asm']) niveles[n] = filtro(traducirLineas(filtro(lineas), n));
  return { ...d, hackeo: { clave, nombre: PROYECTOS[clave], real, niveles } };
}

function clienteHackeo() {
  var el = document.getElementById('ss-hackeo-datos');
  if (!el) return;
  var H = JSON.parse(el.textContent);
  document.getElementById('fondo').style.display = 'none';
  document.getElementById('lienzo').style.display = 'none';
  Array.prototype.forEach.call(document.querySelectorAll('body > .marca, body > .equipo'), function(n){ n.style.display='none'; });
  var root=document.createElement('div');
  root.id='ss-hackeo';
  document.body.appendChild(root);
  var niveles=['original','go','rust','asm'];
  var etiquetas={original:'Original',go:'Go · representación',rust:'Rust · representación',asm:'Ensamblador · representación'};
  var nivel=0, pos=0, cuenta=0;
  function nodo(tag,cls,txt,parent){
    var n=document.createElement(tag); if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    parent.appendChild(n);return n;
  }
  function construir(){
    root.innerHTML='';
    var doble=(H.pc==='02'||H.pc==='04') && innerWidth/innerHeight>2;
    var total=doble?2:1;
    for(var i=0;i<total;i++){
      var p=nodo('section','ssh-pantalla'+(total===1&&innerWidth/innerHeight>2?' ssh-ultra':''),undefined,root);
      var cab=nodo('header','ssh-cab',undefined,p);
      nodo('strong','','AdmiraNeXT // HACKEO',cab);
      nodo('span','','AdmiraNeXT'+H.pc,cab);
      nodo('span','ssh-proyecto',H.nombre,cab);
      var main=nodo('div','ssh-main',undefined,p);
      var editor=nodo('div','ssh-panel ssh-editor',undefined,main);
      var head=nodo('div','ssh-titulo',undefined,editor);
      nodo('span','ssh-nivel',etiquetas[niveles[nivel]],head);
      nodo('span','',H.real?'código público filtrado':'código de demostración',head);
      nodo('pre','ssh-codigo',undefined,editor);
      var side=nodo('div','ssh-lado',undefined,main);
      var info=nodo('div','ssh-panel',undefined,side);
      nodo('div','ssh-titulo','PROYECTO',info);
      nodo('div','ssh-nombre',H.nombre,info);
      nodo('pre','ssh-registro','',side);
      var foot=nodo('footer','ssh-pie',undefined,p);
      nodo('span','ssh-cuenta','',foot);
      nodo('span','','AdmiraNeXT',foot);
    }
    pintar();
  }
  function pintar(){
    var L=H.niveles[niveles[nivel]] || [];
    if(!L.length)L=[''];
    Array.prototype.forEach.call(root.querySelectorAll('.ssh-pantalla'),function(p){
      var code=p.querySelector('.ssh-codigo');
      var lh=parseFloat(getComputedStyle(code).lineHeight)||22;
      var filas=Math.max(4,Math.floor(code.clientHeight/lh)-1);
      var txt=[];
      for(var j=0;j<filas;j++){
        var idx=(pos+j)%L.length;
        txt.push(String((idx+1)*10).padStart(5,' ')+'  '+L[idx]);
      }
      code.textContent=txt.join('\n');
      nodo('span','ssh-cursor','_',code);
      p.querySelector('.ssh-nivel').textContent=etiquetas[niveles[nivel]];
      var archivos=[];
      var original=H.niveles.original||[];
      for(var k=0;k<original.length && archivos.length<16;k++)if(original[k].indexOf('// ─── ')===0)archivos.push(original[k].replace('// ─── ','').replace(' ───',''));
      p.querySelector('.ssh-registro').textContent='REGISTRO\n\n[ok] '+H.nombre+'\n[ok] representación '+niveles[nivel]+'\n\n'+archivos.join('\n');
      p.querySelector('.ssh-cuenta').textContent='AdmiraNeXT · Hackeo · '+H.nombre;
    });
  }
  construir();
  addEventListener('resize',construir);
  setInterval(function(){
    var L=H.niveles[niveles[nivel]]||[];
    pos++;cuenta++;
    if(cuenta%18===0){nivel=(nivel+1)%niveles.length;pos=0;}
    else if(pos>=L.length)pos=0;
    pintar();
  },650);
}

export function agregarHackeoSS(html, d) {
  if (d.saver !== 'hackeo' || !d.hackeo) return html;
  const css = '<style>' +
    '#ss-hackeo{position:fixed;inset:0;display:flex;background:#020a04;color:#00ff41;font-family:Consolas,"Cascadia Mono","Courier New",monospace;cursor:default}' +
    '#ss-hackeo *{box-sizing:border-box;cursor:default}' +
    '.ssh-pantalla{flex:1 1 0;min-width:0;height:100%;padding:2.2vh 2vw;display:flex;flex-direction:column;gap:1.6vh;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#052512,#020a04 75%)}' +
    '.ssh-pantalla+.ssh-pantalla{border-left:2px solid #001408}' +
    '.ssh-ultra{padding-left:4vw;padding-right:4vw}' +
    '.ssh-cab{display:flex;align-items:center;gap:2vw;border:1px solid #00b82e;padding:1.5vh 1.5vw;font-size:2.3vh;background:#001a08;letter-spacing:.05em;white-space:nowrap;overflow:hidden}' +
    '.ssh-proyecto{margin-left:auto;color:#b3ffc7}' +
    '.ssh-main{display:flex;gap:1.5vw;flex:1;min-height:0}' +
    '.ssh-panel{border:1px solid #008f28;background:rgba(0,15,5,.86);min-width:0;overflow:hidden}' +
    '.ssh-editor{flex:3;display:flex;flex-direction:column}' +
    '.ssh-titulo{display:flex;justify-content:space-between;gap:1vw;padding:1.2vh 1vw;border-bottom:1px solid #008f28;font-size:1.8vh;color:#9effb0;white-space:nowrap;overflow:hidden}' +
    '.ssh-codigo{flex:1;min-height:0;margin:0;padding:1.5vh 1vw;overflow:hidden;white-space:pre;font:1.9vh/2.55vh Consolas,"Courier New",monospace;text-shadow:0 0 4px rgba(0,255,65,.3)}' +
    '.ssh-lado{flex:1;min-width:0;display:flex;flex-direction:column;gap:1.6vh}' +
    '.ssh-nombre{padding:2vh 1vw;font-size:3.2vh;overflow-wrap:anywhere;color:#d2ffda}' +
    '.ssh-registro{flex:1;min-height:0;margin:0;padding:1.5vh 1vw;border:1px solid #008f28;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;font:1.7vh/2.4vh Consolas,"Courier New",monospace;color:#00d936}' +
    '.ssh-pie{display:flex;justify-content:space-between;border-top:1px solid #008f28;padding-top:1vh;font-size:1.7vh;color:#6cdd83}' +
    '.ssh-cursor{color:#d2ffda}' +
    '@media(max-aspect-ratio:4/3){.ssh-lado{display:none}.ssh-cab{flex-wrap:wrap;white-space:normal}}' +
    '</style>';
  const data=JSON.stringify({...d.hackeo,pc:d.pc}).split('<').join('\\u003c');
  const add=css+'<script type="application/json" id="ss-hackeo-datos">'+data+'<\/script><script>var __name=function(f){return f;};('+clienteHackeo.toString()+')();<\/script>';
  return html.replace('<div id="ss-transicion"',()=>add+'<div id="ss-transicion"');
}
