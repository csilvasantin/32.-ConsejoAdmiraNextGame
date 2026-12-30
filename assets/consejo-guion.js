/* Presentación guionizada de PortAventuraNeXT en la sala del Consejo (Carlos, 3-dic-2026, t157u).
 *   www.admira.live/?guion=pan          → barra de abajo con «▶ Empezar» (un clic desbloquea el audio)
 *   «demo PortAventuraNeXT» en la caja «escribe aquí» → empieza al momento (el Enter ya es el gesto)
 *   Win95 · Inicio → Documentos → Demo PortAventuraNeXT → «▶ Lanzar la intro»
 * El guion se edita en Win95 (Correo → Conversaciones) y se guarda en /api/consejo/guion (KV). Cada consejero habla con SU
 * voz por AdmiraVoces (nunca la genérica del sistema; Carlos Silva solo en subtítulo) y su línea sale
 * entera en un subtítulo dentro de la mesa: no tapa el menú de arriba ni ningún player.
 * Al terminar sigue con el control de la demo (admiranext.com/demo/PortAventuraNeXT/control/).
 * No manda nada a las pantallas de las salas: eso lo decide quien tiene la zona, desde el control. */
import {
  URL_API, URL_EDITOR, guionEfectivo, consejero, mesaDe, esComandoDemoPan, urlContinuarSegura,
  tiemposGuion, duracionLinea, mmss, CLAVE_MEDIDO,
} from '/guion-pan-lib.mjs?v=20261203-tres-tiempos';

let guion = guionEfectivo(null);
let fuente = 'serie';
let enCurso = false, abortado = false, pausado = false, saltar = null, silencio = false;
let esperaSeguir = null, cuenta = null;

function $(id) { return document.getElementById(id); }

async function cargarGuion() {
  try {
    const r = await fetch(URL_API, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } });
    if (!r.ok) return guion;
    const d = await r.json();
    if (d && d.ok && d.guion) { guion = guionEfectivo(d.guion); fuente = d.guardado ? 'guardado' : 'serie'; }
  } catch (e) { /* sin red: guion de serie */ }
  return guion;
}
const listo = cargarGuion();

function css() {
  if ($('guion-pan-css')) return;
  const st = document.createElement('style');
  st.id = 'guion-pan-css';
  st.textContent = [
    '#guion-pan-bar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9000;display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:96vw;padding:8px 12px;background:rgba(20,14,6,.95);border:2px solid #c9a227;box-shadow:4px 4px 0 #000;font:600 13px/1.25 system-ui,sans-serif;color:#f3e6c4}',
    '#guion-pan-bar b{color:#ffd75e;letter-spacing:.06em;text-transform:uppercase;font-size:11px}',
    '#guion-pan-bar button,#guion-pan-bar a.gp-btn{appearance:none;background:#1a140a;color:#ffd75e;border:1px solid #c9a227;padding:7px 11px;font:700 13px/1 system-ui,sans-serif;cursor:pointer;text-decoration:none}',
    '#guion-pan-bar button[disabled]{opacity:.45;cursor:default}',
    '#guion-pan-bar .gp-reloj{font:700 13px/1 ui-monospace,Menlo,monospace;color:#ffd75e;padding:0 4px}',
    '#guion-pan-bar .gp-estado{color:#cbb98a;font-weight:500;max-width:440px}',
    '#guion-pan-sub{position:absolute;left:50%;top:3%;transform:translateX(-50%);z-index:40;width:min(86%,760px);background:rgba(8,5,2,.88);border:2px solid #c9a227;box-shadow:3px 3px 0 #000;padding:10px 14px;color:#f8eed2;font:500 17px/1.35 system-ui,sans-serif;text-align:left;pointer-events:none}',
    '#guion-pan-sub[hidden]{display:none}',
    '#guion-pan-sub .gp-quien{display:block;color:#ffd75e;font:800 12px/1.2 system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;margin-bottom:4px}',
    '@media (max-width:640px){#guion-pan-sub{font-size:14px;width:94%}}',
  ].join('\n');
  document.head.appendChild(st);
}

function barra() {
  let bar = $('guion-pan-bar');
  if (bar) return bar;
  css();
  bar = document.createElement('div');
  bar.id = 'guion-pan-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Presentación PortAventuraNeXT · guion de los consejeros');
  bar.innerHTML =
    '<b>Demo · PortAventuraNeXT</b>' +
    '<button type="button" id="gp-empezar">▶ Empezar</button>' +
    '<button type="button" id="gp-pausa" disabled>⏸ Pausa</button>' +
    '<button type="button" id="gp-saltar" disabled>⏭ Siguiente</button>' +
    '<button type="button" id="gp-parar" disabled>⏹ Parar</button>' +
    '<button type="button" id="gp-silencio" aria-pressed="false">🔊 Voz</button>' +
    '<a class="gp-btn" id="gp-editar" href="/windows95/?abrir=conversaciones" target="_blank" rel="noopener" title="Win95 · Correo → Conversaciones">✎ Editar guion</a>' +
    '<span class="gp-reloj" id="gp-reloj" title="Tiempo transcurrido / duración prevista">0:00</span>' +
    '<span class="gp-estado" id="gp-estado" aria-live="polite"></span>' +
    '<button type="button" id="gp-cerrar" aria-label="Cerrar la barra">×</button>';
  document.body.appendChild(bar);
  $('gp-empezar').addEventListener('click', () => lanzar());
  $('gp-pausa').addEventListener('click', alternarPausa);
  $('gp-saltar').addEventListener('click', () => { if (saltar) saltar(); });
  $('gp-parar').addEventListener('click', parar);
  $('gp-silencio').addEventListener('click', () => {
    silencio = !silencio;
    $('gp-silencio').setAttribute('aria-pressed', String(silencio));
    $('gp-silencio').textContent = silencio ? '🔇 Sin voz' : '🔊 Voz';
    if (silencio) pararVoz();
  });
  $('gp-cerrar').addEventListener('click', () => { parar(); bar.remove(); const s = $('guion-pan-sub'); if (s) s.hidden = true; });
  return bar;
}

function estado(t) { const el = $('gp-estado'); if (el) el.textContent = t; }
function botones(enMarcha) {
  const set = (id, on) => { const b = $(id); if (b) b.disabled = !on; };
  set('gp-empezar', !enMarcha); set('gp-pausa', enMarcha); set('gp-saltar', enMarcha); set('gp-parar', enMarcha);
  const e = $('gp-empezar'); if (e) e.textContent = enMarcha ? '⏺ En curso' : '▶ Empezar';
}

function subtitulo(persona, rol, texto) {
  let s = $('guion-pan-sub');
  const raiz = document.querySelector('.council-image');
  if (!s) {
    css();
    s = document.createElement('div');
    s.id = 'guion-pan-sub';
    s.setAttribute('aria-live', 'polite');
    s.innerHTML = '<span class="gp-quien"></span><span class="gp-texto"></span>';
  }
  if (raiz && s.parentElement !== raiz) { if (getComputedStyle(raiz).position === 'static') raiz.style.position = 'relative'; raiz.appendChild(s); }
  else if (!raiz && !s.parentElement) document.body.appendChild(s);
  s.querySelector('.gp-quien').textContent = (rol ? rol + ' · ' : '') + persona;
  s.querySelector('.gp-texto').textContent = texto;
  s.toggleAttribute('data-carlos', persona === 'Carlos Silva');
  s.hidden = false;
}

/** La reunión queda también en la caja «Conversación» de la sala (texto, sin HTML del guion). */
function alActa(persona, rol, texto, seg) {
  const panel = document.getElementById('conv-racional');
  if (!panel) return;
  const e = document.createElement('div');
  e.className = 'conv-entry';
  const quien = document.createElement('div');
  quien.className = 'conv-speaker racional';
  quien.textContent = '🎙 ' + persona + (rol ? ' · ' + rol : '') + ' · ' + mmss(seg);
  const t = document.createElement('div');
  t.className = 'conv-text';
  t.textContent = texto;
  e.append(quien, t);
  panel.appendChild(e);
  panel.scrollTop = panel.scrollHeight;
}

let t0 = 0, totalPrevisto = 0, reloj = null;
function pintarReloj() {
  const el = $('gp-reloj');
  if (el) el.textContent = mmss((Date.now() - t0) / 1000) + ' / ' + mmss(totalPrevisto);
}

/** Lo que de verdad dura cada turno, para ajustar el guion en Win95 (misma web: localStorage). */
function guardarMedido(medidas) {
  try { localStorage.setItem(CLAVE_MEDIDO, JSON.stringify({ at: new Date().toISOString(), lineas: medidas })); } catch (e) {}
}

function mesaActual() {
  const g = document.querySelector('.council-image');
  return (g && g.getAttribute('data-generation')) || 'leyendas';
}
async function irAMesa(mesa) {
  if (!mesa || mesaActual() === mesa) return;
  if (typeof window.setGen === 'function') window.setGen(mesa);
  await espera(450);
}
function accionMesa(accion, mesa) {
  const I = window.IdeaMesa;
  if (!I || typeof I.aplicar !== 'function') return;
  if (accion === 'mapa') { if (typeof I.usar === 'function') I.usar('ip-portaventura'); I.aplicar({ on: true, mesa }); }
  else if (accion === 'quitar-mapa') I.aplicar({ on: false });
}

let audioCtx = null;
/** En el gesto (clic o Enter), antes de cualquier await: desbloquea el audio del TTS. */
function desbloquearAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      const src = audioCtx.createBufferSource();
      src.buffer = audioCtx.createBuffer(1, 1, 22050);
      src.connect(audioCtx.destination); src.start(0);
    }
  } catch (e) {}
  try {
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=');
    a.volume = 0.01; const p = a.play(); if (p && p.catch) p.catch(() => {});
  } catch (e) {}
  try { if (window.speechSynthesis) speechSynthesis.getVoices(); } catch (e) {}
}

function espera(ms) { return new Promise((r) => setTimeout(r, Math.max(0, ms))); }
function lectura(t) { return Math.max(3500, String(t || '').length * 65 + 1800); }
function pararVoz() { try { if (window.AdmiraVoces && AdmiraVoces.stop) AdmiraVoces.stop(); } catch (e) {} }

/** Dice una línea con la voz propia del consejero; si no hay voz, el subtítulo se lee a su ritmo. */
function decir(persona, texto, sinVoz) {
  return new Promise((resolve) => {
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; saltar = null; resolve(); };
    saltar = () => { pararVoz(); fin(); };
    if (silencio || sinVoz || !window.AdmiraVoces || typeof AdmiraVoces.speak !== 'function') { setTimeout(fin, lectura(texto)); return; }
    let ok = false;
    // Si la voz falla (audio bloqueado, sin red), el subtítulo se queda el tiempo de leerlo.
    try { ok = AdmiraVoces.speak(persona, texto, { onend: fin, onerror: () => setTimeout(fin, lectura(texto)), lang: 'es-ES' }); } catch (e) { ok = false; }
    // Tope por si el audio no avisa del final (red lenta, pestaña en segundo plano).
    setTimeout(fin, ok ? Math.max(9000, String(texto).length * 95 + 4000) : lectura(texto));
  });
}

async function esperarSiPausa() {
  while (pausado && !abortado) await new Promise((r) => { esperaSeguir = r; });
}
function alternarPausa() {
  if (!enCurso) return;
  pausado = !pausado;
  const b = $('gp-pausa'); if (b) b.textContent = pausado ? '▶ Seguir' : '⏸ Pausa';
  if (pausado) { pararVoz(); estado('En pausa · ▶ Seguir continúa por la siguiente línea'); }
  else if (esperaSeguir) { const r = esperaSeguir; esperaSeguir = null; r(); }
}
function parar() {
  abortado = true; pausado = false; pararVoz();
  if (saltar) saltar();
  if (esperaSeguir) { const r = esperaSeguir; esperaSeguir = null; r(); }
  if (cuenta) { clearInterval(cuenta); cuenta = null; }
  enCurso = false; botones(false);
  const b = $('gp-pausa'); if (b) b.textContent = '⏸ Pausa';
  estado('Parada. ▶ Empezar vuelve al principio.');
}

function continuar(c) {
  const url = urlContinuarSegura(c && c.url);
  const bar = barra();
  let ir = $('gp-ir');
  if (!ir) {
    ir = document.createElement('a');
    ir.id = 'gp-ir'; ir.className = 'gp-btn'; ir.textContent = 'Ir al control de la demo →';
    bar.insertBefore(ir, $('gp-estado'));
  }
  ir.href = url;
  if (!(c && c.auto)) { estado('Fin de la intro · sigue en el control de la demo.'); return; }
  let n = Math.max(0, Number(c.segundos) || 0);
  const quedarse = document.createElement('button');
  quedarse.type = 'button'; quedarse.id = 'gp-quedarse'; quedarse.textContent = 'Quedarme aquí';
  bar.insertBefore(quedarse, $('gp-estado'));
  const pintar = () => estado('Fin de la intro · seguimos en el control de la demo en ' + n + ' s');
  pintar();
  quedarse.addEventListener('click', () => { if (cuenta) clearInterval(cuenta); cuenta = null; quedarse.remove(); estado('Fin de la intro · el control de la demo sigue a un clic.'); });
  cuenta = setInterval(() => {
    n -= 1;
    if (n > 0) { pintar(); return; }
    clearInterval(cuenta); cuenta = null;
    location.href = url;
  }, 1000);
  if (n === 0) { clearInterval(cuenta); cuenta = null; location.href = url; }
}

/** Arranca la intro. Llamar dentro del gesto (clic o Enter): el desbloqueo de audio va antes del await. */
export function lanzar() {
  desbloquearAudio();
  barra();
  if (enCurso) { estado('Ya está en marcha.'); return false; }
  enCurso = true; abortado = false; pausado = false;
  ['gp-ir', 'gp-quedarse'].forEach((id) => { const el = $(id); if (el) el.remove(); });
  if (cuenta) { clearInterval(cuenta); cuenta = null; }
  botones(true);
  estado('Cargando el guion…');
  seguir();
  return true;
}

async function seguir() {
  await Promise.race([listo, espera(2500)]);
  const g = guion;
  const total = g.lineas.length;
  const tiempos = tiemposGuion(g);
  totalPrevisto = tiempos.total; t0 = Date.now();
  if (reloj) clearInterval(reloj);
  reloj = setInterval(pintarReloj, 500); pintarReloj();
  const medidas = [];
  for (let i = 0; i < total; i++) {
    if (abortado) { clearInterval(reloj); return; }
    await esperarSiPausa();
    if (abortado) { clearInterval(reloj); return; }
    const l = g.lineas[i];
    const c = consejero(l.persona) || { persona: l.persona, rol: '', mesa: mesaActual() };
    await irAMesa(mesaDe(l.persona));
    if (l.accion) accionMesa(l.accion, mesaActual());
    subtitulo(c.persona, c.rol, l.texto);
    alActa(c.persona, c.rol, l.texto, (Date.now() - t0) / 1000);
    estado(c.persona + ' · ' + (i + 1) + '/' + total + ' · previsto ' + mmss(tiempos.filas[i].inicio) + (fuente === 'guardado' ? '' : ' · guion de serie'));
    const ini = Date.now();
    // Turno con duración fijada en Win95: dura al menos eso (si la voz acaba antes, se espera).
    const minimo = Number(l.duracion) > 0 ? espera(Number(l.duracion) * 1000) : null;
    await decir(c.persona, l.texto, !!c.sinVoz);
    if (minimo && !abortado) await Promise.race([minimo, new Promise((r) => { saltar = r; })]);
    saltar = null;
    medidas.push({ i, persona: c.persona, seg: Math.round((Date.now() - ini) / 100) / 10, previsto: duracionLinea(l) });
    guardarMedido(medidas);
    if (abortado) { clearInterval(reloj); return; }
    await espera(l.pausa);
  }
  clearInterval(reloj); pintarReloj();
  enCurso = false; botones(false);
  const s = $('guion-pan-sub'); if (s) s.hidden = true;
  continuar(g.continuar);
}

window.ConsejoGuionPan = { lanzar, parar, esComando: esComandoDemoPan, guion: () => guion, cargar: cargarGuion };

const q = new URLSearchParams(location.search);
if (String(q.get('guion') || '').toLowerCase() === 'pan') {
  const montar = () => {
    barra();
    estado('Pulsa ▶ Empezar: los consejeros presentan PortAventuraNeXT.');
    // ?auto=1 (Win95): arranca solo si el navegador ya deja sonar el audio; si no, espera al clic.
    if (q.get('auto') === '1') {
      const activo = navigator.userActivation ? navigator.userActivation.hasBeenActive : false;
      desbloquearAudio();
      setTimeout(() => {
        if (activo || (audioCtx && audioCtx.state === 'running')) lanzar();
        else estado('Pulsa ▶ Empezar para oír a los consejeros (el navegador pide un clic para el audio).');
      }, 250);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
}
