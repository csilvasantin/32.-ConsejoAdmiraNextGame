/**
 * Pantalla del screensaver de los AdmiraNeXT (Carlos, 31-12-2026 11:32). HTML autónomo, sin sesión.
 * «Consejero»: un consejero con su idea del día. Leyendas: ese consejero. Clásicos: animaciones suaves.
 * El cursor del ratón nunca se oculta.
 */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function paginaScreensaver(d) {
  const datos = JSON.stringify(d).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>AdmiraNeXT · Screensaver ${esc(d.nombre || 'Consejero')}</title>
<style>
  html,body{margin:0;height:100%;background:#05070d;color:#f4f6fb;font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;overflow:hidden;cursor:default}
  *{cursor:default}
  #fondo{position:fixed;inset:0;background:radial-gradient(ellipse at 20% 30%,#13203d 0%,#070b16 55%,#030408 100%)}
  #lienzo{position:fixed;inset:0;width:100%;height:100%}
  .escena{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;gap:4vw;padding:4vh 5vw;box-sizing:border-box;animation:aparecer 1.6s ease both}
  @keyframes aparecer{from{opacity:0}to{opacity:1}}
  .retrato{flex:0 0 auto;height:78vh;max-width:38vw;display:flex;align-items:flex-end;justify-content:center;animation:flotar 9s ease-in-out infinite}
  .retrato img{height:78vh;width:auto;max-width:38vw;object-fit:contain;filter:drop-shadow(0 18px 40px rgba(0,0,0,.65))}
  @keyframes flotar{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.4vh)}}
  .texto{flex:1 1 auto;max-width:52vw;display:flex;flex-direction:column;gap:2.2vh;animation:subir 1.8s ease both}
  @keyframes subir{from{opacity:0;transform:translateY(2vh)}to{opacity:1;transform:none}}
  .kicker{font-size:2.2vh;letter-spacing:.35em;text-transform:uppercase;color:#7fb4ff}
  .nombre{font-size:8.4vh;font-weight:700;line-height:1;margin:0}
  .cargo{font-size:2.6vh;color:#b9c3d6}
  .idea{border-left:.5vh solid #3d8bff;padding-left:2vw;display:flex;flex-direction:column;gap:1.4vh}
  .pieza{font-size:2.2vh;color:#8fd3ff;letter-spacing:.08em}
  .titulo{font-size:5vh;font-weight:600;line-height:1.12;margin:0}
  .lema{font-size:3vh;font-style:italic;color:#d6def0}
  .resumen{font-size:2.7vh;line-height:1.38;color:#e3e8f3;margin:0}
  .fecha{font-size:2.4vh;color:#9aa6bd;text-transform:capitalize}
  .marca{position:fixed;right:2.2vw;bottom:2.4vh;display:flex;align-items:center;gap:.8vw;opacity:.85;font-size:2.4vh;letter-spacing:.12em;font-weight:600}
  .marca img{height:4.2vh}
  .equipo{position:fixed;left:2.2vw;bottom:2.4vh;font-size:2vh;color:#7d89a0;letter-spacing:.1em}
  /* Ultrawide (01, 03, 05: 3840×1080 y similares): retrato y texto centrados con aire */
  @media (min-aspect-ratio: 21/9){
    .escena{gap:6vw;padding:6vh 10vw}
    .retrato{height:84vh;max-width:30vw}
    .retrato img{height:84vh;max-width:30vw}
    .texto{max-width:46vw}
  }
  /* Pantalla vertical (Philips vertical, opcional) */
  @media (max-aspect-ratio: 4/5){
    .escena{flex-direction:column;justify-content:flex-start;padding:4vh 6vw;gap:2vh}
    .retrato{height:40vh;max-width:80vw}
    .retrato img{height:40vh;max-width:80vw}
    .texto{max-width:100%;align-items:flex-start}
    .nombre{font-size:6vh}.titulo{font-size:4.2vh}.resumen{font-size:2.5vh}
  }
  .clasico-centro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3vh}
  .clasico-centro img.logo{width:22vw;animation:flotar 8s ease-in-out infinite}
  .rebote{position:fixed;left:0;top:0;width:16vw;will-change:transform}
  /* Dos monitores (02 y 04): retrato entero a la izquierda y todo el texto a la derecha */
  html.dual .escena{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;padding:0}
  html.dual .retrato{justify-self:center;align-self:center;width:84%;height:84vh;max-width:84%;margin:0}
  html.dual .retrato img{height:84vh;max-width:100%;width:100%;object-fit:contain}
  html.dual .texto{box-sizing:border-box;width:100%;min-width:0;max-width:100%;padding:0 5vw;overflow-wrap:anywhere}
  html.dual .idea{padding-left:2vw}
  html.dual .clasico-centro{left:50%;right:0;padding:0 3vw;box-sizing:border-box;text-align:center}
  @font-face{font-family:"Press Start 2P";src:url("/assets/fonts/press-start-2p.ttf") format("truetype");font-display:block}
  body.monkey{background:#000}
  body.monkey #fondo, body.monkey #lienzo, body.monkey .marca, body.monkey .equipo{display:none}
  #monkey{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#000}
  body.monkey #monkey{display:flex}
  #monkey canvas{image-rendering:pixelated;image-rendering:crisp-edges;background:#000}
</style>
</head>
<body>
<div id="fondo"></div>
<canvas id="lienzo"></canvas>
<div id="raiz"></div>
<div id="monkey"><canvas id="monkeycv" width="640" height="400"></canvas></div>
<div class="marca"><img src="/admira-logo-retro.svg" alt="" onerror="this.style.display='none'"><span>AdmiraNeXT</span></div>
<div class="equipo" id="equipo"></div>
<script>
(function(){
  var D = ${datos};
  var raiz = document.getElementById('raiz');
  var cv = document.getElementById('lienzo'), cx = cv.getContext('2d');
  document.getElementById('equipo').textContent = D.pc ? 'AdmiraNeXT' + D.pc : '';
  function distribuir(){
    var doble = (D.pc === '02' || D.pc === '04') && innerWidth / innerHeight > 2;
    // Cada monitor abre su propia ventana y muestra la escena completa del consejero.
    document.documentElement.classList.toggle('dual', doble);
  }
  distribuir(); addEventListener('resize', distribuir);
  function tam(){ cv.width = innerWidth; cv.height = innerHeight; }
  tam(); addEventListener('resize', tam);
  function e(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  function estrellas(velocidad){
    var n = Math.round(innerWidth * innerHeight / 9000), st = [];
    for (var i = 0; i < n; i++) st.push({ x: Math.random()*cv.width, y: Math.random()*cv.height, z: Math.random()*0.8+0.2 });
    (function paso(){
      cx.clearRect(0, 0, cv.width, cv.height);
      for (var i = 0; i < st.length; i++) {
        var s = st[i]; s.y += velocidad * s.z;
        if (s.y > cv.height) { s.y = 0; s.x = Math.random()*cv.width; }
        cx.globalAlpha = 0.25 + s.z * 0.6; cx.fillStyle = '#cfe0ff';
        cx.beginPath(); cx.arc(s.x, s.y, s.z * 1.8, 0, 6.2832); cx.fill();
      }
      cx.globalAlpha = 1;
      requestAnimationFrame(paso);
    })();
  }

  function idioma(){
    var q = '';
    try { q = new URLSearchParams(location.search).get('idioma') || new URLSearchParams(location.search).get('lang') || ''; } catch (e) {}
    if (!q) { try { q = localStorage.getItem('admira-idioma') || ''; } catch (e) {} }
    q = String(q || '').toLowerCase();
    return q.indexOf('en') === 0 ? 'en' : 'es';
  }
  var TXT = {
    es: {
      idea: 'Idea del día', ultima: 'última idea', hablar: 'Hablar con ', sinIdea: 'Hoy todavía no hay idea publicada',
      verbos: ['Dar','Abrir','Cerrar','Coger','Mirar','Empujar','Tirar','Usar','Hablar con'],
      meses: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
      dias: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado']
    },
    en: {
      idea: 'Idea of the day', ultima: 'latest idea', hablar: 'Talk to ', sinIdea: 'No idea published yet today',
      verbos: ['Give','Open','Close','Pick up','Look at','Push','Pull','Use','Talk to'],
      meses: ['January','February','March','April','May','June','July','August','September','October','November','December'],
      dias: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
    }
  };
  var ASIENTOS = {
    musk:     { sala:'coe', x:14,   y:324, w:322, h:368 },
    huang:    { sala:'coe', x:218,  y:319, w:171, h:261 },
    murati:   { sala:'coe', x:384,  y:266, w:167, h:211 },
    ive:      { sala:'coe', x:734,  y:214, w:218, h:350 },
    lasseter: { sala:'coe', x:791,  y:312, w:304, h:284 },
    reynolds: { sala:'coe', x:1076, y:334, w:196, h:358 },
    jobs:     { sala:'ley', x:8,    y:300, w:250, h:373 },
    wozniak:  { sala:'ley', x:220,  y:232, w:168, h:320 },
    buffett:  { sala:'ley', x:355,  y:198, w:167, h:298 },
    disney:   { sala:'ley', x:985,  y:234, w:194, h:351 },
    rams:     { sala:'ley', x:892,  y:199, w:155, h:295 },
    lucas:    { sala:'ley', x:1060, y:312, w:300, h:369 }
  };
  var SALAS = {
    coe: { src:'/assets/council-coetaneos.jpg', w:1280, h:720 },
    ley: { src:'/assets/council-leyendas.jpg', w:1360, h:768 }
  };
  var COLOR = {
    musk:'#ffffff', huang:'#7dff6a', murati:'#ff9ad5', ive:'#9ad7ff', lasseter:'#ffd27a', reynolds:'#ff9a6a',
    jobs:'#ffffff', wozniak:'#8ec8ff', buffett:'#ffe066', disney:'#ffb45a', rams:'#d0d0d0', lucas:'#7ad7ff'
  };
  var BAYER = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5];
  var BANDA = 128;

  function cargar(src){
    return new Promise(function(res, rej){
      var im = new Image();
      im.onload = function(){ res(im); };
      im.onerror = function(){ rej(new Error(src)); };
      im.src = src;
    });
  }
  function fechaTxt(lang){
    var m = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(D.fecha || ''));
    if (!m) return D.fechaLarga || D.fecha || '';
    var d = new Date(Date.UTC(+m[1], +m[2]-1, +m[3]));
    var t = TXT[lang];
    if (lang === 'en') return t.dias[d.getUTCDay()] + ', ' + t.meses[+m[2]-1] + ' ' + (+m[3]) + ', ' + m[1];
    return D.fechaLarga || (t.dias[d.getUTCDay()] + ', ' + (+m[3]) + ' de ' + t.meses[+m[2]-1] + ' de ' + m[1]);
  }
  function mediana(pixels, colors){
    var boxes = [pixels];
    while (boxes.length < colors) {
      var bi = -1, best = -1;
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (b.length < 2) continue;
        var mn=[255,255,255], mx=[0,0,0];
        for (var j = 0; j < b.length; j++) for (var c = 0; c < 3; c++) { if (b[j][c] < mn[c]) mn[c]=b[j][c]; if (b[j][c] > mx[c]) mx[c]=b[j][c]; }
        var span = Math.max(mx[0]-mn[0], mx[1]-mn[1], mx[2]-mn[2]);
        if (span > best) { best = span; bi = i; }
      }
      if (bi < 0) break;
      var box = boxes[bi];
      var mn2=[255,255,255], mx2=[0,0,0];
      for (var j2 = 0; j2 < box.length; j2++) for (var c2 = 0; c2 < 3; c2++) { if (box[j2][c2] < mn2[c2]) mn2[c2]=box[j2][c2]; if (box[j2][c2] > mx2[c2]) mx2[c2]=box[j2][c2]; }
      var ch = 0, sp = mx2[0]-mn2[0];
      if (mx2[1]-mn2[1] > sp) { ch = 1; sp = mx2[1]-mn2[1]; }
      if (mx2[2]-mn2[2] > sp) { ch = 2; }
      box.sort(function(a,b){ return a[ch]-b[ch]; });
      var mid = Math.floor(box.length/2) || 1;
      boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
    }
    return boxes.map(function(b){
      var s0=0,s1=0,s2=0;
      for (var i=0;i<b.length;i++){ s0+=b[i][0]; s1+=b[i][1]; s2+=b[i][2]; }
      var n=b.length||1;
      return [Math.round(s0/n), Math.round(s1/n), Math.round(s2/n)];
    });
  }
  function cuantizar(img, w, h){
    var d = img.data, pix = [];
    for (var i = 0; i < d.length; i += 4) pix.push([d[i], d[i+1], d[i+2]]);
    var pal = mediana(pix, 32);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var o = (y*w + x)*4;
      var t = (BAYER[(y%4)*4 + (x%4)] / 16 - 0.5) * 26;
      var r = d[o] + t, g = d[o+1] + t, b = d[o+2] + t;
      var best = 0, bd = 1e12;
      for (var p = 0; p < pal.length; p++) {
        var dr=pal[p][0]-r, dg=pal[p][1]-g, db=pal[p][2]-b;
        var dist = dr*dr + dg*dg + db*db;
        if (dist < bd) { bd = dist; best = p; }
      }
      d[o]=pal[best][0]; d[o+1]=pal[best][1]; d[o+2]=pal[best][2]; d[o+3]=255;
    }
    return img;
  }
  function ajustar(){
    var cv = document.getElementById('monkeycv');
    var esc = Math.max(1, Math.floor(Math.min(innerWidth/640, innerHeight/400)));
    cv.style.width = (640*esc) + 'px';
    cv.style.height = (400*esc) + 'px';
  }
  function partir(texto, max){
    var palabras = String(texto || '').split(/\\s+/).filter(Boolean), lineas = [], cur = '';
    for (var i = 0; i < palabras.length; i++) {
      var p = palabras[i];
      var prueba = cur ? cur + ' ' + p : p;
      if (prueba.length > max && cur) { lineas.push(cur); cur = p; }
      else cur = prueba;
    }
    if (cur) lineas.push(cur);
    return lineas;
  }
  function paginasDe(lineas, porPagina){
    var out = [];
    for (var i = 0; i < lineas.length; i += porPagina) out.push(lineas.slice(i, i + porPagina));
    return out.length ? out : [['']];
  }
  var tinta = null, tintaCtx = null;
  function capaTexto(){
    if (!tinta) {
      tinta = document.createElement('canvas');
      tinta.width = 640; tinta.height = 400;
      tintaCtx = tinta.getContext('2d');
    }
    tintaCtx.clearRect(0, 0, 640, 400);
    return tintaCtx;
  }
  function pintarTexto(ctx, texto, x, y, color, align){
    ctx.font = '16px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000000';
    ctx.fillText(texto, (x+1)*2, (y+1)*2);
    ctx.fillStyle = color;
    ctx.fillText(texto, x*2, y*2);
  }

  function consejero(){
    document.body.classList.add('monkey');
    document.documentElement.lang = idioma();
    var lang = idioma(), T = TXT[lang];
    var c = D.consejero || {}, idea = D.idea;
    var asiento = ASIENTOS[c.id] || ASIENTOS.huang;
    var sala = SALAS[asiento.sala];
    var cv = document.getElementById('monkeycv');
    var ctx = cv.getContext('2d');
    ajustar();
    addEventListener('resize', ajustar);

    var pieza = idea && idea.pieza ? ' · #' + idea.pieza : '';
    var cabecera = T.idea + (idea && !idea.deHoy ? ' · ' + T.ultima : '') + pieza;
    var cuerpo = [];
    if (idea) {
      if (idea.titulo) cuerpo.push(idea.titulo);
      if (idea.lema) cuerpo.push('«' + idea.lema + '»');
      if (idea.resumen) cuerpo.push(idea.resumen);
    } else cuerpo.push(T.sinIdea);
    var lineas = partir(cuerpo.join('  '), 36);
    var pags = paginasDe(lineas, 3);
    var pag = 0;
    var color = COLOR[c.id] || '#ffee88';
    var escena = null;

    function dibujarBanda(){
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(0, BANDA*2, 640, (200-BANDA)*2);
      ctx.fillStyle = '#a07828';
      ctx.fillRect(0, BANDA*2, 640, 4);
      ctx.fillStyle = '#3a2410';
      ctx.fillRect(4, (BANDA+3)*2, 632, 20);
      var accion = T.hablar + (c.nombre || '');
      pintarTexto(ctx, accion, 6, BANDA+4, '#ffee88', 'left');
      var bloque = pags[pag] || [];
      for (var i = 0; i < bloque.length; i++) pintarTexto(ctx, bloque[i], 6, BANDA+15 + i*9, color, 'left');
      ctx.fillStyle = '#8b5a14';
      ctx.fillRect(0, 172*2, 640, 2);
      var verbos = T.verbos;
      for (var v = 0; v < verbos.length; v++) {
        var col = v % 3, fila = Math.floor(v / 3);
        var vx = 6 + col*78, vy = 175 + fila*8;
        pintarTexto(ctx, verbos[v], vx, vy, v === 8 ? '#ffff55' : '#f4f0e0', 'left');
      }
      pintarTexto(ctx, idea && idea.pieza ? '#' + idea.pieza : T.idea, 314, 176, '#e0c080', 'right');
      pintarTexto(ctx, (D.fecha || '').slice(8,10) + '/' + (D.fecha || '').slice(5,7) + '/' + (D.fecha || '').slice(0,4), 316, 3, '#ffe7a0', 'right');
      if (D.pc) pintarTexto(ctx, 'AdmiraNeXT' + D.pc, 4, 3, '#ffe7a0', 'left');
    }
    function dibujarNombre(){
      if (!escena) return;
      var escala = 320 / sala.w;
      var cx = (asiento.x + asiento.w/2) * escala;
      var top = asiento.y * escala;
      var nombre = c.nombre || '';
      var y = Math.max(2, top - 11);
      if (cx < 70) cx = 70;
      if (cx > 250) cx = 250;
      pintarTexto(ctx, nombre, Math.round(cx), Math.round(y), color, 'center');
    }
    function componer(){
      if (!escena) return;
      if (!componer.bajo) {
        componer.bajo = document.createElement('canvas');
        componer.bajo.width = 320; componer.bajo.height = 200;
      }
      componer.bajo.getContext('2d').putImageData(escena, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 640, 400);
      ctx.drawImage(componer.bajo, 0, 0, 320, 200, 0, 0, 640, 400);
      dibujarNombre();
      dibujarBanda();
    }

    Promise.all([
      cargar(sala.src),
      c.retrato ? cargar(c.retrato) : Promise.resolve(null),
      document.fonts ? document.fonts.load('16px "Press Start 2P"').catch(function(){}) : Promise.resolve()
    ]).then(function(imgs){
      var room = imgs[0], cut = imgs[1];
      var rh = Math.round(320 * sala.h / sala.w);
      var base = document.createElement('canvas');
      base.width = 320; base.height = 200;
      var b = base.getContext('2d');
      b.imageSmoothingEnabled = true;
      b.imageSmoothingQuality = 'high';
      b.fillStyle = '#000';
      b.fillRect(0, 0, 320, 200);
      b.drawImage(room, 0, 0, 320, rh);
      var escala = 320 / sala.w;
      if (cut) {
        var mask = document.createElement('canvas');
        mask.width = 320; mask.height = 200;
        var m = mask.getContext('2d');
        m.imageSmoothingEnabled = true;
        m.drawImage(cut, asiento.x*escala, asiento.y*escala, asiento.w*escala, asiento.h*escala);
        var md = m.getImageData(0, 0, 320, 200).data;
        var rd = b.getImageData(0, 0, 320, 200);
        var px = rd.data;
        for (var i = 0; i < px.length; i += 4) {
          var a = md[i+3] / 255;
          if (a < 0.35) {
            px[i] = Math.round(px[i] * 0.58);
            px[i+1] = Math.round(px[i+1] * 0.58);
            px[i+2] = Math.round(px[i+2] * 0.64);
          }
        }
        b.putImageData(rd, 0, 0);
        b.drawImage(cut, asiento.x*escala, asiento.y*escala, asiento.w*escala, asiento.h*escala);
      }
      var datos = b.getImageData(0, 0, 320, 200);
      escena = cuantizar(datos, 320, 200);
      componer();
      if (pags.length > 1) setInterval(function(){ pag = (pag + 1) % pags.length; componer(); }, 7000);
    }).catch(function(){
      ctx.fillStyle = '#000'; ctx.fillRect(0,0,320,200);
      dibujarBanda();
    });

    setTimeout(function(){ location.reload(); }, 10 * 60 * 1000);
  }

  function mystify(){
    document.getElementById('fondo').style.background = '#000';
    var polis = [], cols = ['#3d8bff', '#ff4fd8', '#4fffb0', '#ffd24f'];
    for (var p = 0; p < 3; p++) {
      var pts = [];
      for (var k = 0; k < 4; k++) pts.push({ x: Math.random()*innerWidth, y: Math.random()*innerHeight, vx: (Math.random()*2+1)*(Math.random()<.5?-1:1), vy: (Math.random()*2+1)*(Math.random()<.5?-1:1) });
      polis.push({ pts: pts, rastro: [], col: cols[p] });
    }
    (function paso(){
      cx.fillStyle = 'rgba(0,0,0,0.12)'; cx.fillRect(0, 0, cv.width, cv.height);
      polis.forEach(function(po){
        po.pts.forEach(function(q){
          q.x += q.vx; q.y += q.vy;
          if (q.x < 0 || q.x > cv.width) q.vx = -q.vx;
          if (q.y < 0 || q.y > cv.height) q.vy = -q.vy;
        });
        cx.strokeStyle = po.col; cx.lineWidth = 2; cx.beginPath();
        po.pts.forEach(function(q, j){ if (j) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); });
        cx.closePath(); cx.stroke();
      });
      requestAnimationFrame(paso);
    })();
  }

  function rebote(){
    document.getElementById('fondo').style.background = '#000';
    var img = new Image(); img.src = '/admira-logo-retro.svg'; img.className = 'rebote';
    var caja = document.createElement('div'); caja.appendChild(img); document.body.appendChild(caja);
    var x = innerWidth*0.3, y = innerHeight*0.3, vx = 2.2, vy = 1.7, cols = ['#fff', '#7fb4ff', '#ffd24f', '#4fffb0', '#ff4fd8'], ci = 0;
    (function paso(){
      var w = img.width || innerWidth*0.16, h = img.height || w/2;
      x += vx; y += vy; var golpe = false;
      if (x < 0 || x + w > innerWidth) { vx = -vx; golpe = true; }
      if (y < 0 || y + h > innerHeight) { vy = -vy; golpe = true; }
      if (golpe) { ci = (ci + 1) % cols.length; img.style.filter = 'drop-shadow(0 0 18px ' + cols[ci] + ')'; }
      img.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      requestAnimationFrame(paso);
    })();
  }

  function volando(){
    estrellas(0.35);
    raiz.innerHTML = '<div class="clasico-centro"><img class="logo" src="/admira-logo-retro.svg" alt="AdmiraNeXT"><div class="kicker" style="font-size:3vh;letter-spacing:.4em;color:#9fc4ff">AdmiraNeXT</div></div>';
  }

  function admiratv(){
    var f = document.createElement('iframe');
    f.src = 'https://admira.tv/canal.html?screen=virtual-win95&circuit=itcrowd-win95&playerType=virtual&clean=1&mode=local&cam=0&shot=0&muted=1';
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#000';
    f.allow = 'autoplay';
    document.body.appendChild(f);
  }

  var tipo = D.saver || 'consejero';
  if (D.tipo === 'consejero' || D.tipo === 'leyenda' || !D.tipo) consejero();
  else if (tipo === 'mystify') mystify();
  else if (tipo === 'bounce') rebote();
  else if (tipo === 'admiratv') admiratv();
  else volando();
})();
</script>
</body>
</html>`;
}
