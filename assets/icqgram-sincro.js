/* Sincro con ICQGram en la portada de admira.live (Carlos, 28-12-2026, t1406u).
 * «vamos con la integración entre el ICQGram y la interface principal de admira.live donde salen todos los
 *  consejeros tengo que tener la opción de sincro con ICQGram y si esta seleccionado cualquier pregunta y
 *  respuesta en el ICQGram tiene que verse en los bocadillos de los consejeros».
 *
 * · Botón «Sincro con ICQGram» junto a «Conversación» en la barra de verbos. La preferencia se recuerda en
 *   localStorage (admira_sincro_icqgram_v1 = 1/0). Apagado por defecto: la portada se comporta igual que siempre.
 * · Encendido: sondea GET /api/chat/sala-comun (sala «Leyendas ↔ Actuales») y ?sala=deepagents cada 4 s, con la
 *   misma sesión de Google de la portada (credentials same-origin). Esos endpoints son privados: sin sesión
 *   responden 401 y aquí no se pinta nada; el botón avisa «necesita sesión». Nunca se abre contenido protegido.
 * · Cada pregunta de Carlos sale en un bocadillo sobre Carlos Silva; cada respuesta (o mensaje entre consejeros)
 *   sale en un bocadillo sobre quien la dice, con el lip-sync de visemas de la portada (ADMIRA_LABIOS).
 *   Varios consejeros a la vez = varios bocadillos a la vez; si uno repite, se encola su siguiente frase.
 *   Quien no está en la mesa visible (p. ej. Elon con la mesa de Leyendas, o un DeepAgent) sale en una
 *   columna lateral dentro de la mesa, para no perder ninguna respuesta.
 * · Al encender no se reproduce el histórico: se toma como punto de partida lo que ya hay y solo se enseña el
 *   último intercambio si es reciente (≤ 15 min). Después, todo lo nuevo, sin duplicados (por id).
 */
(function (root) {
  'use strict';

  var LS_KEY = 'admira_sincro_icqgram_v1';
  var SONDEO_MS = 4000;
  var RECIENTE_MS = 15 * 60 * 1000;
  var MAX_VISTOS = 600;
  var SALAS = ['consejo', 'deepagents'];

  var MESAS = {
    leyendas: ['Steve Jobs', 'Steve Wozniak', 'Warren Buffett', 'Carlos Silva', 'Walt Disney', 'Dieter Rams', 'George Lucas'],
    coetaneos: ['Elon Musk', 'Jensen Huang', 'Mira Murati', 'Jony Ive', 'John Lasseter', 'Ryan Reynolds']
  };
  // Posición (% de la mesa) sobre la cabeza de cada uno, para colgar el bocadillo.
  var ANCLAS = {
    leyendas: {
      'Steve Jobs': [12.5, 40], 'Steve Wozniak': [22.5, 31], 'Warren Buffett': [33, 25], 'Carlos Silva': [50, 27],
      'Walt Disney': [79, 31], 'Dieter Rams': [70, 25], 'George Lucas': [88, 40]
    },
    coetaneos: {
      'Elon Musk': [12.5, 42], 'Jensen Huang': [24.5, 41], 'Mira Murati': [37.5, 34], 'Jony Ive': [64, 30],
      'John Lasseter': [77, 41], 'Ryan Reynolds': [89, 43]
    }
  };
  var PERSONAS = {
    jobs: 'Steve Jobs', stevejobs: 'Steve Jobs',
    wozniak: 'Steve Wozniak', woz: 'Steve Wozniak', stevewozniak: 'Steve Wozniak',
    disney: 'Walt Disney', waltdisney: 'Walt Disney',
    lucas: 'George Lucas', georgelucas: 'George Lucas',
    buffett: 'Warren Buffett', warrenbuffett: 'Warren Buffett',
    rams: 'Dieter Rams', dieterrams: 'Dieter Rams',
    musk: 'Elon Musk', elon: 'Elon Musk', elonmusk: 'Elon Musk',
    huang: 'Jensen Huang', jensen: 'Jensen Huang', jensenhuang: 'Jensen Huang',
    murati: 'Mira Murati', mira: 'Mira Murati', miramurati: 'Mira Murati',
    ive: 'Jony Ive', jony: 'Jony Ive', jonyive: 'Jony Ive',
    lasseter: 'John Lasseter', johnlasseter: 'John Lasseter', john: 'John Lasseter',
    reynolds: 'Ryan Reynolds', ryanreynolds: 'Ryan Reynolds',
    carlos: 'Carlos Silva', carlossilva: 'Carlos Silva', silva: 'Carlos Silva',
    neo: 'Neo', trinity: 'Trinity', morfeo: 'Morfeo', oraculo: 'Oráculo'
  };
  var BANDO = {
    'Steve Jobs': 'leyendas', 'Steve Wozniak': 'leyendas', 'Walt Disney': 'leyendas', 'George Lucas': 'leyendas',
    'Warren Buffett': 'leyendas', 'Dieter Rams': 'leyendas',
    'Elon Musk': 'actuales', 'Jensen Huang': 'actuales', 'Mira Murati': 'actuales', 'Jony Ive': 'actuales',
    'John Lasseter': 'actuales', 'Ryan Reynolds': 'actuales',
    'Neo': 'deepagents', 'Trinity': 'deepagents', 'Morfeo': 'deepagents', 'Oráculo': 'deepagents',
    'Carlos Silva': 'carlos'
  };

  function plano(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

  /** Remitente de ICQGram → persona de la portada, o null si no se reconoce. */
  function personaDe(m) {
    if (!m) return null;
    if (m.tipo === 'carlos') return 'Carlos Silva';
    var cands = [m.persona, m.de];
    for (var i = 0; i < cands.length; i++) {
      var k = plano(cands[i]);
      if (k && PERSONAS[k]) return PERSONAS[k];
    }
    return null;
  }

  function mesaDe(persona) {
    if (MESAS.leyendas.indexOf(persona) >= 0) return 'leyendas';
    if (MESAS.coetaneos.indexOf(persona) >= 0) return 'coetaneos';
    return null;
  }

  function textoLimpio(t) {
    return String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  }

  function tsDe(m) { var t = Date.parse((m && m.ts) || ''); return Number.isFinite(t) ? t : 0; }

  /** Mensaje de la sala → bocadillo {id, persona, texto, ts, bando, tipo, sala}. */
  function aBocadillo(m, sala) {
    if (!m || !m.id) return null;
    var persona = personaDe(m);
    var texto = textoLimpio(m.texto);
    if (!persona || !texto) return null;
    return { id: String(sala || 'consejo') + '|' + String(m.id), persona: persona, texto: texto, ts: tsDe(m),
      bando: BANDO[persona] || m.de_bando || '', tipo: m.tipo || '', sala: sala || 'consejo', para: m.para || '' };
  }

  function ordenar(lista) {
    return lista.slice().sort(function (a, b) { return a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
  }

  /**
   * Decide qué enseñar en una lectura.
   * estado: { base: bool, vistos: {id:1} }. Devuelve { mostrar:[...], estado }.
   * Primera lectura tras encender: nada del histórico, salvo el último intercambio si es reciente.
   */
  function procesar(mensajes, estado, ahora) {
    var lista = ordenar((mensajes || []).filter(Boolean));
    var vistos = Object.assign({}, (estado && estado.vistos) || {});
    var mostrar = [];
    if (!estado || !estado.base) {
      lista.forEach(function (b) { vistos[b.id] = 1; });
      var ultimo = lista[lista.length - 1];
      if (ultimo && ahora - ultimo.ts <= RECIENTE_MS) {
        // Último intercambio: desde la última pregunta de Carlos (o el último mensaje si no hay).
        var ini = lista.length - 1;
        for (var i = lista.length - 1; i >= 0; i--) { if (lista[i].persona === 'Carlos Silva') { ini = i; break; } }
        mostrar = lista.slice(ini).filter(function (b) { return ahora - b.ts <= RECIENTE_MS; }).slice(-8);
      }
    } else {
      lista.forEach(function (b) { if (!vistos[b.id]) { vistos[b.id] = 1; mostrar.push(b); } });
    }
    var ids = Object.keys(vistos);
    if (ids.length > MAX_VISTOS) { var keep = {}; ids.slice(-MAX_VISTOS).forEach(function (k) { keep[k] = 1; }); vistos = keep; }
    return { mostrar: mostrar, estado: { base: true, vistos: vistos } };
  }

  function duracionMs(texto) {
    var n = String(texto || '').length;
    return Math.max(6000, Math.min(22000, 3500 + n * 55));
  }

  var api = { personaDe: personaDe, mesaDe: mesaDe, aBocadillo: aBocadillo, procesar: procesar, duracionMs: duracionMs,
    ANCLAS: ANCLAS, MESAS: MESAS, LS_KEY: LS_KEY, RECIENTE_MS: RECIENTE_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AdmiraSincroIcqgram = api;
  if (!root.document) return;

  /* ── Navegador ─────────────────────────────────────────────────────────── */
  var doc = root.document;
  var st = { on: false, timer: 0, salas: {}, colas: {}, activos: {}, sesion: true, labios: null, seq: 0 };

  function leerPref() { try { return root.localStorage.getItem(LS_KEY) === '1'; } catch (e) { return false; } }
  function guardarPref(on) { try { root.localStorage.setItem(LS_KEY, on ? '1' : '0'); } catch (e) {} }
  function mesa() { var el = doc.querySelector('.council-image'); return (el && el.getAttribute('data-generation')) || 'leyendas'; }

  function estilos() {
    if (doc.getElementById('sincro-icq-css')) return;
    var s = doc.createElement('style'); s.id = 'sincro-icq-css';
    s.textContent = [
      '#verb-sincro-icqgram.sincro-on{outline:2px solid #7CFC9A;outline-offset:-2px;color:#b9ffd0}',
      '#sincro-icq-estado{font:600 11px/1.2 system-ui,sans-serif;color:#ffe9a8;align-self:center;margin-left:4px}',
      '#sincro-icq-estado[data-error]{color:#ff9b9b}',
      '#sincro-icq-capa{position:absolute;inset:0;pointer-events:none;z-index:38;overflow:hidden}',
      '.sincro-icq-b{position:absolute;max-width:26%;min-width:120px;padding:6px 9px 7px;background:#fffdf4;color:#141414;border:2px solid #1a1a1a;border-radius:10px;box-shadow:3px 3px 0 rgba(0,0,0,.55);font:500 13px/1.3 system-ui,sans-serif;transform:translate(-50%,-100%);pointer-events:auto}',
      '.sincro-icq-b .sincro-icq-quien{display:block;font-weight:800;font-size:11px;letter-spacing:.03em;text-transform:uppercase;margin-bottom:2px}',
      '.sincro-icq-b .sincro-icq-txt{display:block;max-height:7.8em;overflow:auto}',
      '.sincro-icq-b[data-bando=carlos] .sincro-icq-quien{color:#000080}',
      '.sincro-icq-b[data-bando=leyendas] .sincro-icq-quien{color:#8a5a00}',
      '.sincro-icq-b[data-bando=actuales] .sincro-icq-quien{color:#0b6b2e}',
      '.sincro-icq-b[data-bando=deepagents] .sincro-icq-quien{color:#5b2c83}',
      '.sincro-icq-b:after{content:"";position:absolute;left:50%;bottom:-9px;margin-left:-7px;border:7px solid transparent;border-top-color:#1a1a1a;border-bottom:0}',
      '.sincro-icq-b.sincro-icq-lado{position:relative;transform:none;max-width:none;min-width:0;margin-bottom:6px}',
      '.sincro-icq-b.sincro-icq-lado:after{display:none}',
      '#sincro-icq-lado{position:absolute;right:1%;top:30%;width:22%;display:flex;flex-direction:column;pointer-events:none}',
      '@media (max-width:700px){.sincro-icq-b{font-size:11px;max-width:40%}#sincro-icq-lado{width:34%}}'
    ].join('\n');
    doc.head.appendChild(s);
  }

  function boton() { return doc.getElementById('verb-sincro-icqgram'); }
  function estadoEl() {
    var e = doc.getElementById('sincro-icq-estado');
    if (!e && boton()) { e = doc.createElement('span'); e.id = 'sincro-icq-estado'; e.setAttribute('role', 'status'); boton().insertAdjacentElement('afterend', e); }
    return e;
  }
  function decirEstado(txt, error) {
    var e = estadoEl(); if (!e) return;
    e.textContent = txt || '';
    if (error) e.setAttribute('data-error', ''); else e.removeAttribute('data-error');
  }
  function pintarBoton() {
    var b = boton(); if (!b) return;
    b.classList.toggle('sincro-on', st.on);
    b.setAttribute('aria-pressed', st.on ? 'true' : 'false');
  }

  function capa() {
    var mesaEl = doc.querySelector('.council-image'); if (!mesaEl) return null;
    var c = doc.getElementById('sincro-icq-capa');
    if (!c) {
      c = doc.createElement('div'); c.id = 'sincro-icq-capa'; c.setAttribute('aria-live', 'polite');
      var lado = doc.createElement('div'); lado.id = 'sincro-icq-lado'; c.appendChild(lado);
      mesaEl.appendChild(c);
    }
    return c;
  }

  function labios() {
    if (st.labios) return st.labios;
    var A = root.ADMIRA_LABIOS, img = doc.getElementById('council-img'), mesaEl = doc.querySelector('.council-image');
    if (!A || !A.scene || !img || !mesaEl) return null;
    try { st.labios = A.scene(img, { container: mesaEl, zIndex: 4 }); } catch (e) { st.labios = null; }
    return st.labios;
  }
  function moverBoca(persona, texto, ms) {
    var L = labios(); if (!L) return;
    try { if (!L.has(persona)) return; var a = L.get(persona); if (a && a.talk) a.talk(texto, { lang: 'es', duration: Math.min(ms, 12000) }); } catch (e) {}
  }
  function pararBoca(persona) {
    var L = st.labios; if (!L) return;
    try { if (L.has(persona)) { var a = L.get(persona); if (a && a.stop) a.stop(); } } catch (e) {}
  }

  function crearNodo(b, lado) {
    var n = doc.createElement('div');
    n.className = 'sincro-icq-b' + (lado ? ' sincro-icq-lado' : '');
    n.setAttribute('data-persona', b.persona);
    n.setAttribute('data-bando', b.bando || '');
    n.setAttribute('data-icq-id', b.id);
    var q = doc.createElement('b'); q.className = 'sincro-icq-quien';
    q.textContent = b.persona + (b.tipo === 'consejeros' && b.para ? ' → ' + b.para : '');
    var t = doc.createElement('span'); t.className = 'sincro-icq-txt'; t.textContent = b.texto;
    n.appendChild(q); n.appendChild(t);
    n.title = 'ICQGram · ' + b.persona;
    if (b.bando !== 'carlos') {
      n.classList.add('bocadillo-consejero');
      var cerrar = doc.createElement('button');
      cerrar.type = 'button'; cerrar.className = 'bocadillo-consejero-cerrar';
      cerrar.setAttribute('aria-label', 'Cerrar bocadillo'); cerrar.textContent = '×';
      ['pointerdown','dblclick','click'].forEach(function (tipo) {
        cerrar.addEventListener(tipo, function (e) {
          e.stopPropagation();
          if (tipo === 'click') {
            e.preventDefault();
            if (st.activos[b.persona] && st.activos[b.persona].nodo === n) terminar(b.persona);
            else n.remove();
          }
        });
      });
      n.appendChild(cerrar);
    }
    return n;
  }

  function colocar(n, persona) {
    var g = mesa();
    var a = (ANCLAS[g] || {})[persona];
    if (!a && persona === 'Carlos Silva') a = [50, 24];
    if (!a) return false;
    n.style.left = a[0] + '%';
    n.style.top = Math.max(12, a[1] - 2) + '%';
    return true;
  }

  function enMesaVisible(persona) {
    var g = mesa();
    if (persona === 'Carlos Silva') return g === 'leyendas';
    return (MESAS[g] || []).indexOf(persona) >= 0;
  }

  function mostrar(b) {
    var c = capa(); if (!c) return;
    var ms = duracionMs(b.texto);
    var lado = !enMesaVisible(b.persona);
    var n = crearNodo(b, lado);
    if (lado) c.querySelector('#sincro-icq-lado').appendChild(n);
    else { colocar(n, b.persona); c.appendChild(n); moverBoca(b.persona, b.texto, ms); }
    st.activos[b.persona] = { nodo: n, hasta: Date.now() + ms, timer: root.setTimeout(function () { terminar(b.persona); }, ms) };
  }

  function terminar(persona) {
    var a = st.activos[persona];
    if (a) { root.clearTimeout(a.timer); if (a.nodo && a.nodo.parentNode) a.nodo.parentNode.removeChild(a.nodo); delete st.activos[persona]; pararBoca(persona); }
    var cola = st.colas[persona];
    if (cola && cola.length && st.on) mostrar(cola.shift());
  }

  function encolar(b) {
    if (st.activos[b.persona]) { (st.colas[b.persona] = st.colas[b.persona] || []).push(b); return; }
    mostrar(b);
  }

  function limpiar() {
    Object.keys(st.activos).forEach(function (p) { var a = st.activos[p]; root.clearTimeout(a.timer); if (a.nodo && a.nodo.parentNode) a.nodo.parentNode.removeChild(a.nodo); pararBoca(p); });
    st.activos = {}; st.colas = {};
    var c = doc.getElementById('sincro-icq-capa'); if (c) c.remove();
  }

  function recolocar() {
    Object.keys(st.activos).forEach(function (p) {
      var a = st.activos[p], n = a.nodo; if (!n) return;
      var queda = Math.max(1500, a.hasta - Date.now());
      root.clearTimeout(a.timer); if (n.parentNode) n.parentNode.removeChild(n); delete st.activos[p];
      var b = { id: n.getAttribute('data-icq-id'), persona: p, texto: n.querySelector('.sincro-icq-txt').textContent, bando: n.getAttribute('data-bando'), tipo: '', para: '' };
      var c = capa(); if (!c) return;
      var lado = !enMesaVisible(p);
      var nn = crearNodo(b, lado);
      if (lado) c.querySelector('#sincro-icq-lado').appendChild(nn); else { colocar(nn, p); c.appendChild(nn); }
      st.activos[p] = { nodo: nn, hasta: Date.now() + queda, timer: root.setTimeout(function () { terminar(p); }, queda) };
    });
  }

  function leerSala(sala) {
    var url = '/api/chat/sala-comun?limite=80' + (sala === 'deepagents' ? '&sala=deepagents' : '');
    return root.fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } }).then(function (r) {
      if (r.status === 401 || r.status === 403) return { sala: sala, auth: false };
      if (!r.ok) return { sala: sala, error: r.status };
      return r.json().then(function (d) { return { sala: sala, auth: true, mensajes: (d && Array.isArray(d.mensajes)) ? d.mensajes : [] }; }, function () { return { sala: sala, error: 'json' }; });
    }, function () { return { sala: sala, error: 'red' }; });
  }

  function ciclo() {
    if (!st.on) return Promise.resolve();
    return Promise.all(SALAS.map(leerSala)).then(function (res) {
      if (!st.on) return;
      if (res.some(function (r) { return r.auth === false; })) {
        st.sesion = false;
        limpiar();
        decirEstado('Sincro con ICQGram: necesita sesión iniciada', true);
        return;
      }
      st.sesion = true;
      var ahora = Date.now(), nuevos = [], fallo = false;
      res.forEach(function (r) {
        if (r.error || !r.mensajes) { fallo = true; return; }
        var bocadillos = r.mensajes.map(function (m) { return aBocadillo(m, r.sala); }).filter(Boolean);
        var out = procesar(bocadillos, st.salas[r.sala], ahora);
        st.salas[r.sala] = out.estado;
        nuevos = nuevos.concat(out.mostrar);
      });
      ordenar(nuevos).forEach(encolar);
      decirEstado(fallo ? 'Sincro con ICQGram: sin conexión con la sala' : 'Sincro con ICQGram: en directo', fallo);
    });
  }

  function programar() {
    root.clearTimeout(st.timer);
    if (!st.on) return;
    st.timer = root.setTimeout(function () { ciclo().then(programar, programar); }, SONDEO_MS);
  }

  function encender(guardar) {
    st.on = true; st.salas = {}; st.sesion = true;
    if (guardar) guardarPref(true);
    estilos(); capa(); pintarBoton();
    decirEstado('Sincro con ICQGram: conectando…');
    ciclo().then(programar, programar);
  }
  function apagar(guardar) {
    st.on = false; root.clearTimeout(st.timer);
    if (guardar) guardarPref(false);
    limpiar(); pintarBoton(); decirEstado('');
  }
  function alternar() { if (st.on) apagar(true); else encender(true); }

  function iniciar() {
    var grid = doc.querySelector('.verb-grid');
    if (!grid || boton()) return;
    estilos();
    var b = doc.createElement('button');
    b.type = 'button'; b.className = 'verb-btn'; b.id = 'verb-sincro-icqgram';
    b.textContent = 'Sincro con ICQGram';
    b.title = 'Sincro con ICQGram: enseña en los bocadillos de la mesa las preguntas y respuestas de la sala común de ICQGram (se recuerda)';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); alternar(); });
    var conv = doc.getElementById('verb-conversacion');
    if (conv && conv.parentNode === grid) conv.insertAdjacentElement('afterend', b); else grid.appendChild(b);
    var mesaEl = doc.querySelector('.council-image');
    if (mesaEl && root.MutationObserver) new root.MutationObserver(recolocar).observe(mesaEl, { attributes: true, attributeFilter: ['data-generation'] });
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden && st.on) ciclo(); });
    if (leerPref()) encender(false); else pintarBoton();
  }

  api.encender = encender; api.apagar = apagar; api.alternar = alternar; api.estaEncendido = function () { return st.on; };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(typeof window !== 'undefined' ? window : globalThis);
