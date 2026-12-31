/* Cabeza animada de «Adaptación · Admira», provisional hasta disponer del vídeo realista.
 * Cada visema es una celda redibujada del consejero; en reposo se muestra el retrato original.
 * Para sustituirla por un vídeo realista basta con guardar su URL en idea.videoRealista
 * (o en VIDEOS_REALISTAS, por número de idea). El recuadro conserva siempre sus dimensiones.
 */
(function () {
  'use strict';
  var BASE = '/windows95/cabezas-adaptacion/', V = '?v=20261231-2';
  var FONDO_KEY = 'admira.adaptacion.fondo';
  // [persona, archivo, cuadrado de la cabeza en la sala, recorte propio del contenido]
  var CABEZAS = {
    'Elon Musk':     { slug: 'elon',     crop: [81.629,320.176,151.628], bbox: [87, 18, 425, 494] },
    'Jensen Huang':  { slug: 'jensen',   crop: [269.762,314.789,108.63], bbox: [61, 22, 465, 496], propio: true },
    'Mira Murati':   { slug: 'mira',     crop: [419.941,265.566,89.295], bbox: [34, 18, 479, 494], propio: true },
    'Jony Ive':      { slug: 'jony',     crop: [834.077,297.999,86.648], bbox: [78, 17, 434, 495] },
    'John Lasseter': { slug: 'lasseter', crop: [928.788,319.991,117.711], bbox: [68, 18, 444, 494] },
    'Steve Jobs':    { slug: 'jobs',     crop: [79.013,301.177,126.895], bbox: [71, 17, 438, 495] },
    'Steve Wozniak': { slug: 'wozniak',  crop: [233.002,249.086,119.662], bbox: [91, 18, 421, 494] },
    'Walt Disney':   { slug: 'disney',   crop: [1014.419,239.845,131.317], bbox: [93, 18, 419, 494] },
    'George Lucas':  { slug: 'lucas',    crop: [1180.281,317.442,124.524], bbox: [63, 18, 449, 494] },
    'Carlos Silva':  { slug: 'carlos',   crop: [602.207,236.066,109.274], bbox: [78, 18, 434, 494], propio: true }
  };
  var VIDEOS_REALISTAS = {
    // 3337: '/windows95/cabezas-adaptacion/3337-realista.mp4'
  };
  var ALIAS = {
    elon:'Elon Musk', musk:'Elon Musk', 'musk grokbot':'Elon Musk',
    jensen:'Jensen Huang', huang:'Jensen Huang', mira:'Mira Murati', murati:'Mira Murati',
    jony:'Jony Ive', ive:'Jony Ive', lasseter:'John Lasseter', john:'John Lasseter',
    jobs:'Steve Jobs', wozniak:'Steve Wozniak', woz:'Steve Wozniak',
    disney:'Walt Disney', lucas:'George Lucas', carlos:'Carlos Silva',
    'carlos silva santin':'Carlos Silva', arquitecto:'Carlos Silva', 'el arquitecto':'Carlos Silva'
  };
  function plano(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function identificar(c) {
    if (!c) return '';
    var L = window.ADMIRA_LABIOS;
    var candidatos = typeof c === 'string' ? [c] : [c.persona, c.idea && (c.idea.consejero), c.persona ? '' : c.id, c.id, c.corto];
    // c.id puede ser un identificador propio de la idea; solo se aceptan coincidencias conocidas.
    for (var i = 0; i < candidatos.length; i++) {
      var n = plano(candidatos[i]); if (!n) continue;
      if (Object.prototype.hasOwnProperty.call(ALIAS, n)) return ALIAS[n];
      var keys = Object.keys(CABEZAS);
      for (var j = 0; j < keys.length; j++) if (plano(keys[j]) === n) return keys[j];
    }
    if (typeof c === 'object' && c.mesa === 'arquitecto') return 'Carlos Silva';
    if (typeof c === 'object' && L && c.persona) { var p = L.persona(c.persona); if (CABEZAS[p]) return p; }
    return '';
  }
  function urlSegura(u) {
    u = typeof u === 'string' ? u.trim() : '';
    if (!u) return '';
    if (u.charAt(0) === '/' && u.charAt(1) !== '/') return u;
    try { var x = new URL(u, location.href); return x.protocol === 'https:' && /^https:/i.test(u) ? x.href : ''; } catch (e) { return ''; }
  }
  var IDX = { MBP:0, FV:1, S:2, SH:2, E:3, I:3, A:4, O:5, U:5 };
  var cache = {};
  function imagen(src) {
    if (!cache[src]) cache[src] = new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { delete cache[src]; reject(new Error('imagen no disponible')); };
      im.src = src;
    });
    return cache[src];
  }

  function crear() {
    var marco = document.getElementById('adaptacionVideo');
    if (!marco) return null;
    var canvas = document.getElementById('adaptacionCabeza');
    var real = document.getElementById('adaptacionRealista');
    var original = document.getElementById('video');
    var izq = document.getElementById('adaptacion'), der = document.getElementById('original');
    var ctx = canvas.getContext('2d');
    var tmp = document.createElement('canvas'); tmp.width = tmp.height = 512;
    var tx = tmp.getContext('2d');
    var actual = null, cabeza = null, tira = null, cel = [0,0,512], gen = 0;
    var hablando = false, pausado = false, reloj = null;
    var pasos = [], total = 0, inicio = 0, acumulado = 0, audio = null, audioInicio = 0, desfaseAudio = 0;
    var textoActual = '', limite = 0, dibujado = null, ultimo = 0;
    var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    function pintar(vis) {
      vis = vis || 'rest';
      marco.dataset.visema = vis;
      marco.dataset.estado = hablando && !pausado ? 'hablando' : pausado ? 'pausa' : 'reposo';
      if (!cabeza || !actual) return;
      var balanceo = hablando && !pausado && !reduce ? Math.sin(transcurrido() / 320) : 0;
      var clave = vis + ':' + (reduce || !hablando || pausado ? '0' : balanceo.toFixed(2));
      if (clave === dibujado) return;
      dibujado = clave;
      tx.setTransform(1,0,0,1,0,0);
      tx.globalCompositeOperation = 'source-over';
      tx.clearRect(0,0,512,512);
      tx.drawImage(cabeza,0,0,512,512);
      if (tira && Object.prototype.hasOwnProperty.call(IDX, vis)) {
        var w = tira.naturalWidth / 6;
        tx.drawImage(tira, IDX[vis] * w, 0, w, tira.naturalHeight, cel[0], cel[1], cel[2], cel[2]);
        // La boca y la mandíbula redibujadas quedan dentro de la silueta de la cabeza.
        tx.globalCompositeOperation = 'destination-in';
        tx.drawImage(cabeza,0,0,512,512);
        tx.globalCompositeOperation = 'source-over';
      }
      ctx.clearRect(0,0,canvas.width,canvas.height);
      var b = actual.bbox, bw = b[2]-b[0], bh = b[3]-b[1];
      var k = Math.min(canvas.width * .96 / bw, canvas.height * .88 / bh);
      ctx.save();
      ctx.translate(canvas.width/2, canvas.height/2);
      ctx.rotate(balanceo * .009);
      ctx.translate(0, -Math.abs(balanceo) * 2);
      ctx.drawImage(tmp, -(b[0]+bw/2)*k, -(b[1]+bh/2)*k, 512*k, 512*k);
      ctx.restore();
    }

    function transcurrido() {
      if (audio && isFinite(audio.currentTime)) return Math.max(0, (audio.currentTime-audioInicio)*1000 + desfaseAudio);
      return acumulado + (hablando && !pausado ? performance.now()-inicio : 0);
    }
    function linea(t, ms) {
      var L = window.ADMIRA_LABIOS;
      var tl = L && L.timeline ? L.timeline(t, /^(en)/i.test(idioma) ? 'en' : 'es-ES', 1, true) : [];
      var suma = tl.reduce(function (a,e) { return a+e.d; },0);
      var factor = ms > 0 && suma > 0 ? ms/suma : 1;
      var at = 0;
      pasos = tl.map(function (e) { var p={v:e.v,desde:at,hasta:at+e.d*factor}; at=p.hasta; return p; });
      total = at;
    }
    var idioma = 'es-ES';

    function detenerReloj() { if (reloj) clearInterval(reloj); reloj=null; }
    function parar() {
      hablando=false; pausado=false; detenerReloj();
      audio=null; pasos=[]; total=0; acumulado=0; limite=0;
      try { real.pause(); } catch(e) {}
      pintar('rest');
    }
    function tick() {
      if (!hablando || pausado) return;
      var t=transcurrido();
      if (limite && t >= limite) { parar(); return; }
      if (audio && isFinite(audio.duration) && audio.duration>0 && !duracionAjustada) {
        duracionAjustada=true;
        linea(textoActual, Math.max(300,(audio.duration-audioInicio)*1000));
      }
      var ahora=performance.now();
      if (ahora-ultimo < 30) return;
      ultimo=ahora;
      var vis='rest', pos=t;
      // Si la voz continúa un poco más de lo previsto, sigue articulando hasta que termine.
      if (!limite && total>0 && pos>=total) pos=pos%total;
      for (var i=0;i<pasos.length;i++) { if(pos>=pasos[i].desde && pos<pasos[i].hasta){vis=pasos[i].v;break;} }
      pintar(vis);
    }
    var duracionAjustada=false;
    function hablar(t, o) {
      o=o||{};
      parar();
      textoActual=String(t||''); if(!textoActual.trim())return;
      idioma=o.lang||'es-ES';
      audio=o.audio && isFinite(o.audio.currentTime) ? o.audio : null;
      audioInicio=audio ? audio.currentTime : 0;
      desfaseAudio=0;
      var ms=Number(o.duracionMs)||0;
      duracionAjustada=!!(audio && isFinite(audio.duration) && audio.duration>0);
      if(duracionAjustada)ms=Math.max(300,(audio.duration-audioInicio)*1000);
      linea(textoActual,ms);
      limite=Number(o.limiteMs)||0;
      hablando=true;pausado=false;acumulado=0;inicio=performance.now();ultimo=0;
      if(marco.dataset.tipo==='video'){
        if(!o.continuar){try{real.currentTime=0;}catch(e){}}
        reproducirReal();
      }
      reloj=setInterval(tick,33);
      tick();
    }
    function reproducirReal() {
      try { var p=real.play(); if(p&&p.catch)p.catch(function(){}); } catch(e) {}
    }
    function pausar() {
      if(!hablando||pausado)return;
      acumulado=transcurrido();
      // Conserva el tiempo transcurrido aunque el audio cambie de posición.
      if(audio)desfaseAudio=acumulado-(audio.currentTime-audioInicio)*1000;
      pausado=true;detenerReloj();
      try{real.pause();}catch(e){}
      pintar('rest');
    }
    function continuar() {
      if(!hablando||!pausado)return;
      pausado=false;inicio=performance.now();
      if(marco.dataset.tipo==='video')reproducirReal();
      detenerReloj();reloj=setInterval(tick,33);tick();pintar(marco.dataset.visema||'rest');
    }
    window.addEventListener('admira:labios',function(e){
      var d=e.detail||{};
      if(!hablando||pausado||audio||limite||!actual||d.accion!=='palabra')return;
      if(identificar(String(d.persona||''))!==actual.nombre)return;
      var texto=String(d.texto||textoActual), at=Number(d.charIndex);
      if(!isFinite(at)||at<0||at>=texto.length)return;
      var resto=texto.slice(at);
      var restante=duracionPrevista();
      linea(resto,restante);
      acumulado=0;inicio=performance.now();
    });
    // Duración restante estimada para reajustar con los límites de palabra del navegador.
    var finPrevisto=0, pausaDesde=0;
    function duracionPrevista(){return Math.max(0,finPrevisto-performance.now());}

    var fondo=document.getElementById('adaptacionFondo');
    var botonFondo=document.getElementById('adaptacionFondoBoton');
    var controlesFondo=document.getElementById('adaptacionControles');
    var espacioOriginal=document.getElementById('originalEspacio');
    var conFondo=true;
    try{conFondo=window.localStorage.getItem(FONDO_KEY)!=='0';}catch(e){}
    function aplicarFondo(){
      marco.dataset.fondo=conFondo?'1':'0';
      fondo.hidden=!defFondo();
      if(botonFondo){
        botonFondo.setAttribute('aria-pressed',conFondo?'true':'false');
        botonFondo.title=conFondo?'Con fondo. Pulsa para quitar el fondo':'Sin fondo. Pulsa para poner el fondo';
        var rayo=document.getElementById('adaptacionFondoRayo');
        if(rayo)rayo.style.display=conFondo?'none':'';
      }
      var disponible=!!actual&&marco.dataset.tipo!=='video'&&!marco.hidden;
      controlesFondo.hidden=!disponible;
      espacioOriginal.hidden=!disponible;
      original.style.marginBottom=disponible?'0':'';
      marco.style.marginBottom=disponible?'0':'8px';
      canvas.style.filter=conFondo?'drop-shadow(0 3px 5px rgba(0,0,0,.28))':'none';
    }
    function defFondo(){return !!(actual&&fondo.getAttribute('src'));}
    botonFondo.addEventListener('click',function(e){
      e.preventDefault();e.stopPropagation();
      conFondo=!conFondo;
      try{window.localStorage.setItem(FONDO_KEY,conFondo?'1':'0');}catch(err){}
      aplicarFondo();
    });
    ['dblclick','pointerdown','mousedown'].forEach(function(tipo){
      botonFondo.addEventListener(tipo,function(e){e.stopPropagation();if(tipo==='dblclick')e.preventDefault();});
    });
    ['keydown','keyup'].forEach(function(tipo){
      botonFondo.addEventListener(tipo,function(e){
        if(e.key===' '||e.key==='Enter')e.stopPropagation();
      });
    });
    window.addEventListener('storage',function(e){
      if(e.key===FONDO_KEY||e.key===null){conFondo=e.newValue!=='0';aplicarFondo();}
    });
    fondo.addEventListener('error',function(){fondo.hidden=true;});

    function usarDibujo() {
      marco.dataset.tipo='dibujo';
      real.hidden=true;canvas.hidden=false;
    }
    function limpiarVideo(){
      try{real.pause();}catch(e){}
      if(real.getAttribute('src')){real.removeAttribute('src');try{real.load();}catch(e){}}
    }
    real.addEventListener('error',function(){
      if(marco.dataset.tipo!=='video')return;
      limpiarVideo();usarDibujo();dibujado=null;pintar(marco.dataset.visema);
      if(!actual)marco.hidden=true;
      aplicarFondo();
      igualar();
    });

    function mostrar(c) {
      parar();limpiarVideo();gen++;
      var mio=gen;
      cabeza=null;tira=null;dibujado=null;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      var nombre=identificar(c), def=CABEZAS[nombre]||null;
      actual=def?Object.assign({nombre:nombre},def):null;
      var idea=(c&&c.idea)||{};
      var url=urlSegura(idea.videoRealista||VIDEOS_REALISTAS[idea.pieza]);
      marco.hidden=false;
      marco.dataset.persona=nombre;
      marco.dataset.lista='0';
      canvas.setAttribute('aria-label',nombre?'Cabeza animada de '+nombre+' explicando la idea':'Explicación de la idea');
      usarDibujo();
      if(def){
        var L=window.ADMIRA_LABIOS, C=L&&L.CELS[nombre], src='';
        if(def.propio){
          src=BASE+def.slug+'-visemas.webp'+V;
          if(def.slug==='carlos'){
            var k=512/def.crop[2];
            cel=[(642-def.crop[0])*k,(309-def.crop[1])*k,32*k];
          }else cel=[0,0,512];
        }else if(C){
          var f=512/def.crop[2];
          src='/assets/labios-cels/'+C[0]+'.webp';
          cel=[(C[1]-def.crop[0])*f,(C[2]-def.crop[1])*f,C[3]*f];
        }
        Promise.all([imagen(BASE+def.slug+'.webp'+V),src?imagen(src):Promise.resolve(null)]).then(function(r){
          if(mio!==gen)return;
          cabeza=r[0];tira=r[1];dibujado=null;marco.dataset.lista='1';
          pintar(hablando&&!pausado?marco.dataset.visema:'rest');
        }).catch(function(){});
      }
      if(url){
        marco.dataset.tipo='video';real.hidden=false;canvas.hidden=true;
        real.setAttribute('src',url);
      }
      if(!def&&!url)marco.hidden=true;
      if(def)fondo.setAttribute('src',BASE+'fondo-'+def.slug+'.webp'+V);
      else fondo.removeAttribute('src');
      aplicarFondo();
      igualar();
      if(window.requestAnimationFrame)requestAnimationFrame(igualar);
    }
    function limpiar(){
      parar();limpiarVideo();gen++;actual=null;cabeza=null;tira=null;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      marco.hidden=true;marco.dataset.persona='';marco.dataset.lista='0';
      fondo.removeAttribute('src');aplicarFondo();
    }

    var igualando=false;
    function posicion(el,panel){return el.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop;}
    function igualar(){
      if(igualando)return;
      igualando=true;
      try{
        marco.style.marginTop='2px';original.style.marginTop='2px';
        marco.style.width='';marco.style.height='';original.style.width='';original.style.height='';
        izq.style.minHeight='';der.style.minHeight='';
        if(marco.hidden)return;
        var si=getComputedStyle(izq),sd=getComputedStyle(der);
        var wi=izq.clientWidth-parseFloat(si.paddingLeft)-parseFloat(si.paddingRight);
        var wd=der.clientWidth-parseFloat(sd.paddingLeft)-parseFloat(sd.paddingRight);
        if(wi<=0||wd<=0)return;
        var w=Math.min(170,wi*.46,wd*.46);
        var h=w*16/9;
        [marco,original].forEach(function(el){el.style.width=w+'px';el.style.height=h+'px';});
        // Corregir la posición real, teniendo en cuenta los márgenes que se fusionan.
        for(var i=0;i<4;i++){
          var a=posicion(marco,izq),b=posicion(original,der),delta=a-b;
          if(Math.abs(delta)<.25)break;
          var el=delta>0?original:marco;
          var actualMargen=parseFloat(el.style.marginTop)||2;
          // El margen superior del vídeo puede fusionarse con el párrafo anterior.
          var previo=el.previousElementSibling;
          var margenPrevio=previo?(parseFloat(getComputedStyle(previo).marginBottom)||0):0;
          el.style.marginTop=(Math.max(actualMargen,margenPrevio)+Math.abs(delta))+'px';
        }
        if(window.innerWidth>=520){
          var alto=Math.max(izq.getBoundingClientRect().height,der.getBoundingClientRect().height);
          izq.style.minHeight=alto+'px';der.style.minHeight=alto+'px';
        }
      }finally{igualando=false;}
    }
    if(window.ResizeObserver){
      var ro=new ResizeObserver(function(){igualar();});
      [izq,der,document.getElementById('adtitulo'),document.getElementById('ortitulo'),document.getElementById('orcanal')].forEach(function(el){if(el)ro.observe(el);});
    }
    window.addEventListener('resize',igualar);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(igualar);

    function empezar(t,o){
      hablar(t,o);
      var ms=o&&Number(o.duracionMs);
      if(audio&&isFinite(audio.duration)&&audio.duration>0)ms=(audio.duration-audioInicio)*1000;
      finPrevisto=performance.now()+(ms||total);
    }
    function suspender(){if(hablando&&!pausado){pausaDesde=performance.now();pausar();}}
    function reanudar(){if(hablando&&pausado){finPrevisto+=performance.now()-pausaDesde;continuar();}}
    return {mostrar:mostrar,limpiar:limpiar,hablar:empezar,parar:parar,pausar:suspender,continuar:reanudar,igualar:igualar,
      estado:function(){return {persona:actual&&actual.nombre,hablando:hablando,pausado:pausado,lista:!!cabeza,visema:marco.dataset.visema,tipo:marco.dataset.tipo};}};
  }
  window.AdmiraCabezaAdaptacion={crear:crear,identificar:identificar,CABEZAS:CABEZAS};
})();
