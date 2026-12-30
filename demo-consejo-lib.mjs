/* Demo Consejo (Carlos, 30-dic-2026): solo las ideas de la última noche.
 * La noche empieza a las 22:00 (Madrid) y sus ideas pertenecen al día siguiente.
 * Sin datos incrustados: filtra la semilla + KV que devuelve /api/consejo/ideas-consejeros. */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });

export function diaDeIdeas(momento) {
  const t = momento instanceof Date ? momento.getTime() : (typeof momento === 'number' ? momento : Date.parse(momento));
  if (!Number.isFinite(t)) return '';
  const p = {};
  for (const x of FMT.formatToParts(new Date(t))) p[x.type] = x.value;
  const d = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)));
  if (Number(p.hour) >= 22) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function etiquetaDia(dia) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dia || ''))) return '';
  const [y, m, d] = dia.split('-');
  return 'Ideas del ' + Number(d) + '-' + MESES[Number(m) - 1] + '-' + y;
}

export function ideasDelDia(consejeros, ahora = Date.now()) {
  const dia = diaDeIdeas(ahora instanceof Date ? ahora.getTime() : (typeof ahora === 'number' ? ahora : Date.parse(ahora)));
  const lista = (Array.isArray(consejeros) ? consejeros : []).filter((c) => c && c.idea && (c.idea.dia || diaDeIdeas(c.idea.hora)) === dia);
  // Actuales, después Leyendas y, al cerrar, Carlos Silva (el Arquitecto).
  const orden = [...lista.filter((c) => c.mesa === 'actuales'), ...lista.filter((c) => c.mesa !== 'actuales' && c.mesa !== 'arquitecto'), ...lista.filter((c) => c.mesa === 'arquitecto')];
  return { dia, titulo: etiquetaDia(dia), total: orden.length, consejeros: orden };
}
