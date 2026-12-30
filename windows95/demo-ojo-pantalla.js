import { expandirSemaforo, etiquetaEstado } from '/win95-ojo-pantalla-lib.mjs';

const API = '/api/win95/ojo-pantalla';
const COLOR = { verde: '#22c55e', amarillo: '#f59e0b', rojo: '#ef4444', gris: '#64748b' };
const FILL = {
  verde: 'rgba(34,197,94,0.12)',
  amarillo: 'rgba(245,158,11,0.18)',
  rojo: 'rgba(239,68,68,0.22)',
  gris: 'rgba(100,116,139,0.12)',
};
const ETIQ_SEM = { verde: 'VERDE · OK', amarillo: 'AMARILLO · DUDOSO', rojo: 'ROJO · FALLO', gris: 'SIN SEÑAL' };

let pausado = false;
let timer = null;
let ultimoT = 0;
let configActual = null;
let calAbierto = false;

const $ = (id) => document.getElementById(id);

function horaMadrid(ms) {
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(ms)) + ' CET';
  } catch {
    return new Date(ms).toLocaleTimeString('es-ES');
  }
}

function fmtDuracion(seg) {
  const s = Math.max(0, Math.round(Number(seg) || 0));
  if (s === 0) return '0 s (en movimiento)';
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ' min ' + r + ' s';
}

function fmtEdad(ms) {
  if (ms == null) return 'sin lecturas';
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return 'hace ' + s + ' s';
  const m = Math.floor(s / 60);
  return 'hace ' + m + ' min';
}

function cargarImg(el, emptyEl, url) {
  el.onload = () => { el.hidden = false; if (emptyEl) emptyEl.hidden = true; };
  el.onerror = () => { /* mantiene última imagen válida */ };
  el.src = url;
}

function pintarOverlay(config, pantallas) {
  const svg = $('svgOverlay');
  if (!svg || !config || !config.regiones) return;
  const W = 1000, H = 562.5;
  const defs = [
    { id: 'palacio', label: 'Palacio de la Prensa' },
    { id: 'fnac', label: 'FNAC' },
  ];
  let out = '';
  for (const d of defs) {
    const q = config.regiones[d.id];
    if (!Array.isArray(q) || q.length !== 4) continue;
    const p = pantallas && pantallas[d.id] ? pantallas[d.id] : null;
    const sem = p ? p.semaforo : 'gris';
    const col = COLOR[sem] || COLOR.gris;
    const fill = FILL[sem] || FILL.gris;
    const pts = q.map(([x, y]) => (x * W).toFixed(1) + ',' + (y * H).toFixed(1)).join(' ');
    const lx = Math.max(8, Math.min(W - 210, q[0][0] * W));
    const ly = Math.max(26, q[0][1] * H - 10);
    const estTxt = p ? (p.estado === 'ok' ? 'OK' : p.etiquetaEstado) : 'Sin señal';
    out += '<g data-scr="' + d.id + '" style="cursor:pointer">'
      + '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + col + '" stroke-width="3.2" stroke-linejoin="round"/>'
      + '<rect x="' + lx.toFixed(1) + '" y="' + (ly - 20).toFixed(1) + '" rx="5" ry="5" width="184" height="22" fill="rgba(11,15,20,0.88)" stroke="' + col + '" stroke-width="1.4"/>'
      + '<circle cx="' + (lx + 11).toFixed(1) + '" cy="' + (ly - 9).toFixed(1) + '" r="4.5" fill="' + col + '"/>'
      + '<text x="' + (lx + 21).toFixed(1) + '" y="' + (ly - 5).toFixed(1) + '" fill="#f8fafc" font-size="11.5" font-weight="700" font-family="system-ui,sans-serif">'
      + d.label + ' · ' + estTxt + '</text>'
      + '</g>';
  }
  svg.innerHTML = out;
  svg.querySelectorAll('g[data-scr]').forEach((g) => {
    g.addEventListener('click', () => {
      const id = g.getAttribute('data-scr');
      for (const k of ['palacio', 'fnac']) {
        const c = $('card-' + k);
        if (c) c.classList.toggle('destacada', k === id);
      }
      setTimeout(() => {
        for (const k of ['palacio', 'fnac']) {
          const c = $('card-' + k);
          if (c) c.classList.remove('destacada');
        }
      }, 2200);
    });
  });
}

function pintarPantalla(id, p) {
  const sem = p ? p.semaforo : 'gris';
  const badge = $('badge-' + id);
  if (badge) {
    badge.className = 'sem-badge ' + sem;
    badge.innerHTML = '<span class="sem-dot"></span><span>' + (ETIQ_SEM[sem] || 'SIN SEÑAL') + '</span>';
  }
  const box = $('cropBox-' + id);
  if (box) box.className = 'crop-box ' + sem;
  const mot = $('motivo-' + id);
  if (mot) mot.textContent = p ? p.motivo : 'Sin lecturas recientes de la cámara.';
  $('m-' + id + '-brillo').textContent = p ? p.brillo.toFixed(1) + ' / 255' : '—';
  $('m-' + id + '-contraste').textContent = p ? p.contraste.toFixed(1) : '—';
  $('m-' + id + '-negro').textContent = p ? p.pctNegro.toFixed(1) + ' %' : '—';
  $('m-' + id + '-diff').textContent = p && p.diff !== null ? p.diff.toFixed(2) : '—';
  $('m-' + id + '-cong').textContent = p ? fmtDuracion(p.congeladaSeg) : '—';
}

function pintarTimeline(historial) {
  const arr = Array.isArray(historial) ? historial : [];
  $('tlMeta').textContent = arr.length + (arr.length === 1 ? ' muestra' : ' muestras');
  if (!arr.length) {
    $('tlBarPalacio').innerHTML = '';
    $('tlBarFnac').innerHTML = '';
    $('tlPctPalacio').textContent = 'Sin historial todavía';
    $('tlPctFnac').textContent = 'Sin historial todavía';
    $('tlStart').textContent = '—';
    return;
  }
  $('tlStart').textContent = horaMadrid(arr[0].t);
  $('tlEnd').textContent = horaMadrid(arr[arr.length - 1].t);
  for (const [id, barId, pctId] of [
    ['palacio', 'tlBarPalacio', 'tlPctPalacio'],
    ['fnac', 'tlBarFnac', 'tlPctFnac'],
  ]) {
    let verdes = 0;
    const html = arr.map((pt) => {
      const item = pt[id] || {};
      const sem = expandirSemaforo(item.s);
      if (sem === 'verde') verdes++;
      const tip = horaMadrid(pt.t) + ' · ' + etiquetaEstado(item.e) + ' · brillo ' + (item.b ?? '—');
      return '<div class="tl-seg ' + sem + '" title="' + tip.replace(/"/g, '&quot;') + '"></div>';
    }).join('');
    $(barId).innerHTML = html;
    const pct = Math.round((verdes / arr.length) * 100);
    $(pctId).textContent = pct + ' % OK';
  }
}

function pintarAlertas(alertas) {
  const el = $('alertsList');
  const arr = Array.isArray(alertas) ? alertas : [];
  $('alMeta').textContent = arr.length ? (arr.length + ' registradas') : 'Sin incidencias';
  if (!arr.length) {
    el.innerHTML = '<div class="vacio">Sin incidencias registradas en las últimas horas. Ambas pantallas estables.</div>';
    return;
  }
  el.innerHTML = arr.slice(0, 20).map((a) => {
    const sem = a.a || 'gris';
    const trans = (a.de || 'gris') + ' → ' + sem;
    return '<div class="alerta ' + sem + '">'
      + '<div><strong>' + (a.nombre || a.pantalla) + '</strong> · <span>' + trans + '</span><br>'
      + '<span style="color:#9fb0c7">' + (a.motivo || etiquetaEstado(a.estado)) + '</span></div>'
      + '<span class="alerta-t">' + horaMadrid(a.t) + '</span>'
      + '</div>';
  }).join('');
}

function pintarFormularioCal(config) {
  if (!config || !config.regiones) return;
  const nombres = ['TL', 'TR', 'BR', 'BL'];
  for (const [id, contId] of [['palacio', 'calPalacio'], ['fnac', 'calFnac']]) {
    const q = config.regiones[id] || [[0,0],[1,0],[1,1],[0,1]];
    $(contId).innerHTML = q.map((pt, idx) =>
      '<label class="cal-pt">' + nombres[idx]
      + ' X<input type="number" step="0.001" min="0" max="1" data-cal="' + id + '-' + idx + '-x" value="' + pt[0] + '">'
      + ' Y<input type="number" step="0.001" min="0" max="1" data-cal="' + id + '-' + idx + '-y" value="' + pt[1] + '">'
      + '</label>'
    ).join('');
  }
}

async function refrescar(forzarImg = false) {
  try {
    const r = await fetch(API, { cache: 'no-store' });
    if (!r.ok) {
      $('livePill').className = 'pill off';
      $('liveTxt').textContent = 'Sesión requerida (HTTP ' + r.status + ')';
      return;
    }
    const d = await r.json();
    if (!d.ok) return;
    configActual = d.config;
    if (calAbierto && !$('calPalacio').innerHTML) pintarFormularioCal(configActual);

    const pill = $('livePill');
    if (d.online) {
      pill.className = 'pill on';
      $('liveTxt').textContent = 'EN VIVO · ' + fmtEdad(d.edadMs);
    } else {
      pill.className = 'pill off';
      $('liveTxt').textContent = d.ultimoMs ? ('SIN SEÑAL · ' + fmtEdad(d.edadMs)) : 'Esperando cámara…';
    }
    $('camMeta').textContent = (d.camara || 'AdmiraNeXT01') + ' · ' + (d.resolucion || '1920x1080');
    $('camHora').textContent = d.ultimoMs ? ('Última captura: ' + horaMadrid(d.ultimoMs)) : 'Sin capturas aún';

    pintarOverlay(d.config, d.pantallas);
    pintarPantalla('palacio', d.pantallas && d.pantallas.palacio);
    pintarPantalla('fnac', d.pantallas && d.pantallas.fnac);
    pintarTimeline(d.historial);
    pintarAlertas(d.alertas);

    if (d.ultimoMs && (forzarImg || d.ultimoMs !== ultimoT)) {
      ultimoT = d.ultimoMs;
      const q = '&t=' + encodeURIComponent(String(d.ultimoMs));
      cargarImg($('imgOverview'), $('overviewEmpty'), API + '?img=overview' + q);
      cargarImg($('img-palacio'), $('empty-palacio'), API + '?img=palacio' + q);
      cargarImg($('img-fnac'), $('empty-fnac'), API + '?img=fnac' + q);
    }
  } catch {
    $('livePill').className = 'pill off';
    $('liveTxt').textContent = 'Error de red';
  }
}

function arrancar() {
  if (timer) clearInterval(timer);
  timer = setInterval(() => { if (!pausado) refrescar(false); }, 8000);
}

$('btnRefresh').addEventListener('click', () => refrescar(true));
$('btnPause').addEventListener('click', () => {
  pausado = !pausado;
  $('btnPause').textContent = pausado ? 'Reanudar' : 'Pausar';
});
$('btnCal').addEventListener('click', () => {
  calAbierto = !calAbierto;
  $('calPanel').classList.toggle('open', calAbierto);
  if (calAbierto && configActual) pintarFormularioCal(configActual);
});
$('btnCalSave').addEventListener('click', async () => {
  const regiones = { palacio: [], fnac: [] };
  for (const id of ['palacio', 'fnac']) {
    for (let i = 0; i < 4; i++) {
      const x = Number(document.querySelector('[data-cal="' + id + '-' + i + '-x"]').value);
      const y = Number(document.querySelector('[data-cal="' + id + '-' + i + '-y"]').value);
      regiones[id].push([x, y]);
    }
  }
  $('calMsg').textContent = 'Guardando…';
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accion: 'config', regiones }),
  });
  const d = await r.json().catch(() => ({}));
  $('calMsg').textContent = d.ok ? 'Calibración guardada.' : ('Error: ' + (d.error || r.status));
  if (d.ok) refrescar(false);
});
$('btnCalReset').addEventListener('click', async () => {
  $('calMsg').textContent = 'Restaurando…';
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accion: 'config', reset: true }),
  });
  const d = await r.json().catch(() => ({}));
  if (d.ok && d.config) {
    configActual = d.config;
    pintarFormularioCal(d.config);
    $('calMsg').textContent = 'Calibración inicial restaurada.';
    refrescar(false);
  }
});
$('btnClose').addEventListener('click', () => {
  if (timer) clearInterval(timer);
  try { window.parent.postMessage({ tipo: 'demo-ojo-pantalla-cerrar' }, location.origin); } catch {}
});

window.DemoOjoPantalla = {
  parar() { if (timer) { clearInterval(timer); timer = null; } },
};

refrescar(true);
arrancar();
