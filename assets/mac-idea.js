/*
 * Mac 1984 de la mesa · reproductor virtual de #idea (Carlos, 12-dic-2026).
 *
 * «Que en el Mac1984 de los consejeros aparezca siempre la playlist del tag #idea con el vídeo de la última idea,
 *  para que sepan que es lo último en lo que se trabajó; al acabar recorre las anteriores; solo reproduce #idea».
 *
 * Es otro player virtual, como los de win95: lee la emisión de admira.tv por /api/win95/emision?lista=idea
 * (solo vídeos del Stock con el hashtag #idea, ya ordenados de la más nueva a la más antigua) y la pone en las
 * pantallas del Mac (la de la mesa, la de la vista de cerca y la de la barra). Va SIN sonido: es un cartel
 * ambiental, y el navegador solo deja arrancar solo lo silenciado.
 */
export const IDEA_URL = '/api/win95/emision?lista=idea';
export const IDEA_REFRESCO_MS = 5 * 60 * 1000;   // una idea recién etiquetada pasa a ser la primera en minutos
export const IDEA_LATIDO_MS = 2000;               // reajusta qué pantallas están a la vista
export const IDEA_FALLO_MS = 1500;                // un vídeo que no abre salta al siguiente
export const IDEA_VACIO = 'SIN IDEAS\n#idea';
export const IDEA_SIN_SESION = 'INICIA SESION\npara ver #idea';
export const IDEA_PAUSA = 'PAUSA';
export const IDEA_MUDO = '🔇';
export const IDEA_SONIDO = '🔊';

/** «Anterior» da la vuelta: desde la última idea (la más nueva) se vuelve a la más antigua. */
export function anteriorIdea(i, n) {
  if (!(n > 0)) return 0;
  return (((Math.trunc(i) || 0) - 1) % n + n) % n;
}

/** Indicador breve de estado para el rótulo: «PAUSA» si está parado y «🔇»/«🔊» según el mute. */
export function indicadorIdea(pausado, mudo) {
  return (pausado ? IDEA_PAUSA + ' · ' : '') + (mudo ? IDEA_MUDO : IDEA_SONIDO);
}

/** Número de Stock (o, si falta, la marca de tiempo del id «1797103739981-u4t2gi»): cuanto mayor, más reciente. */
export function ordenIdea(p) {
  if (!p || typeof p !== 'object') return 0;
  const n = Number(p.num);
  if (Number.isFinite(n) && n > 0) return n;
  const ts = Number(String(p.id || p.stockId || '').split('-')[0]);
  return Number.isFinite(ts) && ts > 0 ? ts : 0;
}

/** Solo vídeos con URL https y sin repetidos, de la idea más nueva a la más antigua. El servidor ya lo entrega así; se
 *  vuelve a ordenar aquí para que el player no dependa de ello (y para que los tests fijen la regla). */
export function ordenarIdeas(piezas) {
  const vistos = new Set();
  const out = [];
  for (const p of Array.isArray(piezas) ? piezas : []) {
    if (!p || typeof p !== 'object') continue;
    if (!/^video$/i.test(String(p.tipo || p.medio || ''))) continue;
    if (!/^https:\/\//i.test(String(p.url || ''))) continue;
    const k = String(p.id || p.stockId || p.url);
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(p);
  }
  const marca = (p) => Number(String(p.id || '').split('-')[0]) || 0;
  return out.sort((a, b) => (ordenIdea(b) - ordenIdea(a)) || (marca(b) - marca(a)));
}

/** Después de la última idea (la más antigua) se vuelve a la primera (la más nueva). */
export function siguienteIdea(i, n) {
  if (!(n > 0)) return 0;
  return ((Math.trunc(i) || 0) + 1) % n;
}

export function tituloIdea(p, max = 38) {
  const t = String((p && p.titulo) || '').replace(/https?:\/\/\S+/g, '').replace(/#\S+/g, '').replace(/\s+/g, ' ').replace(/^[\s|·•–—-]+|[\s|·•–—-]+$/g, '').trim();
  const base = t || String((p && p.titulo) || '').replace(/\s+/g, ' ').trim() || 'sin titulo';
  return base.length > max ? base.slice(0, max - 1).trimEnd() + '…' : base;
}

/** Rótulo de la pantalla: la primera es «ÚLTIMA IDEA»; las demás, «IDEA k/n». */
export function leyendaIdea(p, i, n) {
  const cab = i === 0 ? 'ULTIMA IDEA' : 'IDEA ' + (i + 1) + '/' + n;
  return cab + ' · ' + tituloIdea(p, Infinity);   // sin recortar con «…»: el rótulo ocupa el sitio que tenga y, si no cabe, se desplaza (Carlos, 13-dic-2026 12:22)
}

/** Tras refrescar la lista: si ha llegado una idea más nueva se salta a ella; si no, se sigue donde se estaba. */
export function reubicar(listaVieja, idxViejo, listaNueva) {
  if (!listaNueva.length) return 0;
  const viejaPrimera = listaVieja && listaVieja[0] ? String(listaVieja[0].id) : null;
  if (viejaPrimera !== String(listaNueva[0].id)) return 0;          // idea nueva (o primera carga) → a la última idea
  const actual = listaVieja[idxViejo];
  const k = actual ? listaNueva.findIndex((p) => String(p.id) === String(actual.id)) : -1;
  return k >= 0 ? k : 0;
}

// En el navegador devuelve un número y no hace nada; en Node (tests) el temporizador no mantiene vivo el proceso.
const soltable = (t) => { if (t && typeof t.unref === 'function') t.unref(); return t; };

export function crearReproductorIdeas(opts = {}) {
  const fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  const hayModoIdea = opts.modoIdea || (() => true);
  // Controles del Mac pequeño del PREVIEW (Carlos, 13-dic-2026): pausa (ratón dibujado), mute (teclado dibujado, arranca muteado)
  // y saltos adelante/atrás (flechas). Un solo reproductor para las 3 pantallas, así que el estado es compartido.
  const est = { lista: [], idx: 0, estado: 'cargando', timer: null, latido: null, cargando: null, fallos: 0, videos: [], pausado: false, mudo: true, externos: 0 };

  const planos = () => (doc && doc.querySelectorAll ? Array.from(doc.querySelectorAll('.mac-hoy-idea-plano')) : []);
  const actual = () => est.lista[est.idx] || null;

  function texto() {
    if (est.estado === 'sin-sesion') return IDEA_SIN_SESION;
    const p = actual();
    const base = p ? leyendaIdea(p, est.idx, est.lista.length) : IDEA_VACIO;
    return p ? base + ' · ' + indicadorIdea(est.pausado, est.mudo) : base;
  }

  const oyentes = new Set();
  function avisar() { oyentes.forEach((f) => { try { f(api); } catch (_) {} }); }

  function pintarLeyenda() {
    const t = texto();
    const vacia = !actual();
    planos().forEach((pl) => {
      pl.classList.toggle('vacia', vacia);
      pl.setAttribute('data-estado', est.estado);
      const cap = pl.querySelector('.mac-hoy-idea-cap');
      if (cap) cap.textContent = t;
    });
    avisar();
  }

  function aVista(v) {
    if (!v) return false;
    if (typeof v.getClientRects === 'function') return v.getClientRects().length > 0 && (v.offsetWidth || v.clientWidth || 1) > 0;
    return true;
  }

  /** Pone y arranca el vídeo en cada pantalla que está a la vista; el resto se para (y no descarga nada).
   *  Con sonido, solo suena UNA pantalla (la primera a la vista) para que no haya eco; en pausa no arranca ninguna. */
  function aplicar() {
    const p = actual();
    let conSonido = false;
    planos().forEach((pl) => {
      const v = pl.querySelector('video');
      if (!v) return;
      const activo = !!p && hayModoIdea(pl) && aVista(v) && !(doc && doc.hidden);
      const suena = activo && !est.mudo && !conSonido && !est.externos;   // con pantalla completa o media pantalla abiertas suena la de ellas
      if (suena) conSonido = true;
      v.muted = !suena;
      v.defaultMuted = est.mudo;
      if (!activo) { if (!v.paused && v.pause) v.pause(); return; }
      if (v.getAttribute('data-idea-id') !== String(p.id)) {
        v.setAttribute('data-idea-id', String(p.id));
        if (p.miniatura) v.poster = p.miniatura; else v.removeAttribute('poster');
        v.src = p.url;
        if (v.load) v.load();
      }
      if (est.pausado) { if (!v.paused && v.pause) v.pause(); return; }
      if (v.paused && v.play) { const r = v.play(); if (r && r.catch) { r.catch(() => { if (!v.muted) { v.muted = true; const r2 = v.play(); if (r2 && r2.catch) r2.catch(() => {}); } }); } }
    });
  }

  function irA(i) {
    if (!est.lista.length) return;
    est.idx = i;
    est.fallos = 0;
    pintarLeyenda();
    aplicar();
  }

  /** Flecha derecha: la idea siguiente (más antigua); tras la última vuelve a la más nueva. */
  function siguiente() {
    const n = est.lista.length;
    if (!n) return est.idx;
    const sigue = siguienteIdea(est.idx, n);
    irA(sigue);
    if (sigue === 0) cargar().catch(() => {});
    return est.idx;
  }

  /** Flecha izquierda: la idea anterior (más nueva); desde la primera vuelve a la última. */
  function anterior() {
    const n = est.lista.length;
    if (!n) return est.idx;
    irA(anteriorIdea(est.idx, n));
    return est.idx;
  }

  function alternarPausa() {
    est.pausado = !est.pausado;
    pintarLeyenda();
    aplicar();
    return est.pausado;
  }

  /** Una pantalla grande (media pantalla / pantalla completa) toma el sonido: las pequeñas se callan mientras esté abierta. */
  function externo(on) {
    est.externos = Math.max(0, est.externos + (on ? 1 : -1));
    aplicar();
    return est.externos;
  }
  function alternarMute() {
    est.mudo = !est.mudo;
    pintarLeyenda();
    aplicar();
    return est.mudo;
  }

  function avanzar() {
    const n = est.lista.length;
    if (!n) return;
    const sigue = siguienteIdea(est.idx, n);
    est.idx = sigue;
    est.fallos = 0;
    pintarLeyenda();
    aplicar();
    // Al cerrar la vuelta (volvemos a la última idea) se relee el Stock: así lo recién etiquetado entra en el siguiente ciclo.
    if (sigue === 0) cargar().catch(() => {});
  }

  function alAcabar(ev) {
    const v = ev && ev.target;
    const p = actual();
    if (!p || !v || v.getAttribute('data-idea-id') !== String(p.id)) return;   // otra pantalla ya avanzó
    if (est.lista.length === 1) { v.currentTime = 0; const r = v.play && v.play(); if (r && r.catch) r.catch(() => {}); cargar().catch(() => {}); return; }
    avanzar();
  }

  function alFallar(ev) {
    const v = ev && ev.target;
    const p = actual();
    if (!p || !v || v.getAttribute('data-idea-id') !== String(p.id)) return;
    est.fallos++;
    if (est.fallos >= Math.max(3, est.lista.length)) { est.fallos = 0; return; }   // todo roto: se espera al próximo refresco
    setTimeout(() => { if (actual() === p) avanzar(); }, IDEA_FALLO_MS);
  }

  function enganchar() {
    planos().forEach((pl) => {
      const v = pl.querySelector('video');
      if (!v || v.__ideaOk) return;
      v.__ideaOk = true;
      v.muted = est.mudo;
      v.playsInline = true;
      v.loop = false;
      v.addEventListener('ended', alAcabar);
      v.addEventListener('error', alFallar);
    });
  }

  async function cargar() {
    if (est.cargando) return est.cargando;
    if (!fetchImpl) return est.lista;
    est.cargando = (async () => {
      try {
        const r = await fetchImpl(IDEA_URL, { cache: 'no-store', credentials: 'same-origin', headers: { accept: 'application/json' } });
        if (r && (r.status === 401 || r.status === 403)) { if (!est.lista.length) est.estado = 'sin-sesion'; return est.lista; }
        if (!r || !r.ok) return est.lista;
        const d = await r.json();
        const nueva = ordenarIdeas(d && d.playlist);
        const viejaPrimera = est.lista[0] ? est.lista[0].id : null;
        est.idx = reubicar(est.lista, est.idx, nueva);
        est.lista = nueva;
        est.estado = nueva.length ? 'listo' : 'vacio';
        if (nueva.length && String(nueva[0].id) !== String(viejaPrimera)) {
          doc && planos().forEach((pl) => { const v = pl.querySelector('video'); if (v) v.removeAttribute('data-idea-id'); });
        }
      } catch (_) { /* sin red: se conserva lo que haya */ }
      return est.lista;
    })().finally(() => { est.cargando = null; pintarLeyenda(); aplicar(); });
    return est.cargando;
  }

  function arrancar() {
    enganchar();
    pintarLeyenda();
    cargar().catch(() => {});
    if (!est.timer) est.timer = soltable(setInterval(() => { cargar().catch(() => {}); }, IDEA_REFRESCO_MS));
    if (!est.latido) est.latido = soltable(setInterval(() => { enganchar(); aplicar(); }, IDEA_LATIDO_MS));
    if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', aplicar);
    return api;
  }

  function detener() {
    if (est.timer) { clearInterval(est.timer); est.timer = null; }
    if (est.latido) { clearInterval(est.latido); est.latido = null; }
  }

  const api = {
    detener, arrancar, cargar, aplicar, avanzar, pintarLeyenda, siguiente, anterior, alternarPausa, alternarMute, externo,
    /** Aviso cada vez que cambia el rótulo, la idea, la pausa o el mute. Devuelve la función para dejar de escuchar. */
    alCambiar(f) { if (typeof f === 'function') oyentes.add(f); return () => oyentes.delete(f); },
    get pausado() { return est.pausado; },
    get mudo() { return est.mudo; },
    get lista() { return est.lista; },
    get indice() { return est.idx; },
    get estado() { return est.estado; },
    actual, texto,
    _est: est,
  };
  return api;
}

