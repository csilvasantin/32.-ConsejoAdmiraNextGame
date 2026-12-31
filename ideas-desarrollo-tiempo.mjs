/** Horas reales del desarrollo de las ideas de los consejeros (Carlos, 31-dic-2026). */
import { instanteCreacion, partesMadrid, textoCreacion } from './win95-creacion-tiempo.mjs';

export function instanteDesarrollo(v) {
  if (typeof v === 'string' && /^\d{9,13}(?:\.\d+)?$/.test(v.trim())) v = Number(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return null;
    v = v < 100000000000 ? v * 1000 : v;
  }
  const t = instanteCreacion(v);
  return t != null && Number.isFinite(t) && Number.isFinite(new Date(t).getTime()) ? t : null;
}
export const isoDesarrollo = (v) => {
  const t = instanteDesarrollo(v);
  return t == null ? '' : new Date(t).toISOString();
};
export function primerInstante(...vs) {
  for (const v of vs) { const t = isoDesarrollo(v); if (t) return t; }
  return '';
}
export function encargoTerminado(status) {
  return ['done', 'published', 'publicado'].includes(String(status || '').toLowerCase());
}

// Publicación real que enlazó la demo de la idea #3298: v.30.12.2026.r835.12:22.
export const FIN_DEMO_PUBLICADA = Object.freeze({
  3298: { demo: '/windows95/demo-ojo-pantalla.html', fin: '2026-12-30T11:22:40Z' },
});

/** Estado y horas de una idea. No usa la hora actual como inicio ni como fin. */
export function calcularTiempoDesarrollo(idea, dev, catalogo = null) {
  const pieza = Number(idea && idea.pieza);
  if (dev && dev.tiempoDesarrollo) return dev.tiempoDesarrollo;
  const d = dev || {};
  const demo = idea && idea.demo;
  const activo = !!d.encargo;
  const terminado = !!demo || (activo && (d.desarrolloTerminado ?? encargoTerminado(d.estado)));
  if (!activo && !terminado && !(d.cuando && demo)) return null;

  const item = d.encargoVivo || null;
  let inicio = '', fuenteInicio = '';
  const candidatosInicio = [
    [d.inicio, 'inicio guardado'],
    [d.cuando, 'inicio guardado al crear el encargo'],
    [item && (item.ts || item.created_at || item.createdAt), 'creación del encargo'],
  ];
  for (const [v, f] of candidatosInicio) {
    inicio = isoDesarrollo(v);
    if (inicio) { fuenteInicio = f; break; }
  }

  let fin = '', fuenteFin = '';
  if (terminado) {
    const vivoTerminado = item && encargoTerminado(item.status);
    const historica = FIN_DEMO_PUBLICADA[pieza];
    const ruta = String(demo || '').split(/[?#]/)[0];
    const cat = catalogo && ruta
      ? ((catalogo.archivos && catalogo.archivos[ruta]) || (catalogo.demos || []).find((x) => x.url && String(x.url).split(/[?#]/)[0] === ruta))
      : null;
    const candidatosFin = [
      [d.fin, d.fuenteFin || 'fin guardado'],
      [d.terminadoEn, 'fin guardado'],
      [vivoTerminado && (item.published_at || item.done_at), 'finalización del encargo'],
      [idea && idea.demoCreada, idea && idea.fuenteDemoCreada || 'fecha registrada de la demo'],
      [historica && historica.demo === ruta ? historica.fin : '', 'publicación que enlazó la demo (r835)'],
      [cat && cat.creada, cat && cat.fuente || 'fecha registrada de la demo'],
    ];
    for (const [v, f] of candidatosFin) {
      const t = isoDesarrollo(v);
      if (!t) continue;
      // Una demo anterior al inicio del encargo no indica cuándo terminó ese desarrollo.
      if (inicio && Date.parse(t) < Date.parse(inicio)) continue;
      fin = t; fuenteFin = f; break;
    }
  }
  return { estado: terminado ? 'desarrollada' : 'en desarrollo', inicio, fin, fuenteInicio, fuenteFin };
}

function duracion(ms, en) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return s + ' s';
  const min = Math.floor(s / 60);
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  const partes = [];
  if (d) partes.push(d + (en ? ' d' : ' d'));
  if (h) partes.push(h + ' h');
  if (m) partes.push(m + ' min');
  return partes.join(' ');
}

export function vistaTiempoDesarrollo(t, ahora = Date.now(), idioma = 'es') {
  if (!t) return { texto: '', detalle: '' };
  const en = idioma === 'en';
  const hora = (v) => {
    const n = instanteDesarrollo(v);
    if (n == null) return '';
    if (!en) return textoCreacion(new Date(n).toISOString(), ahora);
    const p = partesMadrid(n), hoy = partesMadrid(ahora).fecha;
    if (p.fecha === hoy) return p.hora;
    const [y, m, d] = p.fecha.split('-');
    return d + '-' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m - 1] + (y !== hoy.slice(0, 4) ? '-' + y : '') + ' ' + p.hora;
  };
  const a = instanteDesarrollo(t.inicio), b = instanteDesarrollo(t.fin);
  const hecho = t.estado === 'desarrollada';
  let texto;
  if (hecho) {
    texto = (en ? 'developed · ' : 'desarrollada · ') +
      (a != null ? hora(a) : (en ? 'start unknown' : 'inicio sin dato')) + ' → ' +
      (b != null ? hora(b) : (en ? 'end unknown' : 'fin sin dato'));
  } else if (a != null) texto = (en ? 'in development since ' : 'en desarrollo desde ') + hora(a);
  else texto = en ? 'in development (start unknown)' : 'en desarrollo (inicio sin dato)';

  const completa = (n) => n == null ? (en ? 'no data' : 'sin dato') :
    new Date(n).toLocaleString(en ? 'en-GB' : 'es-ES', {
      timeZone: 'Europe/Madrid', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }) + ' (Madrid)';
  const final = hecho ? b : ahora;
  let dur = en ? 'no data' : 'sin dato';
  if (a != null && final != null && final >= a) dur = duracion(final - a, en) + (!hecho ? (en ? ' (ongoing)' : ' (en curso)') : '');
  const detalle = (en ? 'Start: ' : 'Inicio: ') + completa(a) +
    '\n' + (en ? 'End: ' : 'Fin: ') + (hecho ? completa(b) : (en ? 'in progress' : 'en curso')) +
    '\n' + (en ? 'Duration: ' : 'Duración: ') + dur;
  return { texto, detalle };
}

export function tiempoVisible(fila) {
  if (!fila || fila.estado === 'descartada' || fila.estado === 'sin desarrollar') return null;
  if (fila.tiempoDesarrollo) return fila.tiempoDesarrollo;
  if (fila.estado === 'en desarrollo' || fila.estado === 'desarrollada' || fila.estado === 'demo') {
    const t = fila.desarrollo && calcularTiempoDesarrollo(
      { pieza: fila.pieza, demo: fila.demo || (fila.estado === 'demo' ? 'demo' : '') },
      { ...fila.desarrollo, estado: fila.estado === 'desarrollada' ? 'done' : '' }
    );
    return t || {
      estado: fila.estado === 'en desarrollo' ? 'en desarrollo' : 'desarrollada',
      inicio: '', fin: '',
    };
  }
  return null;
}
