/**
 * Demo Ventiladores · popup del contenido en emisión (Carlos, 18-dic-2026):
 * «al hacer doble click en el ventilador se tiene que abrir una ventana popup con el contenido que esta emitiendo
 * en ese momento el ventilador (los cursos del consejero)».
 *
 * Lógica pura (sin DOM) de la ventana Win95 #ventpopup: qué emite cada ventilador según la pestaña (Entreno o Consejo),
 * qué manda el Gemelo digital de ainimation.studio al hacer doble clic en uno de sus ventiladores
 * ({type:'admira-fan-dblclick', fan, machine, src, mediaType, title}) y cómo se rotulan la barra de título y la barra de datos.
 */

export const TIPO_MENSAJE_GEMELO = 'admira-fan-dblclick';
export const ORIGENES_GEMELO = Object.freeze(['https://www.ainimation.studio', 'https://ainimation.studio']);
export const AYUDA_DOBLE_CLIC = 'Doble clic: ver el contenido en emisión';

const limpio = (s, max = 200) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);

export function ventiladorValidoPopup(n) {
  const k = Number(n);
  return Number.isInteger(k) && k >= 1 && k <= 7 ? k : null;
}

export function maquinaPopup(clave) {
  const s = String(clave == null ? '' : clave);
  if (/05$/.test(s)) return '05';
  if (/01$/.test(s)) return '01';
  return null;
}

/** URL reproducible admitida: https de Admira (Stock, API, store, live), ruta del propio Win95 (/assets/…) o data:image. */
export function urlSeguraPopup(u, origenPropio = '') {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);/i.test(s)) return s;
  if (/^\/(?!\/)[^\s]*$/.test(s)) return s;
  try {
    const x = new URL(s);
    if (origenPropio && x.origin === origenPropio && /^https?:$/.test(x.protocol)) return x.href;
    if (x.protocol !== 'https:') return '';
    if (/^(stock|api)\.admira\.store$/.test(x.hostname) || /^(www\.)?admira\.(store|live|studio)$/.test(x.hostname) || /^(www\.)?ainimation\.studio$/.test(x.hostname)) return x.href;
    if (/^(i\.ytimg\.com|img\.youtube\.com)$/.test(x.hostname)) return x.href;
    return '';
  } catch { return ''; }
}

export function tipoMedioPopup(url, tipo) {
  const t = String(tipo || '').toLowerCase();
  if (/^(video|capsula)$/.test(t)) return 'video';
  if (/^(imagen|image|img|ficha|retrato)$/.test(t)) return 'image';
  const u = String(url || '');
  if (/^data:image\//i.test(u)) return 'image';
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)) return 'video';
  if (/\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(u)) return 'image';
  return u ? 'video' : '';
}

/** Pieza de la playlist/Stock → {src, mediaType, poster, titulo, id}. */
function pieza(p) {
  if (!p) return null;
  const src = urlSeguraPopup(p.url);
  const tipo = tipoMedioPopup(src, p.tipo || p.type);
  return { id: String(p.id || p.stockId || ''), src, mediaType: src ? tipo : '', poster: urlSeguraPopup(p.miniatura || p.thumbnail || ''), titulo: limpio(p.titulo || p.title || '') };
}

/**
 * Lo que emite el ventilador n en la pestaña Entreno, con los mismos repartos que pinta la lista (ueFilas).
 * ctx = {consejero, ventilador, piezas, ronda, contenido:'videos'|'fichas'|'aprende', huecos, maquina, previo}
 */
export function contenidoEntreno(n, ctx, lib) {
  const k = ventiladorValidoPopup(n);
  const c = ctx && ctx.consejero;
  if (!k || !c || !lib) return null;
  const vp = lib.ventiladorValido ? lib.ventiladorValido(ctx.ventilador) : (Number(ctx.ventilador) || 1);
  const base = { fan: k, machine: maquinaPopup(ctx.maquina) || '05', consejero: c.persona || '', hashtag: c.hashtag ? '#' + c.hashtag : '', modo: 'entreno' };
  const retrato = () => ({ ...base, title: (c.persona || 'Consejero') + ' · retrato', src: urlSeguraPopup(c.img), mediaType: c.img ? 'image' : '', poster: '', clase: 'retrato' });
  if (c.retrato && k === vp) return retrato();
  const fans = lib.ventiladoresContenido(c, vp);
  const i = fans.indexOf(k);
  if (ctx.contenido === 'fichas' && lib.repartoFichas) {
    const x = lib.repartoFichas(c, vp).find((y) => y.n === k);
    if (x && x.principal) return retrato();
    if (x && x.ficha) {
      const src = '/assets/demo-ventiladores/entreno-' + String(c.hashtag) + '-v' + x.ficha.n + '.png';
      return { ...base, title: 'Ficha ' + x.ficha.n + ' · ' + x.ficha.categoria + ' · ' + x.ficha.texto, src, mediaType: 'image', poster: '', clase: 'ficha' };
    }
  } else {
    const lista = ctx.contenido === 'aprende' ? (ctx.huecos || []).filter(Boolean) : (ctx.piezas || []);
    const rep = lib.repartir(lista, fans.length, ctx.contenido === 'aprende' ? 0 : (ctx.ronda || 0));
    const p = i >= 0 ? pieza(rep[i]) : null;
    if (p && (p.src || p.poster)) return { ...base, title: p.titulo || ('pieza ' + p.id), src: p.src || p.poster, mediaType: p.src ? p.mediaType : 'image', poster: p.poster, stockId: p.id, clase: 'curso' };
  }
  // Sin contenido: el ventilador repite el retrato del consejero (o no tiene nada).
  if (c.retrato && c.img) return { ...retrato(), nota: 'Este ventilador no tiene contenido propio: repite el retrato de ' + c.persona + '.' };
  return { ...base, title: 'sin contenido', src: '', mediaType: '', poster: '', clase: 'vacio', nota: 'Este ventilador no tiene contenido asignado.' };
}

/** Lo que emite el ventilador n en la pestaña Consejo: el retrato del consejero de ese ventilador (con los cambios de la tabla). */
export function contenidoConsejo(n, maquina) {
  const k = ventiladorValidoPopup(n);
  if (!k || !maquina) return null;
  const x = (maquina.fans || []).find((f) => Number(f.n) === k);
  if (!x) return null;
  const tag = '';
  return { fan: k, machine: maquinaPopup(maquina.clave) || '01', consejero: x.persona || '', hashtag: tag, title: (x.persona || '') + (x.rol ? ' · ' + x.rol : '') + ' · retrato', src: urlSeguraPopup(x.img), mediaType: x.img ? 'image' : '', poster: '', stockId: x.id || '', clase: 'retrato', modo: 'consejo' };
}

/** Mensaje del Gemelo digital → contenido, o null si no es un doble clic de ventilador válido. */
export function leerMensajeGemelo(d, origen, origenPropio = '') {
  if (!d || typeof d !== 'object' || d.type !== TIPO_MENSAJE_GEMELO) return null;
  const o = String(origen || '');
  const local = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o);
  if (!(ORIGENES_GEMELO.includes(o) || (origenPropio && o === origenPropio) || local)) return null;
  const k = ventiladorValidoPopup(d.fan);
  if (!k) return null;
  const src = urlSeguraPopup(d.src, origenPropio);
  const poster = urlSeguraPopup(d.poster, origenPropio);
  const previo = urlSeguraPopup(d.previo, origenPropio);
  return {
    fan: k, machine: maquinaPopup(d.machine) || null, title: limpio(d.title, 200), consejero: limpio(d.consejero, 80), hashtag: limpio(d.hashtag, 40),
    src, mediaType: src ? tipoMedioPopup(src, d.mediaType) : '', poster, previo, stockId: limpio(d.stockId, 80), desdeGemelo: true,
  };
}

/** Une lo que sabe la Demo (consejero, hashtag) con lo que enseña el Gemelo (lo que está emitiendo de verdad). */
export function combinarConGemelo(local, gem) {
  if (!gem) return local;
  const base = local || { fan: gem.fan, machine: gem.machine || '05', consejero: '', hashtag: '' };
  const out = { ...base, fan: gem.fan, machine: gem.machine || base.machine };
  if (gem.consejero) out.consejero = gem.consejero;
  if (gem.hashtag) out.hashtag = gem.hashtag;
  if (gem.src) { out.src = gem.src; out.mediaType = gem.mediaType; out.poster = gem.poster || base.poster || ''; out.title = gem.title || base.title; if (gem.stockId) out.stockId = gem.stockId; out.nota = ''; }
  else if (gem.previo) { out.previo = gem.previo; if (!out.src) { out.src = gem.previo; out.mediaType = 'image'; out.title = gem.title || out.title; out.nota = 'Fotograma en directo del ventilador (el Gemelo no conoce la pieza del Stock).'; } }
  else if (gem.title && !out.title) out.title = gem.title;
  out.desdeGemelo = true;
  return out;
}

export function tituloVentanaPopup(info) {
  if (!info) return 'Ventilador';
  const t = limpio(info.title, 90);
  return 'Ventilador ' + info.fan + (t ? ' · ' + t : '') + (info.machine ? ' · AdmiraNeXT' + info.machine : '');
}

export function datosPopup(info) {
  if (!info) return [];
  const out = [['Ventilador', String(info.fan)], ['Máquina', info.machine ? 'AdmiraNeXT' + info.machine : '—']];
  out.push(['Consejero', (info.consejero || '—') + (info.hashtag ? ' · ' + info.hashtag : '')]);
  out.push(['Contenido', limpio(info.title, 200) || '—']);
  return out;
}
