/** Hora de creación en Europe/Madrid. */
export function instanteCreacion(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return null;
  // Sin zona indicada, la hora guardada es de Madrid.
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const naive = Date.parse(s.replace(' ', 'T') + 'Z');
    if (!Number.isFinite(naive)) return null;
    let t = naive;
    for (let n = 0; n < 2; n++) {
      const p = partesMadrid(t);
      const local = Date.parse(p.fecha + 'T' + p.hora + ':' + p.segundo + 'Z');
      t += naive - local;
    }
    return t;
  }
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

export function partesMadrid(t) {
  const o = {};
  for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t))) o[x.type] = x.value;
  return { fecha: o.year + '-' + o.month + '-' + o.day, hora: o.hour + ':' + o.minute, segundo: o.second };
}

export function textoCreacion(creada, ahora = Date.now(), diaReferencia = '') {
  const t = instanteCreacion(creada);
  if (t == null) return '';
  const p = partesMadrid(t);
  const hoy = partesMadrid(ahora).fecha;
  if (p.fecha === hoy || (diaReferencia && p.fecha === diaReferencia)) return p.hora;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const [y, m, d] = p.fecha.split('-');
  return d + '-' + meses[+m - 1] + (y !== hoy.slice(0, 4) ? '-' + y : '') + ' ' + p.hora;
}

