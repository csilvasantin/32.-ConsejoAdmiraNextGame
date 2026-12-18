/*
 * Puente de idioma bidireccional ES | CA | EN para las presentaciones /pan/* (PortAventuraNeXT y Sala del consejo).
 * Carlos (18-dic-2026):
 *  - La presentación embebida en Win95 es la web interactiva real (nunca captura estática).
 *  - Sincronización bidireccional ES | CA | EN entre la presentación y el selector/consejeros de Win95.
 */
(() => {
  'use strict';

  const VALID = { es: true, ca: true, en: true };
  const AUDIO_VALID = { good: true, better: true, best: true };
  const AUDIO_KEY = 'admira-win95-pres-calidad-audio';
  function normLang(x) {
    const k = String(x || '').toLowerCase().slice(0, 2);
    return VALID[k] ? k : '';
  }
  function normAudio(x) {
    const k = String(x || '').toLowerCase().trim();
    return AUDIO_VALID[k] ? k : '';
  }
  function readAudioQuality() {
    try {
      const q = normAudio(new URLSearchParams(location.search).get('audio') || new URLSearchParams(location.search).get('calidad'));
      if (q) return q;
    } catch (_) {}
    try {
      const saved = normAudio(localStorage.getItem(AUDIO_KEY));
      if (saved) return saved;
    } catch (_) {}
    return 'best';
  }
  let AUDIO_QUALITY = readAudioQuality();

  function detectLang() {
    try {
      const q = normLang(new URLSearchParams(location.search).get('lang'));
      if (q) return q;
    } catch (_) {}
    if (/^\/(?:pan|dmz)\/presentation(?:\/|$)/i.test(location.pathname)) return 'en';
    const dl = normLang(document.documentElement.lang);
    return dl || 'es';
  }

  function buildUrlForLang(target) {
    const lang = normLang(target) || 'es';
    const u = new URL(location.href);
    const isSala = /\/(?:pan|dmz)\/(?:presentacion|presentation)\/sala(?:\/|$)/i.test(u.pathname);
    const prefix = u.pathname.startsWith('/dmz/') ? '/dmz' : '/pan';
    if (lang === 'en') {
      u.pathname = prefix + '/presentation/' + (isSala ? 'sala/' : '');
      u.searchParams.delete('lang');
    } else if (lang === 'ca') {
      u.pathname = prefix + '/presentacion/' + (isSala ? 'sala/' : '');
      u.searchParams.set('lang', 'ca');
    } else {
      u.pathname = prefix + '/presentacion/' + (isSala ? 'sala/' : '');
      u.searchParams.delete('lang');
    }
    return u.pathname + u.search + u.hash;
  }

  const LANG = detectLang();
  if (LANG === 'ca') document.documentElement.lang = 'ca';

  function notifyParent(lang) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'admira:pres-idioma',
          idioma: lang,
          url: location.pathname + location.search + location.hash,
        }, location.origin);
      }
    } catch (_) {}
  }

  function switchLang(target, opts) {
    const lang = normLang(target);
    if (!lang) return;
    if (!opts || !opts.fromParent) notifyParent(lang);
    if (lang === LANG) return;
    const nextUrl = buildUrlForLang(lang);
    if (nextUrl !== location.pathname + location.search + location.hash) {
      location.href = nextUrl;
    }
  }

  function notifyParentAudio(calidad) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'admira:pres-calidad-audio',
          calidad,
        }, location.origin);
      }
    } catch (_) {}
  }

  function paintAudioPill() {
    const pill = document.getElementById('pan-audio-pill');
    if (!pill) return;
    pill.querySelectorAll('button[data-pan-audio]').forEach((b) => {
      const on = b.getAttribute('data-pan-audio') === AUDIO_QUALITY;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function switchAudioQuality(target, opts) {
    const q = normAudio(target) || 'best';
    AUDIO_QUALITY = q;
    try { localStorage.setItem(AUDIO_KEY, q); } catch (_) {}
    paintAudioPill();
    if (q === 'good') stopEmbeddedLips();
    if (!opts || !opts.fromParent) notifyParentAudio(q);
  }

  // Sincronización de labios del consejero dentro de la presentación embebida (Carlos 18-dic-2026, pt560u).
  const WHO_MAP = {
    'steve jobs': 'jobs', 'jobs': 'jobs',
    'steve wozniak': 'wozniak', 'wozniak': 'wozniak', 'woz': 'wozniak',
    'george lucas': 'lucas', 'lucas': 'lucas',
    'walt disney': 'disney', 'disney': 'disney', 'walt': 'disney',
    'elon musk': 'elon', 'elon': 'elon', 'musk': 'elon',
    'john lasseter': 'lasseter', 'lasseter': 'lasseter',
  };
  function mapPersonaToWho(persona) {
    const k = String(persona || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    if (WHO_MAP[k]) return WHO_MAP[k];
    for (const key in WHO_MAP) {
      if (k.includes(key)) return WHO_MAP[key];
    }
    return '';
  }

  let activeSpeech = null;
  let lipsWatchTimer = 0;

  function stopEmbeddedLips() {
    activeSpeech = null;
    if (lipsWatchTimer) { clearInterval(lipsWatchTimer); lipsWatchTimer = 0; }
    try {
      if (window.nvLabios && typeof window.nvLabios.stop === 'function') window.nvLabios.stop();
    } catch (_) {}
    const ui = document.getElementById('consejero');
    if (ui) ui.classList.remove('talking');
    if (window.ADMIRA_LABIOS && !window.nvLabios) {
      try {
        window.dispatchEvent(new CustomEvent('admira:labios', { detail: { accion: 'calla', persona: '' } }));
      } catch (_) {}
    }
  }

  function syncEmbeddedLipsNow() {
    if (!activeSpeech || AUDIO_QUALITY === 'good') return;
    const rem = activeSpeech.duracionMs - (performance.now() - activeSpeech.startedAt);
    if (rem <= 200) { stopEmbeddedLips(); return; }

    const ui = document.getElementById('consejero');
    const lips = window.nvLabios;
    if (ui && lips && typeof lips.talk === 'function') {
      const shownWho = String(ui.dataset.who || '').toLowerCase();
      const targetWho = activeSpeech.who;
      if (targetWho && shownWho === targetWho) {
        const canvas = ui.querySelector('canvas.cs-lips');
        const alreadyTalking = !!(canvas && canvas.dataset.talking === '1');
        if (!alreadyTalking || activeSpeech.needsSync) {
          activeSpeech.needsSync = false;
          try {
            if (typeof lips.face === 'function') lips.face(targetWho);
            lips.talk(activeSpeech.texto || 'a e i o u', {
              lang: activeSpeech.lang || LANG,
              duration: Math.max(450, rem),
            });
            ui.classList.add('talking');
          } catch (_) {}
        }
      }
      return;
    }

    if (window.ADMIRA_LABIOS && !lips && activeSpeech.needsSync) {
      activeSpeech.needsSync = false;
      try {
        window.dispatchEvent(new CustomEvent('admira:labios', {
          detail: {
            accion: 'habla',
            persona: activeSpeech.persona,
            texto: activeSpeech.texto,
            duracionMs: Math.max(450, rem),
            lang: activeSpeech.lang || LANG,
          },
        }));
      } catch (_) {}
    }
  }

  function startEmbeddedLips(d) {
    if (AUDIO_QUALITY === 'good') { stopEmbeddedLips(); return; }
    const who = mapPersonaToWho(d.persona);
    const dur = Math.max(500, Number(d.duracionMs) || 8000);
    activeSpeech = {
      who,
      persona: String(d.persona || ''),
      texto: String(d.texto || ''),
      duracionMs: dur,
      lang: normLang(d.lang) || LANG,
      startedAt: performance.now(),
      needsSync: true,
    };
    syncEmbeddedLipsNow();
    // Re-sincronizar tras la transición de capítulo (consejero.js puede disparar showCompanion ~150-350ms después del cambio de hash)
    setTimeout(() => { if (activeSpeech) { activeSpeech.needsSync = true; syncEmbeddedLipsNow(); } }, 280);
    setTimeout(() => { if (activeSpeech) { activeSpeech.needsSync = true; syncEmbeddedLipsNow(); } }, 700);
    if (!lipsWatchTimer) {
      lipsWatchTimer = setInterval(syncEmbeddedLipsNow, 400);
    }
  }

  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin) return;
    const d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'admira:pres-idioma' || d.type === 'admira:idioma' || d.type === 'win95:idioma') {
      const target = normLang(d.idioma || d.lang);
      if (target && target !== LANG) switchLang(target, { fromParent: true });
    } else if (d.type === 'admira:pres-calidad-audio') {
      const q = normAudio(d.calidad);
      if (q) switchAudioQuality(q, { fromParent: true });
    } else if (d.type === 'admira:pres-labios') {
      if (d.accion === 'habla' && d.activo !== false) startEmbeddedLips(d);
      else stopEmbeddedLips();
    }
  });

  // Traducción al catalán en vivo para /pan/presentacion/ y /pan/presentacion/sala/ cuando ?lang=ca
  const CA_EXACT = {
    // Barra superior y focos
    'Todo': 'Tot',
    'F1 Xperiencia': 'F1 Xperiència',
    'F2 Ahorro': 'F2 Estalvi',
    'F3 Retail Media+': 'F3 Retail Media+',
    // Navegación capítulos
    'Consejo': 'Consell',
    'Inicio': 'Inici',
    'Mapa': 'Mapa',
    'Mapa 3D': 'Mapa 3D',
    'Pasaporte': 'Passaport',
    'IA': 'IA',
    'Retail Media+': 'Retail Media+',
    'Ingresos': 'Ingressos',
    'Piloto': 'Pilot',
    'Piloto 3D': 'Pilot 3D',
    'Hoja de ruta': 'Full de ruta',
    'Tokenizada': 'Tokenitzada',
    'Decisiones': 'Decisions',
    // #consejo
    'Consejo de Silicio AdmiraNeXT · Apertura': 'Consell de Silici AdmiraNeXT · Obertura',
    'El Consejo se presenta': 'El Consell es presenta',
    'Seis consejeros acompañan esta presentación. Cada capítulo lo abre quien mejor lo conoce, con una línea escrita en la esquina.':
      'Sis consellers acompanyen aquesta presentació. Cada capítol l’obre qui millor el coneix, amb una línia escrita a la cantonada.',
    'Modelo de negocio': 'Model de negoci',
    'Plataforma': 'Plataforma',
    'Storyworld Netflix': 'Storyworld Netflix',
    'Xperiencia': 'Xperiència',
    'Historia y personajes': 'Història i personatges',
    'Escala y operación': 'Escala i operació',
    'Traigo el porqué y el modelo: un activo sano que se multiplica sin hormigón nuevo.':
      'Porto el perquè i el model: un actiu sa que es multiplica sense formigó nou.',
    'Traigo cómo se opera: un gemelo con mando a distancia, no un dashboard.':
      'Porto com s’opera: un bessó amb comandament a distància, no un dashboard.',
    'Traigo la historia: una temporada que se vive entre Xpacios con un solo pasaporte.':
      'Porto la història: una temporada que es viu entre Xpacios amb un sol passaport.',
    'Traigo la experiencia: primero emocionar, después la máquina.':
      'Porto l’experiència: primer emocionar, després la màquina.',
    'Traigo los personajes: asistentes con skin que conocen la misión de cada visitante.':
      'Porto els personatges: assistents amb skin que coneixen la missió de cada visitant.',
    'Traigo la escala: lo que funciona en un Xpacio se replica en todo el resort.':
      'Porto l’escala: el que funciona en un Xpacio es replica a tot el resort.',
    'Líneas de guion escritas para cada consejero. No son citas reales de ninguna persona.':
      'Línies de guió escrites per a cada conseller. No són cites reals de cap persona.',
    'Entrar en la presentación': 'Entrar a la presentació',
    'Sala del consejo': 'Sala del consell',
    // Líneas de acompañamiento / consejero.js y sala.js
    'Primero la experiencia. Después la máquina.': 'Primer l’experiència. Després la màquina.',
    'Cuatro Xpacios, una sola historia: lo que se gana en uno se canjea en otro.':
      'Quatre Xpacios, una sola història: el que es guanya en un es bescanvia en un altre.',
    'Cada tienda, mesa, atracción y visitante: una identidad digital.':
      'Cada botiga, taula, atracció i visitant: una identitat digital.',
    'Un gemelo operativo. Un mando a distancia, no un dashboard.':
      'Un bessó operatiu. Un comandament a distància, no un dashboard.',
    'F1, la palanca mayor. F2, la más controlable. F3, la que paga la plataforma.':
      'F1, la palanca més gran. F2, la més controlable. F3, la que paga la plataforma.',
    'Son propuestas nuestras. Concepto, no acuerdos.': 'Són propostes nostres. Concepte, no acords.',
    'Una misión en tres etapas, Atracción, Restaurante y Store, medida contra un grupo de control.':
      'Una missió en tres etapes, Atracció, Restaurant i Store, mesurada contra un grup de control.',
    'Señal, Temporada, Plataforma: solo se escala lo que emociona y se mide.':
      'Senyal, Temporada, Plataforma: només s’escala el que emociona i es mesura.',
    'Son hipótesis para ordenar la conversación. El piloto es quien las mide.':
      'Són hipòtesis per ordenar la conversa. El pilot és qui les mesura.',
    'Tres decisiones abren el piloto: el dueño del pasaporte, la entrada de marcas y el esquema.':
      'Tres decisions obren el pilot: el propietari del passaport, l’entrada de marques i l’esquema.',
    // Capítulos principales
    'Hawkins, conectado por un pasaporte': 'Hawkins, connectat per un passaport',
    'Toca un Xpacio para entrar. Las líneas son derechos que viajan: lo que consigues en uno se canjea en otro. Usa F1, F2 y F3 para ver qué aporta cada pieza.':
      'Toca un Xpacio per entrar. Les línies són drets que viatgen: el que aconsegueixes en un es bescanvia en un altre. Fes servir F1, F2 i F3 per veure què aporta cada peça.',
    'Pasaporte Hawkins': 'Passaport Hawkins',
    'La IA que mueve Hawkins': 'La IA que mou Hawkins',
    'Quién gana qué': 'Qui guanya què',
    'La señal de las cuatro campanadas': 'El senyal de les quatre campanades',
    'Señal · Temporada · Plataforma': 'Senyal · Temporada · Plataforma',
    'PortAventura hoy → PortAventura Tokenizada': 'PortAventura avui → PortAventura Tokenitzada',
    'Tres decisiones': 'Tres decisions',
    'El anuncio se elige por lo que el visitante está haciendo, no por quién es. Audiencias medidas con visión anónima y un circuito de atribución que el token cierra.':
      'L’anunci es tria pel que el visitant està fent, no per qui és. Audiències mesurades amb visió anònima i un circuit d’atribució que el token tanca.',
    // Sala del consejo
    'Mostrar Mac (M)': 'Mostrar Mac (M)',
    'Ocultar Mac (M)': 'Amagar Mac (M)',
    'Ampliar Mac (Z)': 'Ampliar Mac (Z)',
    '← Clásica': '← Clàssica',
    'Pausa': 'Pausa',
    'Seguir': 'Continuar',
    'Siguiente': 'Següent',
    'Fin de la demo': 'Final de la demo',
    'Sala del consejo · 15 min': 'Sala del consell · 15 min',
    'Bloque anterior': 'Bloc anterior',
    'Bloque siguiente': 'Bloc següent',
    'Retirar el acompañamiento': 'Retirar l’acompanyament',
  };

  const CA_PATTERNS = [
    [/^(.+?)s+—s+abres+«(.+?)»$/, (_, who, cap) => who + ' — obre «' + (CA_EXACT[cap] || cap) + '»'],
    [/^(.+?)s+·s+abres+«(.+?)»$/, (_, who, cap) => who + ' · obre «' + (CA_EXACT[cap] || cap) + '»'],
  ];

  function translateStringCa(s) {
    const t = String(s || '').trim();
    if (!t) return null;
    if (CA_EXACT[t]) return s.replace(t, CA_EXACT[t]);
    for (const [re, fn] of CA_PATTERNS) {
      if (re.test(t)) return s.replace(t, t.replace(re, fn));
    }
    return null;
  }

  function applyCaToNode(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      const tr = translateStringCa(root.nodeValue);
      if (tr && tr !== root.nodeValue) root.nodeValue = tr;
      return;
    }
    if (root.nodeType !== 1) return;
    if (root.hasAttribute && root.hasAttribute('data-title')) {
      const dt = root.getAttribute('data-title');
      if (CA_EXACT[dt]) root.setAttribute('data-title', CA_EXACT[dt]);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const p = n.parentElement;
      if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.closest('#pan-controls-pill') || p.closest('#pan-lang-pill') || p.closest('#pan-audio-pill')) continue;
      nodes.push(n);
    }
    for (const tn of nodes) {
      const tr = translateStringCa(tn.nodeValue);
      if (tr && tr !== tn.nodeValue) tn.nodeValue = tr;
    }
    // Enlaces internos a /pan/presentacion/ mantienen lang=ca
    root.querySelectorAll && root.querySelectorAll('a[href^="/pan/presentacion/"]').forEach((a) => {
      if (a.closest('#pan-lang-pill')) return;
      try {
        const u = new URL(a.getAttribute('href'), location.origin);
        if (!u.searchParams.get('lang')) {
          u.searchParams.set('lang', 'ca');
          a.setAttribute('href', u.pathname + u.search + u.hash);
        }
      } catch (_) {}
    });
    // Iframe del Mac 1984 dentro de la Sala del consejo
    const mac = root.querySelector && root.querySelector('#mac-slides');
    if (mac && mac.src && mac.src.indexOf('/pan/presentacion/') !== -1 && mac.src.indexOf('lang=ca') === -1) {
      try {
        const u = new URL(mac.src, location.origin);
        u.searchParams.set('lang', 'ca');
        mac.src = u.pathname + u.search + u.hash;
      } catch (_) {}
    }
  }

  function injectLangSwitcher() {
    if (document.getElementById('pan-lang-pill')) return;
    const style = document.createElement('style');
    style.textContent =
      '#pan-controls-pill{display:inline-flex;align-items:center;gap:6px;margin-left:8px;z-index:50;flex-wrap:nowrap}' +
      '#pan-audio-pill,#pan-lang-pill{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:rgba(15,18,28,.78);border:1px solid rgba(255,255,255,.18);font:600 11px/1 system-ui,-apple-system,sans-serif}' +
      '#pan-audio-pill button,#pan-lang-pill button{appearance:none;border:0;background:transparent;color:rgba(255,255,255,.78);padding:4px 7px;border-radius:999px;cursor:pointer;font:inherit;letter-spacing:.03em;white-space:nowrap}' +
      '#pan-audio-pill button:hover,#pan-lang-pill button:hover{color:#fff;background:rgba(255,255,255,.12)}' +
      '#pan-audio-pill button.on,#pan-lang-pill button.on{background:#e50914;color:#fff}';
    document.head.appendChild(style);

    const wrap = document.createElement('span');
    wrap.id = 'pan-controls-pill';

    // 1. Selector de calidad de audio (Good | Better | Best) ANTES del idioma (Carlos 18-dic-2026, pt560u)
    const audioTips = LANG === 'en'
      ? { label: 'Audio quality', good: 'Good · Text only (no voice)', better: 'Better · Text + system voice', best: 'Best · Text + Grok voice' }
      : LANG === 'ca'
        ? { label: 'Qualitat d’àudio', good: 'Good · Només text (sense veu)', better: 'Better · Text + veu del sistema', best: 'Best · Text + veu de Grok' }
        : { label: 'Calidad de audio', good: 'Good · Solo texto (sin voz)', better: 'Better · Texto + voz del sistema', best: 'Best · Texto + voz de Grok' };

    const audioPill = document.createElement('span');
    audioPill.id = 'pan-audio-pill';
    audioPill.setAttribute('role', 'group');
    audioPill.setAttribute('aria-label', audioTips.label);
    [
      { code: 'good', label: 'Good', tip: audioTips.good },
      { code: 'better', label: 'Better', tip: audioTips.better },
      { code: 'best', label: 'Best', tip: audioTips.best },
    ].forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = item.label;
      b.title = item.tip;
      b.setAttribute('data-pan-audio', item.code);
      b.setAttribute('aria-pressed', item.code === AUDIO_QUALITY ? 'true' : 'false');
      if (item.code === AUDIO_QUALITY) b.className = 'on';
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        switchAudioQuality(item.code, { fromParent: false });
      });
      audioPill.appendChild(b);
    });
    wrap.appendChild(audioPill);

    // 2. Selector de idioma (ES | CA | EN)
    const pill = document.createElement('span');
    pill.id = 'pan-lang-pill';
    pill.setAttribute('role', 'group');
    pill.setAttribute('aria-label', LANG === 'en' ? 'Language' : LANG === 'ca' ? 'Idioma' : 'Idioma');

    ['es', 'ca', 'en'].forEach((code) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = code.toUpperCase();
      b.setAttribute('data-pan-lang', code);
      b.setAttribute('aria-pressed', code === LANG ? 'true' : 'false');
      if (code === LANG) b.className = 'on';
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        switchLang(code, { fromParent: false });
      });
      pill.appendChild(b);
    });
    wrap.appendChild(pill);

    const salaBar = document.getElementById('sala-bar');
    if (salaBar) {
      // Sustituir el enlace simple EN/ES por el bloque completo Good | Better | Best + ES | CA | EN
      salaBar.querySelectorAll('a').forEach((a) => {
        const txt = (a.textContent || '').trim().toUpperCase();
        if (txt === 'EN' || txt === 'ES') a.remove();
      });
      salaBar.appendChild(wrap);
      return;
    }

    const focus = document.querySelector('#top .focus') || document.getElementById('top');
    if (focus) {
      focus.appendChild(wrap);
    } else {
      wrap.style.position = 'fixed';
      wrap.style.top = '10px';
      wrap.style.right = '12px';
      document.body.appendChild(wrap);
    }
  }

  function init() {
    notifyParent(LANG);
    injectLangSwitcher();
    // Si estamos dentro de Win95 en modo Good (solo texto), mantenemos la boca en reposo limpio
    if (AUDIO_QUALITY === 'good' && window.parent && window.parent !== window) {
      setTimeout(stopEmbeddedLips, 350);
    }
    if (LANG === 'ca') {
      applyCaToNode(document.body);
      let pending = false;
      const obs = new MutationObserver(() => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          applyCaToNode(document.body);
        });
      });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      // Segunda pasada tras inicializar exp.js / consejero.js / sala.js
      setTimeout(() => applyCaToNode(document.body), 250);
      setTimeout(() => applyCaToNode(document.body), 900);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
