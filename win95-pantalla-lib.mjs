/** Propiedades de Pantalla: protectores elegibles, espera y barra de tareas (Carlos t1478u, 01-12-2026).
 *  Los clásicos de Win95 se RECREAN en canvas (campo de estrellas, Mystify, logo que rebota).
 *  No se incrustan binarios de Microsoft. */
export const SAVERS = Object.freeze([
  Object.freeze({ id: 'none', label: '(Ninguno)' }),
  Object.freeze({ id: 'admira', label: 'Admira volando' }),
  Object.freeze({ id: 'stars', label: 'Volando por el espacio' }),
  Object.freeze({ id: 'mystify', label: 'Mystify' }),
  Object.freeze({ id: 'bounce', label: 'Logotipo de Admira' }),
  Object.freeze({ id: 'mediaplayer', label: 'Admira Media Player' }),
  Object.freeze({ id: 'winamp', label: 'Winamp' }),
  Object.freeze({ id: 'admiratv', label: 'Player de admira.tv' }),
  Object.freeze({ id: 'hashtag', label: 'Playlist por #hashtag' }),
  // Leyendas (Carlos 12-dic-2026, t1577u): cada uno cuenta lo último que ha hecho. Lista y guion en win95-protector-consejeros-lib.mjs.
  Object.freeze({ id: 'leyenda-jobs', label: 'Leyenda · Steve Jobs' }),
  Object.freeze({ id: 'leyenda-wozniak', label: 'Leyenda · Steve Wozniak' }),
  Object.freeze({ id: 'leyenda-buffett', label: 'Leyenda · Warren Buffett' }),
  Object.freeze({ id: 'leyenda-disney', label: 'Leyenda · Walt Disney' }),
  Object.freeze({ id: 'leyenda-rams', label: 'Leyenda · Dieter Rams' }),
  Object.freeze({ id: 'leyenda-lucas', label: 'Leyenda · George Lucas' }),
]);
export const SS_KEY = 'admira-win95-screensaver';
export const TB_KEY = 'admira-win95-taskbar';
export const WAIT_MIN_DEFAULT = 5;
export const WAIT_MIN_MAX = 99;
export const TASKBAR_H = 28;

export function saverPorId(id) {
  const k = String(id || '').trim();
  return SAVERS.find((s) => s.id === k) || SAVERS.find((s) => s.id === 'admira');
}

export const SS_DEFAULT_HASHTAG = 'admiraDirector';

export function limpiarHashtagSs(raw) {
  const s = String(raw == null ? '' : raw).trim().replace(/^#+/, '').trim().replace(/[\r\n\t]+/g, ' ').slice(0, 64);
  if (!s) return '';
  if (s === '__todos__' || s.toLowerCase() === 'todos' || s === '*') return '__todos__';
  if (s.toLowerCase() === 'admiradirector') return SS_DEFAULT_HASHTAG;
  return s.toLowerCase();
}

export function normalizarSs(raw) {
  let d = raw;
  if (typeof raw === 'string') { try { d = JSON.parse(raw); } catch { d = {}; } }
  if (!d || typeof d !== 'object') d = {};
  const id = saverPorId(d.id).id;
  let wait = Number(d.waitMin != null ? d.waitMin : d.wait);
  if (!Number.isFinite(wait)) wait = WAIT_MIN_DEFAULT;
  wait = Math.max(1, Math.min(WAIT_MIN_MAX, Math.round(wait)));
  const hashtag = limpiarHashtagSs(d.hashtag);
  const out = { id, waitMin: wait, activo: id !== 'none' };
  if (hashtag) out.hashtag = hashtag;
  return out;
}

export function normalizarTb(raw) {
  let d = raw;
  if (typeof raw === 'string') { try { d = JSON.parse(raw); } catch { d = raw; } }
  if (d === 'auto' || d === true) return { auto: true };
  if (d && typeof d === 'object' && (d.auto === true || d.hide === 'auto' || d.modo === 'auto')) return { auto: true };
  return { auto: false };
}

export function leer(storage, key, normalizar) {
  try { return normalizar(storage && typeof storage.getItem === 'function' ? storage.getItem(key) : null); } catch { return normalizar(null); }
}
export function guardar(storage, key, val) {
  try { if (storage && typeof storage.setItem === 'function') storage.setItem(key, JSON.stringify(val)); } catch (_) {}
  return val;
}
// El puente lo instala WindowsiOS. Navegadores normales e iPhones con Safari conservan su pantalla.
export const esTapaDuo = webkit => typeof webkit?.messageHandlers?.duoTapa?.postMessage === 'function';
export const DUO_TV = 'virtual-win95-iphone-duo';
export function leerSs(storage, duo = false) {
  let guardado = null;
  try { guardado = storage && typeof storage.getItem === 'function' ? storage.getItem(SS_KEY) : null; } catch {}
  if (!guardado) {
    if (duo) return normalizarSs({ id: 'admiratv', waitMin: 1 });
    return normalizarSs({ id: 'hashtag', waitMin: WAIT_MIN_DEFAULT, hashtag: SS_DEFAULT_HASHTAG });
  }
  return normalizarSs(guardado);
}
export function urlTvDuo() {
  // El salvapantallas tiene una señal propia. No se hace pasar por el player nativo de la tecla X.
  const u = new URL(CANAL_URL);
  u.search = new URLSearchParams({screen:DUO_TV, circuit:CIRCUITO_WIN95, playerType:'virtual',
    tag:'iphoneduo', fit:'contain', mode:'local', chrome:'0', freshbadge:'0', clean:'1', cam:'0', shot:'0', muted:'1'});
  return u.href;
}
export function finTvDuo() {
  // Solo al desmontar el iframe de la tapa. El gemelo puede volver al escritorio sin esperar al timeout.
  return fetch('https://api.admira.store/signage/now', {
    method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit', keepalive:true,
    body:JSON.stringify({screen:DUO_TV, standby:true, role:'canal', ts:Date.now()})
  }).catch(()=>{});
}
export function guardarSs(storage, val) { return guardar(storage, SS_KEY, normalizarSs(val)); }
export function leerTb(storage) { return leer(storage, TB_KEY, normalizarTb); }
export function guardarTb(storage, val) { return guardar(storage, TB_KEY, normalizarTb(val)); }

export function esperaMs(waitMin) { return normalizarSs({ id: 'admira', waitMin }).waitMin * 60 * 1000; }

/** Alto del escritorio. Con barra auto-ocultable el escritorio usa todo el visor (la barra se superpone); con barra fija se reserva TASKBAR_H. Las zonas de ventanas divididas deben usar deskH. */
export function altoEscritorio({ extended, viewportH, autohide } = {}) {
  const full = extended ? Math.max(0, Math.round(Number(viewportH) || 0)) : 480;
  const deskH = autohide ? full : Math.max(0, full - TASKBAR_H);
  return { stageH: full, deskH, taskbarH: autohide ? 0 : TASKBAR_H, topMax: Math.max(0, deskH - 22) };
}

function resetStar(s, far) {
  s.x = (Math.random() * 2 - 1) * 1.2;
  s.y = (Math.random() * 2 - 1) * 0.9;
  s.z = far ? 1 + Math.random() * 0.25 : 0.2 + Math.random() * 0.9;
}

export function estadoSaver(id, w, h) {
  const kind = saverPorId(id).id;
  const st = { id: kind, stars: [], flags: [], lines: [], logo: null };
  if (kind === 'stars' || kind === 'admira') {
    const n = kind === 'admira' ? 90 : 140;
    for (let i = 0; i < n; i++) { const s = {}; resetStar(s, false); st.stars.push(s); }
    if (kind === 'admira') {
      for (let i = 0; i < 12; i++) { const o = { r: (Math.random() * 2 - 1) * 0.25, ph: Math.random() * 6.28 }; resetStar(o, false); st.flags.push(o); }
    }
  }
  if (kind === 'mystify') {
    const cols = ['#00ffff', '#ff00ff', '#ffff00', '#00ff00'];
    for (let i = 0; i < 2; i++) {
      const pts = [];
      for (let k = 0; k < 4; k++) pts.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() * 2 - 1) * 80, vy: (Math.random() * 2 - 1) * 80 });
      st.lines.push({ pts, color: cols[i % cols.length], trail: [] });
    }
  }
  if (kind === 'bounce') {
    st.logo = { x: w * 0.3, y: h * 0.3, vx: 70, vy: 50, w: 90, h: 48 };
  }
  return st;
}

export function tickSaver(st, w, h, dt, opts) {
  if (!st) return st;
  const id = st.id;
  if (id === 'stars' || id === 'admira') {
    const speed = id === 'admira' ? 0.35 : 0.55;
    st.stars.forEach((s) => { s.z -= dt * speed; if (s.z < 0.05) resetStar(s, true); });
    if (id === 'admira') st.flags.forEach((o) => { o.z -= dt * 0.18; o.ph += dt * 3; if (o.z < 0.08) resetStar(o, true); });
  }
  if (id === 'mystify') {
    st.lines.forEach((ln) => {
      ln.pts.forEach((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx); }
        if (p.x > w) { p.x = w; p.vx = -Math.abs(p.vx); }
        if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy); }
        if (p.y > h) { p.y = h; p.vy = -Math.abs(p.vy); }
      });
      ln.trail.push(ln.pts.map((p) => ({ x: p.x, y: p.y })));
      if (ln.trail.length > 18) ln.trail.shift();
    });
  }
  if (id === 'bounce' && st.logo) {
    const L = st.logo;
    L.x += L.vx * dt; L.y += L.vy * dt;
    if (L.x < 0) { L.x = 0; L.vx = Math.abs(L.vx); }
    if (L.y < 0) { L.y = 0; L.vy = Math.abs(L.vy); }
    if (L.x + L.w > w) { L.x = w - L.w; L.vx = -Math.abs(L.vx); }
    if (L.y + L.h > h) { L.y = h - L.h; L.vy = -Math.abs(L.vy); }
  }
  return st;
}

function dibujarEstrellas(ctx, st, w, h) {
  const cx = w / 2, cy = h / 2, f = Math.min(w, h) * 0.35;
  ctx.fillStyle = '#fff';
  st.stars.forEach((s) => {
    const x = cx + s.x / s.z * f, y = cy + s.y / s.z * f;
    if (x < 0 || x > w || y < 0 || y > h) { resetStar(s, true); return; }
    ctx.globalAlpha = Math.max(0, Math.min(1, 1.2 - s.z));
    const sz = s.z < 0.25 ? 2 : 1;
    ctx.fillRect(x, y, sz, sz);
  });
  ctx.globalAlpha = 1;
}

function dibujarLogo(ctx, L) {
  const x = L.x, y = L.y, w = L.w, h = L.h;
  const bw = w * 0.38, bh = h * 0.72, bx = x + 4, by = y + (h - bh) / 2, s = Math.max(1, Math.floor(bw / 8));
  const cols = ['#f3632e', '#66c557', '#3d87cf', '#fac705'];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    ctx.fillStyle = cols[r * 2 + c];
    ctx.fillRect(bx + c * (bw / 2 + s), by + r * (bh / 2 + s), bw / 2 - s, bh / 2 - s);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + Math.max(9, Math.floor(h * 0.32)) + 'px Tahoma,sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Admira', bx + bw + 6, y + h / 2);
}

export function pintarSaver(ctx, st, w, h, opts) {
  if (!ctx || !st) return;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  if (st.id === 'none') return;
  if (st.id === 'stars' || st.id === 'admira') dibujarEstrellas(ctx, st, w, h);
  if (st.id === 'admira' && st.flags) {
    const cx = w / 2, cy = h / 2, f = Math.min(w, h) * 0.35;
    const sprite = opts && opts.sprite;
    st.flags.slice().sort((a, b) => b.z - a.z).forEach((o) => {
      const k = 0.9 / o.z, x = cx + o.x / o.z * f, y = cy + o.y / o.z * f, ww = 40 * k, hh = 32 * k;
      if (x < -ww || x > w + ww || y < -hh || y > h + hh) { resetStar(o, true); return; }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((o.r || 0) + Math.sin(o.ph || 0) * 0.06);
      ctx.globalAlpha = Math.max(0, Math.min(1, (1.25 - o.z) * 1.4));
      if (sprite) ctx.drawImage(sprite, -ww / 2, -hh / 2, ww, hh);
      else { ctx.fillStyle = '#679243'; ctx.fillRect(-ww / 2, -hh / 2, ww, hh); }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }
  if (st.id === 'mystify') {
    st.lines.forEach((ln) => {
      ln.trail.forEach((pts, i) => {
        ctx.strokeStyle = ln.color;
        ctx.globalAlpha = (i + 1) / ln.trail.length;
        ctx.beginPath();
        pts.forEach((p, n) => { if (n) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.closePath();
        ctx.stroke();
      });
    });
    ctx.globalAlpha = 1;
  }
  if (st.id === 'bounce' && st.logo) dibujarLogo(ctx, st.logo);
  if (String(st.id).indexOf('leyenda-') === 0) {
    const s = SAVERS.find((x) => x.id === st.id);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd34d';
    ctx.font = `${Math.max(8, Math.round(h / 10))}px "MS Sans Serif", Tahoma, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(s ? s.label.replace('Leyenda · ', '') : 'Leyenda', w / 2, h / 2 - 2);
    ctx.fillStyle = '#c0c0c0';
    ctx.font = `${Math.max(7, Math.round(h / 14))}px Tahoma, sans-serif`;
    ctx.fillText('Cuenta lo último que ha hecho', w / 2, h / 2 + Math.round(h / 7));
    ctx.textAlign = 'start';
    return;
  }
  if (st.id === 'admiratv') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7fd4d4';
    ctx.font = `${Math.max(8, Math.round(h / 9))}px "MS Sans Serif", Tahoma, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Player de admira.tv', w / 2, h / 2 + 3);
    return;
  }
  if (st.id === 'hashtag') {
    const hTag = opts && opts.hashtag ? String(opts.hashtag) : '';
    const titulo = hTag === '__todos__' ? 'Todos los contenidos' : (hTag ? '#' + hTag.replace(/^#+/, '') : 'Playlist por #hashtag');
    const sub = opts && opts.playlistTotal != null ? opts.playlistTotal + ' piezas en bucle' : 'Playlist automática';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd34d';
    ctx.font = `bold ${Math.max(8, Math.round(h / 9))}px "MS Sans Serif", Tahoma, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(titulo.slice(0, 22), w / 2, h / 2 - 4);
    ctx.fillStyle = '#7fd4d4';
    ctx.font = `${Math.max(7, Math.round(h / 13))}px Tahoma, sans-serif`;
    ctx.fillText(sub, w / 2, h / 2 + Math.round(h / 6));
    ctx.textAlign = 'start';
    return;
  }
  if (st.id === 'mediaplayer' || st.id === 'winamp') {
    ctx.fillStyle = '#00e000';
    ctx.font = 'bold 11px Tahoma,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.id === 'winamp' ? 'Winamp' : 'Admira Media Player', w / 2, h / 2 - 6);
    ctx.font = '10px Tahoma,sans-serif';
    ctx.fillStyle = '#c0c0c0';
    ctx.fillText(st.id === 'winamp' ? 'Última playlist y visualización' : 'Última playlist a pantalla completa', w / 2, h / 2 + 10);
    ctx.textAlign = 'start';
  }
}

/** ¿El puntero está en la franja inferior que enseña la barra auto-ocultable? */
export function enZonaBarra(y, stageH, zona = 8) {
  return Number.isFinite(y) && Number.isFinite(stageH) && y >= stageH - zona;
}

/* ───────── Pantalla del player de admira.tv por ordenador (Carlos, 12-dic-2026) ─────────
 * El protector «Player de admira.tv» pide a admira.tv una pantalla VIRTUAL. Antes era siempre la misma
 * (virtual-win95) y todos los Win95 veían lo mismo. Ahora cada ordenador del lab tiene la suya:
 *   MacStudio → virtual-win95-macstudio · MacMini → virtual-win95-macmini · MBP14 → virtual-win95-mbp14
 * y «Compartida» (virtual-win95) queda de respaldo cuando el ordenador no se ha elegido.
 * Un navegador no puede saber en qué ordenador está: se elige una vez (Propiedades de Pantalla, o abriendo
 * /windows95/?pc=macstudio) y queda guardado en ese navegador. Solo pantallas virtuales con nombre fijo
 * virtual-win95-<ordenador>: nunca se acepta un id de pantalla desde fuera, así que no hay forma de apuntar
 * a un reproductor físico. El contenido sale de admira.tv: piezas fijas (ids) o, si no hay, el hashtag
 * #win95-<ordenador> del Stock. Las piezas fijas se leen de /windows95/pantallas-ordenador.json. */
export const PC_KEY = 'admira-win95-pantalla-pc';
export const CANAL_URL = 'https://admira.tv/canal.html';
export const CIRCUITO_WIN95 = 'itcrowd-win95';
export const PANTALLA_COMPARTIDA = Object.freeze({ id: 'compartida', label: 'Compartida (todos los Win95)', screen: 'virtual-win95', tag: '', ids: Object.freeze([]), nota: '' });
export const ORDENADORES = Object.freeze([
  Object.freeze({ id: 'macstudio', label: 'MacStudio' }),
  Object.freeze({ id: 'macmini', label: 'MacMini' }),
  Object.freeze({ id: 'mbp14', label: 'MBP14' }),
]);
// La tapa del Duo tiene su propio player. El navegador solo puede pedir su canal de Win95.
const canales = new Set([PANTALLA_COMPARTIDA.screen, ...ORDENADORES.map(pc => "virtual-win95-" + pc.id)]);
export const canalProtector = id => canales.has(id) ? id : null;

const RE_ID_PIEZA = /^[A-Za-z0-9-]{1,80}$/;
const RE_TAG = /^[a-z0-9][a-z0-9-]{0,40}$/;

export function normalizarPc(raw) {
  const k = String(raw == null ? '' : raw).toLowerCase().replace(/^admira-?/, '').replace(/[^a-z0-9]/g, '');
  const o = ORDENADORES.find((x) => x.id === k);
  return o ? o.id : 'compartida';
}
export function leerPc(storage) {
  try { return normalizarPc(storage && storage.getItem(PC_KEY)); } catch { return 'compartida'; }
}
export function guardarPc(storage, id) {
  const v = normalizarPc(id);
  try {
    if (storage && v === 'compartida') storage.removeItem(PC_KEY);
    else if (storage) storage.setItem(PC_KEY, v);
  } catch (_) {}
  return v;
}
/** ?pc=macstudio en la URL de Win95: se guarda en este navegador y vale desde entonces. */
export function pcDesdeUrl(search, storage) {
  let v = null;
  try { v = new URLSearchParams(search || '').get('pc'); } catch (_) {}
  if (v == null) return null;
  const id = normalizarPc(v);
  if (id === 'compartida') return null;
  return guardarPc(storage, id);
}
/** Ordenador de este navegador: lo elegido; si no, el «este equipo» que ya conozca Win95; si no, Compartida. */
export function pcActual(storage) {
  const elegido = leerPc(storage);
  if (elegido !== 'compartida') return elegido;
  try { return normalizarPc(storage && storage.getItem('vuelta95.esteEquipo')); } catch { return 'compartida'; }
}
/** Pantalla que usa un ordenador. cfg = contenido de pantallas-ordenador.json (opcional); solo aporta etiqueta, nota y piezas fijas. */
export function pantallaDe(pcId, cfg) {
  const id = normalizarPc(pcId);
  if (id === 'compartida') return PANTALLA_COMPARTIDA;
  const o = ORDENADORES.find((x) => x.id === id);
  const c = (cfg && cfg.pantallas && cfg.pantallas[id]) || {};
  const ids = (Array.isArray(c.ids) ? c.ids : []).map(String).filter((s) => RE_ID_PIEZA.test(s)).slice(0, 12);
  const tag = RE_TAG.test(String(c.tag || '')) ? String(c.tag) : 'win95-' + id;
  return { id, label: o.label, screen: 'virtual-win95-' + id, tag, ids, nota: String(c.nota || '').slice(0, 160) };
}
export function urlProtectorTv(pcId, cfg, hashtag) {
  const p = pantallaDe(pcId, cfg);
  const tagElegido = limpiarHashtagSs(hashtag);
  let u = CANAL_URL + '?screen=' + p.screen + '&circuit=' + CIRCUITO_WIN95 + '&playerType=virtual&clean=1&mode=local&cam=0&shot=0&muted=1';
  if (tagElegido && tagElegido !== '__todos__') {
    u += '&tag=' + encodeURIComponent(tagElegido);
    return u;
  }
  if (p.id !== 'compartida') u += p.ids.length ? '&ids=' + p.ids.join(',') : '&tag=' + p.tag;
  return u;
}
export function resumenPantalla(pcId, cfg) {
  const p = pantallaDe(pcId, cfg);
  if (p.id === 'compartida') return 'Pantalla en uso: ' + p.screen + ' (compartida: todos los Win95 ven lo mismo).';
  const que = p.ids.length ? p.ids.length + ' pieza(s) fija(s) del Stock' + (p.nota ? ' · ' + p.nota : '') : 'las piezas del Stock con el hashtag #' + p.tag;
  return 'Pantalla en uso: ' + p.screen + ' · contenido: ' + que + '.';
}

