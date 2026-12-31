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
</style>
</head>
<body>
<div id="fondo"></div>
<canvas id="lienzo"></canvas>
<div id="raiz"></div>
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

  function consejero(){
    estrellas(0.18);
    var c = D.consejero || {}, i = D.idea;
    var idea = i ? ('<div class="idea"><div class="pieza">Idea del día' + (i.deHoy ? '' : ' · última idea') + (i.pieza ? ' · #' + e(i.pieza) : '') + '</div>'
      + '<h2 class="titulo">' + e(i.titulo) + '</h2>'
      + (i.lema ? '<div class="lema">«' + e(i.lema) + '»</div>' : '')
      + (i.resumen ? '<p class="resumen">' + e(i.resumen) + '</p>' : '') + '</div>')
      : '<div class="idea"><div class="pieza">Idea del día</div><h2 class="titulo">Hoy todavía no hay idea publicada</h2></div>';
    raiz.innerHTML = '<div class="escena"><div class="retrato">' + (c.retrato ? '<img src="' + e(c.retrato) + '" alt="' + e(c.nombre) + '">' : '') + '</div>'
      + '<div class="texto"><div class="kicker">La idea del día</div><h1 class="nombre">' + e(c.nombre) + '</h1>'
      + (c.cargo ? '<div class="cargo">' + e(c.cargo) + '</div>' : '') + idea
      + '<div class="fecha">' + e(D.fechaLarga || D.fecha) + '</div></div></div>';
    // Cada 10 min se vuelve a pedir: si cambia el día, cambia la idea (y el consejero del equipo).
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
