/**
 * Inicio › Documentos › Presentaciones por fecha (Carlos, 1-ene-2027, pt1464u).
 * Reutiliza las fechas y etiquetas de Contenidos. A diferencia de Contenidos, muestra todos los meses
 * que tienen presentaciones, incluido diciembre de 2026.
 */
import { fechaMadrid, hoyMadrid, etiquetaMes, etiquetaDia } from './win95-contenidos-lib.mjs';

export function diaDeIdea(i) {
  if (!i) return '';
  const dia = String(i.dia || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(dia)) {
    const t = Date.parse(dia + 'T12:00:00Z');
    if (Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === dia) return dia;
  }
  if (dia && dia.includes('T')) {
    const f = fechaMadrid(dia);
    if (f) return f.dia;
  }
  for (const v of [i.hora, i.registrada, i.createdAt, i.creado]) {
    const f = v ? fechaMadrid(v) : null;
    if (f) return f.dia;
  }
  return '';
}

export function vistaPresentaciones(lista, ahora = Date.now()) {
  const hoy = hoyMadrid(ahora);
  const fijas = [], todos = [], deHoy = [], proximas = [];
  const meses = new Map();
  for (const p of lista || []) {
    const fecha = diaDeIdea(p);
    if (!fecha) { fijas.push(p); continue; }
    const f = p.creado ? fechaMadrid(p.creado) : null;
    const ms = f ? f.ms : Date.parse(fecha + 'T12:00:00Z');
    todos.push({ ...p, dia: fecha, ms });
  }
  todos.sort((a, b) => b.dia.localeCompare(a.dia) || (Number(b.num) || 0) - (Number(a.num) || 0));
  for (const p of todos) {
    if (p.dia === hoy) { deHoy.push(p); continue; }
    /* Las ideas nocturnas para mañana ya se publican por la noche: se muestran directamente hasta que llegue su día. */
    if (p.dia > hoy) { proximas.push(p); continue; }
    const mes = p.dia.slice(0, 7);
    if (!meses.has(mes)) meses.set(mes, { mes, etiqueta: etiquetaMes(mes), total: 0, dias: [] });
    const m = meses.get(mes);
    let d = m.dias[m.dias.length - 1];
    if (!d || d.dia !== p.dia) {
      d = { dia: p.dia, etiqueta: etiquetaDia(p.dia), total: 0, elementos: [] };
      m.dias.push(d);
    }
    d.elementos.push(p); d.total++; m.total++;
  }
  for (const p of deHoy) {
    const mes = p.dia.slice(0, 7);
    if (!meses.has(mes)) meses.set(mes, { mes, etiqueta: etiquetaMes(mes), total: 0, dias: [] });
    meses.get(mes).total++;
  }
  return {
    fijas, todos, proximas,
    hoy: { dia: hoy, etiqueta: etiquetaDia(hoy), total: deHoy.length, elementos: deHoy },
    meses: [...meses.values()].sort((a, b) => b.mes.localeCompare(a.mes)),
    etiquetaDia
  };
}

/** Fechas conocidas de los PDF iniciales; la API autenticada devuelve las actuales. */
export const FECHAS_PDF_IDEAIA = Object.freeze({
  ideaia3292: {"dia":"2026-12-29","creado":"2026-12-29T22:22:00+01:00"},
  ideaia3293: {"dia":"2026-12-29","creado":"2026-12-29T23:13:38+01:00"},
  ideaia3294: {"dia":"2026-12-29","creado":"2026-12-30T00:17:23+01:00"},
  ideaia3295: {"dia":"2026-12-29","creado":"2026-12-30T01:08:26+01:00"},
  ideaia3296: {"dia":"2026-12-29","creado":"2026-12-30T02:17:31+01:00"},
  ideaia3297: {"dia":"2026-12-29","creado":"2026-12-30T03:11:36+01:00"},
  ideaia3298: {"dia":"2026-12-29","creado":"2026-12-30T04:16:04+01:00"},
  ideaia3299: {"dia":"2026-12-29","creado":"2026-12-30T05:15:02+01:00"},
  ideaia3300: {"dia":"2026-12-29","creado":"2026-12-30T06:16:39+01:00"},
  ideaia3301: {"dia":"2026-12-29","creado":"2026-12-30T07:18:00+01:00"},
  ideaia3302: {"dia":"2026-12-30","creado":"2026-12-30T10:50:00+01:00"},
  ideaia3303: {"dia":"2026-12-30","creado":"2026-12-30T10:51:00+01:00"},
  ideaia3304: {"dia":"2026-12-30","creado":"2026-12-30T10:52:00+01:00"},
  ideaia3305: {"dia":"2026-12-30","creado":"2026-12-30T10:53:00+01:00"},
  ideaia3310: {"dia":"2026-12-30","creado":"2026-12-30T10:58:00+01:00"},
  ideaia3306: {"dia":"2026-12-30","creado":"2026-12-30T10:54:00+01:00"},
  ideaia3307: {"dia":"2026-12-30","creado":"2026-12-30T10:55:00+01:00"},
  ideaia3308: {"dia":"2026-12-30","creado":"2026-12-30T10:56:00+01:00"},
  ideaia3309: {"dia":"2026-12-30","creado":"2026-12-30T10:57:00+01:00"},
  ideaia3311: {"dia":"2026-12-30","creado":"2026-12-30T11:05:00+01:00"},
  ideaia3322: {"dia":"2026-12-30","creado":"2026-12-30T16:40:00.000Z"},
  ideaia3321: {"dia":"2026-12-30","creado":"2026-12-30T16:41:00.000Z"},
  ideaia3314: {"dia":"2026-12-30","creado":"2026-12-30T16:42:00.000Z"},
  ideaia3323: {"dia":"2026-12-30","creado":"2026-12-30T16:43:00.000Z"},
  ideaia3315: {"dia":"2026-12-30","creado":"2026-12-30T16:44:00.000Z"},
  ideaia3317: {"dia":"2026-12-30","creado":"2026-12-30T16:45:00.000Z"},
  ideaia3318: {"dia":"2026-12-30","creado":"2026-12-30T16:46:00.000Z"},
  ideaia3319: {"dia":"2026-12-30","creado":"2026-12-30T16:47:00.000Z"},
  ideaia3320: {"dia":"2026-12-30","creado":"2026-12-30T16:48:00.000Z"},
  ideaia3316: {"dia":"2026-12-30","creado":"2026-12-30T16:49:00.000Z"},
  ideaia3331: {"dia":"2026-12-30","creado":"2026-12-30T20:38:00.000Z"},
  ideaia3324: {"dia":"2026-12-30","creado":"2026-12-30T20:30:00.000Z"},
  ideaia3325: {"dia":"2026-12-30","creado":"2026-12-30T20:31:00.000Z"},
  ideaia3326: {"dia":"2026-12-30","creado":"2026-12-30T20:32:00.000Z"},
  ideaia3327: {"dia":"2026-12-30","creado":"2026-12-30T20:33:00.000Z"},
  ideaia3328: {"dia":"2026-12-30","creado":"2026-12-30T20:34:00.000Z"},
  ideaia3329: {"dia":"2026-12-30","creado":"2026-12-30T20:35:00.000Z"},
  ideaia3330: {"dia":"2026-12-30","creado":"2026-12-30T20:36:00.000Z"},
  ideaia3333: {"dia":"2026-12-30","creado":"2026-12-30T20:37:00.000Z"},
  ideaia3332: {"dia":"2026-12-30","creado":"2026-12-30T20:39:00.000Z"}
});
