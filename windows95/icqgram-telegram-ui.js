/* ICQGram estilo Telegram con aspecto ICQ (Carlos pt1454u, 31-12-2026).
   Piezas comunes para el Live (Telegram personal) y los chats internos: clip con vista previa, arrastrar y soltar,
   pegar, emojis con categorías y recientes, GIF locales (sin proveedor externo) y stickers de Admirito y Bugito. */
(function (root) {
  'use strict';
  if (root.IcqgramTG) return;
  var MAX = 20 * 1024 * 1024;
  var BLOQ = /\.(exe|dll|com|bat|cmd|msi|msp|scr|pif|cpl|hta|jar|js|mjs|vbs|vbe|wsf|ps1|sh|apk|dmg|pkg|lnk|reg|svg|html?|php)$/i;

  var EMOJIS = {
    'Recientes': [],
    'Caritas': ['😀','😃','😄','😁','😆','😅','😂','🤣','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😋','😜','🤪','🤗','🤔','🤨','😐','😑','🙄','😏','😴','😌','😷','🤒','🤕','🥳','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😢','😭','😱','😖','😞','😤','😡','🤬','🤯'],
    'Gestos': ['👍','👎','👌','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','👇','✋','🤚','🖐️','🖖','👋','🤝','🙏','✍️','💪','👏','🙌','👐','🤲','🫶','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❣️','💕','💖','💯','💢','💥','💫','💦','💨'],
    'Objetos': ['🎉','🎊','🎁','🏆','🥇','⭐','🌟','✨','🔥','💡','📌','📎','📁','📂','📄','📊','📈','📉','📅','📆','📝','✏️','📷','🎥','📺','💻','🖥️','⌨️','🖱️','📱','☎️','📞','🔋','🔌','💾','💿','⏰','⌛','🔒','🔑','🔔','📣','📢','💬','🗨️'],
    'Admira': ['🤖','👾','🌸','🌼','🌻','🚀','🛰️','🛒','🏪','🏨','🎬','🎮','🕹️','🧩','🎯','✅','❌','⚠️','❓','❗','☑️','🔴','🟢','🟡','🔵','⚪','⚫','▶️','⏸️','⏹️','🔁','🔀']
  };
  var GIFS = [
    ['hola', 'hola saludar mano'], ['ok', 'ok vale hecho correcto'], ['aplausos', 'aplausos bravo bien'],
    ['fiesta', 'fiesta celebrar celebracion'], ['estrella', 'estrella brillo'], ['flor-icq', 'flor icq margarita']
  ];
  var STICKERS = [['admirito', 'Admirito'], ['bugito', 'Bugito']];

  function tam(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  }
  function claseDe(tipo, nombre) {
    tipo = String(tipo || '').toLowerCase(); nombre = String(nombre || '').toLowerCase();
    if (tipo === 'image/gif' || /\.gif$/.test(nombre)) return 'gif';
    if (tipo.indexOf('image/') === 0) return 'imagen';
    if (tipo.indexOf('video/') === 0) return 'video';
    if (tipo.indexOf('audio/') === 0) return 'audio';
    return 'archivo';
  }
  function validar(file) {
    if (!file) return 'No hay fichero';
    if (BLOQ.test(file.name || '')) return 'Ese tipo de fichero no se puede adjuntar';
    if (file.size > MAX) return 'El fichero supera el límite de 20 MB';
    if (!file.size) return 'El fichero está vacío';
    return '';
  }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  var ICONOS = {
    clip: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 4.5v6a2.5 2.5 0 0 1-5 0V3.8a1.6 1.6 0 0 1 3.2 0v6.4a.7.7 0 0 1-1.4 0V5" fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="round"/></svg>',
    video: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4" width="9" height="8" rx="1.2" fill="#2c6fb8" stroke="#000" stroke-width="1"/><polygon points="10.8,6.5 14.5,4.5 14.5,11.5 10.8,9.5" fill="#ffd83b" stroke="#000" stroke-width="1" stroke-linejoin="round"/></svg>',
    emoji: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#ffd83b" stroke="#806000"/><circle cx="5.8" cy="6.5" r="1" fill="#000"/><circle cx="10.2" cy="6.5" r="1" fill="#000"/><path d="M4.8 9.3c1.6 2.4 4.8 2.4 6.4 0" fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round"/></svg>',
    gif: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="3" width="14" height="10" fill="#fff" stroke="#000080"/><text x="8" y="10.6" font-size="6.5" font-family="Tahoma,Arial" font-weight="bold" text-anchor="middle" fill="#000080">GIF</text></svg>',
    sticker: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h11v7l-4 4h-7z" fill="#fff" stroke="#000"/><path d="M9.5 13.5v-4h4" fill="#d0d0d0" stroke="#000"/><circle cx="6" cy="6.5" r=".9" fill="#000"/><circle cx="10" cy="6.5" r=".9" fill="#000"/><path d="M5.5 8.8c1.3 1.4 3.7 1.4 5 0" fill="none" stroke="#000"/></svg>'
  };

  function recientes() { try { return JSON.parse(localStorage.getItem('icqgram.emoji.recientes') || '[]').filter(function (x) { return typeof x === 'string'; }).slice(0, 24); } catch (e) { return []; } }
  function guardarReciente(e) { try { var r = recientes().filter(function (x) { return x !== e; }); r.unshift(e); localStorage.setItem('icqgram.emoji.recientes', JSON.stringify(r.slice(0, 24))); } catch (x) {} }

  var idiomaLive = null;
  root.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.data && e.data.type === 'icqgram-live:language' && (e.data.lang === 'en' || e.data.lang === 'es')) idiomaLive = e.data.lang;
  });
  function ingles() {
    if (idiomaLive) return idiomaLive === 'en';
    try { if (root.AdmiraIdioma && root.AdmiraIdioma.lang) return root.AdmiraIdioma.lang() === 'en'; } catch (e) {}
    try { if (root.parent !== root && root.parent.AdmiraIdioma) return root.parent.AdmiraIdioma.lang() === 'en'; } catch (e) {}
    return /^en/i.test(document.documentElement.lang || '') || new URLSearchParams(location.search).get('lang') === 'en';
  }
  var EN = {
    'Adjuntar fichero (o arrástralo, o pega una imagen)': 'Attach a file (or drag it, or paste an image)',
    'Enviar vídeo (MP4, MOV, WebM · máx. 20 MB)': 'Send video (MP4, MOV, WebM · max 20 MB)',
    'Elige un vídeo (MP4, MOV o WebM)': 'Select a video file (MP4, MOV or WebM)',
    'Descargar': 'Download',
    'Vídeo': 'Video',
    'Stickers de Admirito y Bugito': 'Admirito and Bugito stickers',
    'Recientes': 'Recent', 'Caritas': 'Smileys', 'Gestos': 'Gestures', 'Objetos': 'Objects',
    'Aquí aparecerán los emojis que uses': 'Emojis you use will appear here',
    'Buscar GIF…': 'Search GIF…', 'Buscar GIF': 'Search GIF',
    'Subir mi GIF…': 'Upload my GIF…',
    'GIF propios de Admira. Sin proveedor externo de búsqueda.': "Admira's own GIFs. No external search provider.",
    'Ningún GIF coincide': 'No matching GIFs',
    'No hay fichero': 'No file',
    'Ese tipo de fichero no se puede adjuntar': 'This type of file cannot be attached',
    'El fichero supera el límite de 20 MB': 'The file exceeds the 20 MB limit',
    'El fichero está vacío': 'The file is empty'
  };
  function tr(t) { return ingles() && Object.prototype.hasOwnProperty.call(EN, t) ? EN[t] : t; }

  function vacio(t) { var n = el('div', 'icqtg-vacio', tr(t)); n.setAttribute('data-icqtg-es', t); return n; }
  /* Monta la barra de herramientas junto a un cuadro de texto.
     opts: { barra: elemento donde insertar, input: campo de texto, zona: elemento que recibe soltar/pegar,
             alAdjuntar(file, clase), estado(txt) } */
  function montar(opts) {
    var barra = opts.barra;
    if (!barra || barra.getAttribute('data-icqtg') === '1') return null;
    barra.setAttribute('data-icqtg', '1');
    var file = el('input'); file.type = 'file'; file.hidden = true; file.className = 'icqtg-file';
    var videoFile = el('input'); videoFile.type = 'file'; videoFile.hidden = true; videoFile.className = 'icqtg-video-file'; videoFile.accept = 'video/mp4,video/quicktime,video/webm,video/x-m4v,video/*';
    var botones = {};
    [['clip', 'Adjuntar fichero (o arrástralo, o pega una imagen)'], ['video', 'Enviar vídeo (MP4, MOV, WebM · máx. 20 MB)'], ['emoji', 'Emojis'], ['gif', 'GIF'], ['sticker', 'Stickers de Admirito y Bugito']].forEach(function (b) {
      var btn = el('button', 'btn icqtg-btn icqtg-' + b[0]); btn.type = 'button'; btn.title = tr(b[1]); btn.setAttribute('aria-label', tr(b[1])); btn.innerHTML = ICONOS[b[0]];
      barra.appendChild(btn); botones[b[0]] = btn;
    });
    barra.appendChild(file);
    barra.appendChild(videoFile);
    var panel = null;
    function cerrar() { if (panel) { panel.remove(); panel = null; } }
    var titulos = {};
    function sincronizarIdioma() {
      ['clip', 'video', 'emoji', 'gif', 'sticker'].forEach(function (k) {
        var b = botones[k]; if (!b) return;
        if (!titulos[k]) titulos[k] = datos[k];
        var txt = tr(titulos[k]);
        if (b.title !== txt) { b.title = txt; b.setAttribute('aria-label', txt); }
      });
      if (panel) {
        Array.prototype.forEach.call(panel.querySelectorAll('.icqtg-tab'), function (t) { var v = tr(t.getAttribute('data-cat')); if (t.textContent !== v) t.textContent = v; });
        Array.prototype.forEach.call(panel.querySelectorAll('.icqtg-subir, .icqtg-nota, .icqtg-vacio'), function (t) {
          var orig = t.getAttribute('data-icqtg-es') || t.__icqtgOriginal || t.textContent; t.__icqtgOriginal = orig;
          var v = tr(orig); if (t.textContent !== v) t.textContent = v;
        });
        var q = panel.querySelector('.icqtg-buscar');
        if (q) { q.placeholder = tr('Buscar GIF…'); q.setAttribute('aria-label', tr('Buscar GIF')); }
      }
    }
    var datos = { clip: 'Adjuntar fichero (o arrástralo, o pega una imagen)', emoji: 'Emojis', gif: 'GIF', sticker: 'Stickers de Admirito y Bugito' };
    function abrir(nodo) { cerrar(); panel = nodo;
    var invertir = {}; Object.keys(EN).forEach(function (k) { invertir[EN[k]] = k; });
    Array.prototype.forEach.call(panel.querySelectorAll('.icqtg-subir, .icqtg-nota'), function (t) { t.__icqtgOriginal = invertir[t.textContent] || t.textContent; });
    (opts.panelEn || barra.parentNode).appendChild(panel); }
    botones.clip.addEventListener('click', function () { cerrar(); file.click(); });
    botones.video.addEventListener('click', function () { cerrar(); videoFile.click(); });
    videoFile.addEventListener('change', function () {
      var f = videoFile.files && videoFile.files[0];
      videoFile.value = '';
      if (!f) return;
      var esVid = /^video\//i.test(f.type || '') || /\.(mp4|mov|webm|m4v|ogv|avi|3gp)$/i.test(f.name || '');
      if (!esVid) { opts.estado && opts.estado(tr('Elige un vídeo (MP4, MOV o WebM)')); return; }
      elegir(f, 'video');
    });
    file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; if (f) elegir(f); });
    function elegir(f, clase) {
      var err = validar(f);
      if (err) { opts.estado && opts.estado(tr(err)); return; }
      opts.alAdjuntar && opts.alAdjuntar(f, clase || claseDe(f.type, f.name));
    }
    function insertar(txt) {
      var i = (opts.getInput && opts.getInput()) || opts.input; if (!i) return;
      var a = i.selectionStart, b = i.selectionEnd;
      if (typeof a === 'number') { i.value = i.value.slice(0, a) + txt + i.value.slice(b); i.selectionStart = i.selectionEnd = a + txt.length; }
      else i.value += txt;
      try { i.focus(); } catch (e) {}
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }
    botones.emoji.addEventListener('click', function () {
      if (panel && panel.classList.contains('icqtg-emojis')) { cerrar(); return; }
      var p = el('div', 'icqtg-panel icqtg-emojis'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Emojis');
      var tabs = el('div', 'icqtg-tabs'), cuerpo = el('div', 'icqtg-rejilla');
      var cats = Object.keys(EMOJIS);
      function pintar(cat) {
        cuerpo.replaceChildren();
        var lista = cat === 'Recientes' ? recientes() : EMOJIS[cat];
        if (!lista.length) cuerpo.appendChild(vacio('Aquí aparecerán los emojis que uses'));
        lista.forEach(function (e) {
          var b = el('button', 'icqtg-emoji', e); b.type = 'button'; b.title = e;
          b.addEventListener('click', function () { insertar(e); guardarReciente(e); });
          cuerpo.appendChild(b);
        });
        Array.prototype.forEach.call(tabs.children, function (t) { t.classList.toggle('on', t.getAttribute('data-cat') === cat); });
      }
      cats.forEach(function (c) { var t = el('button', 'icqtg-tab', tr(c)); t.type = 'button'; t.setAttribute('data-cat', c); t.addEventListener('click', function () { pintar(c); }); tabs.appendChild(t); });
      p.appendChild(tabs); p.appendChild(cuerpo);
      abrir(p); pintar(recientes().length ? 'Recientes' : 'Caritas');
    });
    botones.gif.addEventListener('click', function () {
      if (panel && panel.classList.contains('icqtg-gifs')) { cerrar(); return; }
      var p = el('div', 'icqtg-panel icqtg-gifs'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'GIF');
      var buscar = el('input', 'icqtg-buscar'); buscar.type = 'search'; buscar.placeholder = tr('Buscar GIF…'); buscar.setAttribute('aria-label', tr('Buscar GIF'));
      var rej = el('div', 'icqtg-rejilla icqtg-rejilla-gif');
      var subir = el('button', 'btn icqtg-subir', tr('Subir mi GIF…')); subir.type = 'button';
      var nota = el('div', 'icqtg-nota', tr('GIF propios de Admira. Sin proveedor externo de búsqueda.'));
      function pintar() {
        var q = buscar.value.trim().toLowerCase(); rej.replaceChildren();
        GIFS.filter(function (g) { return !q || (g[0] + ' ' + g[1]).indexOf(q) >= 0; }).forEach(function (g) {
          var b = el('button', 'icqtg-gif'); b.type = 'button'; b.title = g[0];
          var im = el('img'); im.src = '/windows95/icqgram-gifs/' + g[0] + '.gif'; im.alt = g[0]; b.appendChild(im);
          b.addEventListener('click', function () {
            cerrar();
            fetch(im.src, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('gif'); return r.blob(); })
              .then(function (bl) { elegir(new File([bl], g[0] + '.gif', { type: 'image/gif' }), 'gif'); })
              .catch(function () { opts.estado && opts.estado('No se pudo cargar el GIF'); });
          });
          rej.appendChild(b);
        });
        if (!rej.children.length) rej.appendChild(vacio('Ningún GIF coincide'));
      }
      buscar.addEventListener('input', pintar);
      subir.addEventListener('click', function () { cerrar(); file.accept = 'image/gif,video/mp4'; file.click(); setTimeout(function () { file.accept = ''; }, 0); });
      p.appendChild(buscar); p.appendChild(rej); var pie = el('div', 'icqtg-pie'); pie.appendChild(subir); pie.appendChild(nota); p.appendChild(pie);
      abrir(p); pintar(); try { buscar.focus(); } catch (e) {}
    });
    botones.sticker.addEventListener('click', function () {
      if (panel && panel.classList.contains('icqtg-stickers')) { cerrar(); return; }
      var p = el('div', 'icqtg-panel icqtg-stickers'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Stickers');
      var rej = el('div', 'icqtg-rejilla icqtg-rejilla-gif');
      STICKERS.forEach(function (s) {
        var b = el('button', 'icqtg-gif'); b.type = 'button'; b.title = s[1];
        var im = el('img'); im.src = '/windows95/icqgram-stickers/' + s[0] + '.png'; im.alt = s[1]; b.appendChild(im);
        b.addEventListener('click', function () {
          cerrar();
          fetch(im.src, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('sticker'); return r.blob(); })
            .then(function (bl) { elegir(new File([bl], s[0] + '.png', { type: 'image/png' }), 'sticker'); })
            .catch(function () { opts.estado && opts.estado('No se pudo cargar el sticker'); });
        });
        rej.appendChild(b);
      });
      p.appendChild(rej); abrir(p);
    });
    var zona = opts.zona;
    if (zona) {
      zona.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); zona.classList.add('icqtg-soltar'); } });
      zona.addEventListener('dragleave', function () { zona.classList.remove('icqtg-soltar'); });
      zona.addEventListener('drop', function (e) {
        zona.classList.remove('icqtg-soltar');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) { e.preventDefault(); elegir(f); }
      });
      zona.addEventListener('paste', function (e) {
        var items = e.clipboardData && e.clipboardData.files;
        if (items && items.length) { e.preventDefault(); e.stopImmediatePropagation(); elegir(items[0]); }
      }, true);
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    document.addEventListener('mousedown', function (e) { if (panel && !panel.contains(e.target) && !barra.contains(e.target)) cerrar(); });
    setInterval(sincronizarIdioma, 500);
    return { botones: botones, cerrar: cerrar, elegir: elegir };
  }

  /* Vista previa antes de enviar. Devuelve el elemento; onQuitar al pulsar ×. */
  function vistaPrevia(file, clase, onQuitar) {
    var caja = el('div', 'icqtg-previa');
    var url = '';
    if (/^(imagen|gif|sticker|video)$/.test(clase)) {
      url = URL.createObjectURL(file);
      var vidEl = null;
      if (clase === 'video') { vidEl = el('video'); vidEl.src = url; vidEl.muted = true; vidEl.playsInline = true; vidEl.preload = 'metadata'; caja.appendChild(vidEl); }
      else { var im = el('img'); im.src = url; im.alt = file.name; if (clase === 'sticker') im.className = 'sticker'; caja.appendChild(im); }
    } else {
      caja.appendChild(el('span', 'icqtg-icono-fichero', clase === 'audio' ? '♪' : '📄'));
    }
    var info = el('span', 'icqtg-previa-info');
    info.appendChild(el('b', '', clase === 'sticker' ? 'Sticker' : file.name));
    var smallInfo = el('small', '', tam(file.size));
    info.appendChild(smallInfo);
    if (clase === 'video' && typeof vidEl !== 'undefined' && vidEl) {
      vidEl.addEventListener('loadedmetadata', function () {
        var bits = [];
        if (Number.isFinite(vidEl.duration) && vidEl.duration > 0) {
          var s = Math.round(vidEl.duration); bits.push(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
        }
        if (vidEl.videoWidth && vidEl.videoHeight) bits.push(vidEl.videoWidth + '×' + vidEl.videoHeight);
        bits.push(tam(file.size));
        smallInfo.textContent = bits.join(' · ');
      });
    }
    caja.appendChild(info);
    var prog = el('span', 'icqtg-progreso'); prog.hidden = true; var barra = el('i'); prog.appendChild(barra); caja.appendChild(prog);
    var x = el('button', 'btn icqtg-quitar', '×'); x.type = 'button'; x.title = ingles() ? 'Remove attachment' : 'Quitar adjunto'; x.setAttribute('aria-label', x.title);
    x.addEventListener('click', function () { if (url) try { URL.revokeObjectURL(url); } catch (e) {} onQuitar && onQuitar(); });
    caja.appendChild(x);
    caja.progreso = function (p) { prog.hidden = false; barra.style.width = Math.max(0, Math.min(100, Math.round(p * 100))) + '%'; };
    return caja;
  }

  /* Pinta un adjunto dentro de un mensaje.
     a: { url, nombre, tipo, bytes, clase, emoji } */
  function pintarAdjunto(cont, a) {
    if (!cont || !a || !a.url) return null;
    var clase = a.clase || claseDe(a.tipo, a.nombre);
    var nodo;
    if (clase === 'imagen' || clase === 'gif' || clase === 'sticker') {
      nodo = el('a', 'icqtg-media' + (clase === 'sticker' ? ' icqtg-sticker' : '')); nodo.href = a.url; nodo.target = '_blank'; nodo.rel = 'noopener';
      var im = el('img'); im.src = a.url; im.alt = a.nombre || clase; im.loading = 'lazy'; im.title = 'Abrir en grande';
      if (clase === 'sticker') im.addEventListener('error', function () { nodo.replaceWith(el('span', 'icqtg-sticker-emoji', a.emoji || '🌟 Sticker')); });
      nodo.appendChild(im);
    } else if (clase === 'video') {
      nodo = el('div', 'icqtg-video-card');
      var vid = el('video', 'icqtg-media icqtg-video'); vid.src = a.url; vid.controls = true; vid.preload = 'metadata'; vid.playsInline = true;
      if (/\.gif$/i.test(a.nombre || '')) { vid.loop = true; }
      nodo.appendChild(vid);
      var pie = el('div', 'icqtg-video-meta');
      var metaTxt = el('span', 'icqtg-video-datos');
      var fmtDur = function (sec) { var n = Math.round(Number(sec) || 0); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
      var pintarMeta = function (dur, w, h) {
        var partes = ['🎬'];
        if (Number.isFinite(dur) && dur > 0) partes.push(fmtDur(dur));
        if (w && h) partes.push(w + '×' + h);
        if (a.bytes) partes.push(tam(a.bytes));
        if (partes.length === 1) partes.push(a.nombre || tr('Vídeo'));
        metaTxt.textContent = partes.join(' · ');
      };
      pintarMeta(a.duracion, a.ancho, a.alto);
      vid.addEventListener('loadedmetadata', function () {
        pintarMeta(vid.duration, vid.videoWidth, vid.videoHeight);
      });
      pie.appendChild(metaTxt);
      var dlv = el('a', 'icqtg-video-dl', tr('Descargar'));
      if (/^blob:/i.test(a.url)) { dlv.href = a.url; dlv.download = a.nombre || 'video.webm'; }
      else { dlv.href = a.url + (a.url.indexOf('?') >= 0 ? '&' : '?') + 'descargar=1'; dlv.rel = 'noopener'; }
      pie.appendChild(dlv);
      nodo.appendChild(pie);
    } else if (clase === 'voz' || clase === 'audio') {
      nodo = el('div', 'icqtg-audio'); nodo.appendChild(el('span', '', clase === 'voz' ? '🎤 Nota de voz' : '♪ Audio'));
      var au = el('audio'); au.src = a.url; au.controls = true; au.preload = 'none'; nodo.appendChild(au);
    } else {
      nodo = el('div', 'icqtg-ficha');
      nodo.appendChild(el('span', 'icqtg-icono-fichero', '📄'));
      var inf = el('span', 'icqtg-ficha-info');
      inf.appendChild(el('b', '', a.nombre || 'archivo'));
      inf.appendChild(el('small', '', tam(a.bytes) + (a.tipo ? ' · ' + a.tipo : '')));
      var dl = el('a', '', 'Descargar'); dl.href = a.url + (a.url.indexOf('?') >= 0 ? '&' : '?') + 'descargar=1'; dl.rel = 'noopener';
      inf.appendChild(dl);
      nodo.appendChild(inf);
    }
    cont.appendChild(nodo);
    return nodo;
  }

  function separadorFecha(fecha) {
    var d = el('div', 'icqtg-fecha');
    var hoy = new Date(), ayer = new Date(Date.now() - 86400000);
    var mismo = function (x, y) { return x.toDateString() === y.toDateString(); };
    d.textContent = mismo(fecha, hoy) ? (ingles() ? 'Today' : 'Hoy') : mismo(fecha, ayer) ? (ingles() ? 'Yesterday' : 'Ayer') : fecha.toLocaleDateString(ingles() ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long', year: fecha.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' });
    d.setAttribute('data-dia', fecha.toDateString());
    return d;
  }

  /* Subida con progreso (XHR). */
  function subir(url, file, headers, onProg) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open('POST', url);
      x.withCredentials = true;
      Object.keys(headers || {}).forEach(function (k) { x.setRequestHeader(k, headers[k]); });
      x.upload.onprogress = function (e) { if (e.lengthComputable && onProg) onProg(e.loaded / e.total); };
      x.onload = function () { var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {} res({ status: x.status, d: d }); };
      x.onerror = function () { rej(new Error('red')); };
      x.send(file);
    });
  }

  root.IcqgramTG = { MAX: MAX, montar: montar, vistaPrevia: vistaPrevia, pintarAdjunto: pintarAdjunto, separadorFecha: separadorFecha, subir: subir, tam: tam, claseDe: claseDe, validar: validar, EMOJIS: EMOJIS };
})(window);
