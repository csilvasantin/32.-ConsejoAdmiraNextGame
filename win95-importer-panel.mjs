/**
 * Panel lateral «AdmiraStudio Importer» de la Demo Ventiladores (modo Entreno · Carlos, 10-dic-2026).
 * Enseña, junto a la ventana (como el gemelo digital), el flujo REAL de Entrenar consejero:
 *   consejero + hashtag + expertise → consulta de Shorts de YouTube (/api/win95/entrenar) → candidatos con miniatura →
 *   envío uno a uno a AdmiraStudioImporter (stock.html?importSource=chrome&importUrl=…&importTags=…&importAutostart=1)
 *   en un visor embebido de admira.studio → sondeo del Stock hasta que cada vídeo aparece con su id.
 * Estados honestos (ver win95-importer-lib.mjs): lo que el navegador no puede saber desde otro origen se dice como tal.
 * Lógica pura en win95-importer-lib.mjs y win95-entrenar-lib.mjs; aquí solo DOM y red.
 */
import { PERIODOS, PERIODO_DEFECTO, MAX_IMPORTAR, ESPERA_IMPORT_MS, urlImportador, expertiseDe, construirConsulta, STUDIO_STOCK, N_CONTENIDO, limpiarBusquedaContenido, busquedaContenidoDe, guardarBusquedaContenido, CLAVE_BUSQUEDA_CONTENIDO } from './win95-entrenar-lib.mjs?v=20261218-contenido';
import * as EM from './win95-emision-lib.mjs?v=20261210-shorts';
import * as IL from './win95-importer-lib.mjs?v=20261210-columnas';
import * as GS from './win95-grid-sort-lib.mjs?v=20261201-orden-cabezales';

export const URL_ENTRENAR = '/api/win95/entrenar';
import { crearCuadernoCapsulas } from './consejero-capsula-panel.mjs';
export const URL_IMPORTAR = '/api/win95/importar';
export const VENTANA_IMPORTADOR = 'admira-importer';
export const SONDEO_MS = 8000;
export const CLAVE_EXPERTISE = EM.CLAVE_EXPERTISE || 'admira:ventiladores:expertise';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vistasTxt = (n) => !n ? '' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' K' : String(n);

/** Expertise editada en la tabla de consejeros ({'#hashtag': texto}) o null. */
export function expertiseEditada(storage) {
  try { const v = JSON.parse((storage || globalThis.localStorage).getItem(CLAVE_EXPERTISE) || 'null'); return v && typeof v === 'object' ? v : null; } catch (_) { return null; }
}

const CSS = `
:is(#ventdemo,#entrenarwin) .vd-imp{display:none;flex-direction:column;gap:4px;font:11px Tahoma,'MS Sans Serif',sans-serif}
:is(#ventdemo,#entrenarwin) .vd-imp .im-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
:is(#ventdemo,#entrenarwin) .vd-imp .im-pill{border:1px inset #fff;background:#fff;padding:0 5px;font-size:10px;color:#404040}
:is(#ventdemo,#entrenarwin) .vd-imp .im-pill.vivo{color:#000080;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-pill.ok{color:#006400;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-abrir{margin-left:auto;font-size:10px;color:#000080}
:is(#ventdemo,#entrenarwin) .vd-imp .im-bar .btn{min-width:0;width:auto;padding:0 7px;line-height:14px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-ficha{border:1px inset #fff;background:#fff;padding:2px 5px;color:#000080;font-weight:bold;line-height:13px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-fila{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
:is(#ventdemo,#entrenarwin) .vd-imp .im-fila input[type=text]{flex:1;min-width:120px;font:11px Tahoma,sans-serif}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand{border:2px inset #fff;background:#fff;overflow:auto;min-height:92px;max-height:190px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c{display:flex;align-items:center;gap:5px;padding:2px 4px;border-bottom:1px solid #e0e0e0}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c.rec{background:#f3f6ff}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c.actual{background:#fff6cc}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c.enstock{background:#e6ffe6}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c img{width:56px;height:32px;object-fit:cover;background:#000;flex:none}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-t{flex:1;min-width:0;line-height:12px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-t a{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#000}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-t small{color:#606060}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e{flex:none;max-width:130px;text-align:right;font-size:10px;line-height:11px;color:#404040}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.importando,:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.enviado{color:#000080;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.enstock{color:#006400;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.sesion,:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.sinconfirmar{color:#9a5b00;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e.error{color:#a00000;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-c .im-e{max-width:170px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio-c{padding:8px;color:#606060}
:is(#ventdemo,#entrenarwin) .vd-imp .im-prog{flex:1;min-width:60px;height:12px;border:2px inset #fff;background:#fff}
:is(#ventdemo,#entrenarwin) .vd-imp .im-prog i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#000080 0 8px,#fff 8px 10px)}
:is(#ventdemo,#entrenarwin) .vd-imp .im-visor{position:relative;flex:1 1 150px;min-height:130px;border:2px inset #fff;background:#05070d}
:is(#ventdemo,#entrenarwin) .vd-imp .im-visor iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#05070d}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio{position:absolute;inset:0;display:flex;flex-direction:column;gap:5px;align-items:center;justify-content:center;text-align:center;padding:8px;color:#c8d0e0;font-size:11px;line-height:14px;overflow:auto}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .btn{min-width:0;width:auto;padding:0 8px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .ok{color:#6cff6c;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .aviso{color:#ffd24a}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .im-srv{display:flex;gap:8px;align-items:center;text-align:left;max-width:100%}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .im-srv img{width:96px;height:54px;object-fit:cover;border:2px inset #fff;flex:none;background:#000}
:is(#ventdemo,#entrenarwin) .vd-imp .im-vacio .im-fase{color:#7fd4ff;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log{height:78px;overflow:auto;border:2px inset #fff;background:#000;color:#c0c0c0;font:10px/12px 'Lucida Console',monospace;padding:2px 4px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log div{white-space:pre-wrap;word-break:break-word}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log .busca{color:#7fd4ff}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log .ok{color:#6cff6c}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log .aviso{color:#ffd24a}
:is(#ventdemo,#entrenarwin) .vd-imp .im-log .error{color:#ff7b7b}
:is(#ventdemo,#entrenarwin) .vd-imp .im-nota{color:#404040;font-size:10px;line-height:12px}

/* Tabla de candidatos (Carlos 10-dic-2026): misma retícula que la tabla de consejeros */
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand{max-height:230px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-lv{display:block;width:100%}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvh{position:sticky;top:0;z-index:3;display:flex;height:18px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvh .lvhc{position:relative;box-sizing:border-box;flex:none;padding:2px 4px 0;white-space:nowrap;overflow:hidden;background:#c0c0c0;box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080;border-right:1px solid #808080;cursor:default}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvh .lvhc.lv-sort{cursor:pointer}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lv-resizer{position:absolute;right:-4px;top:0;width:8px;height:100%;cursor:col-resize;touch-action:none;z-index:2}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr{display:flex;height:34px;align-items:stretch}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr>div{flex:none;box-sizing:border-box;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-right:1px solid #d4d4d4;border-bottom:1px solid #d4d4d4;display:flex;align-items:center}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr>div:last-child,:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvh>div:last-child{flex:1 1 0!important;min-width:104px;width:auto!important;border-right:0}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvh .lvhc.lv-flex,:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr>div.im-k2{flex:1.2 1 0}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr.rec{background:#f3f6ff}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr.actual{background:#fff6cc}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr.enstock{background:#e6ffe6}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr img{width:56px;height:30px;object-fit:cover;background:#000;flex:none}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr .im-k0{justify-content:center;padding:0}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr .im-k2{flex-direction:column;align-items:flex-start;justify-content:center;line-height:12px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr .im-k2 a{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-width:100%;overflow:hidden;white-space:normal;word-break:break-word;color:#000;line-height:11px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr .im-k2 small{color:#606060}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .lvr .im-k4{gap:4px}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-pb{display:inline-block;flex:0 1 44px;min-width:18px;height:12px;padding:1px;background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-pb i{display:block;height:100%;background:repeating-linear-gradient(90deg,#000080 0 6px,transparent 6px 8px)}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-pct,:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-mb{font-size:10px;white-space:nowrap}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e{font-size:10px;line-height:11px;color:#404040;white-space:normal;max-width:none}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.importando,:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.enviado{color:#000080;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.enstock{color:#006400;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.sesion,:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.sinconfirmar{color:#9a5b00;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-cand .im-e.error{color:#a00000;font-weight:bold}
:is(#ventdemo,#entrenarwin) .vd-imp .im-pie-t{padding:2px 4px;color:#606060;font-size:10px;border-top:1px solid #e0e0e0}
`;

export function crearImporter(env) {
  const doc = env.document || document, win = env.window || window;
  const f = env.fetch || ((...a) => win.fetch(...a));
  const ahora = env.now || (() => Date.now());
  const st = { consejero: null, datos: null, candidatos: [], sel: new Set(), tanda: null, buscando: false, log: [], prevQ: '', tema: '', abierta: false, sesionTimer: 0, poll: 0, pop: null, via: 'servidor', nodoTimer: 0, job: null };
  let root = null, cuaderno = null;

  const $ = (s) => root && root.querySelector('[data-im="' + s + '"]');
  const getJson = (url) => f(url, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
    .then((r) => r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status })).then((j) => (r.status === 401 ? { ok: false, error: 'inicia sesión en admira.live (pase consejo o Google)' } : j)), () => ({ ok: false, error: 'sin red' }));

  function nota(tipo, texto) {
    st.log = IL.anotar(st.log, ahora(), tipo, texto);
    const l = $('log'); if (!l) return;
    l.innerHTML = st.log.map((x) => `<div class="${esc(x.tipo)}">${esc(x.hora)}  ${esc(x.texto)}</div>`).join('');
    l.scrollTop = l.scrollHeight;
  }
  function pill(txt, cls) { const p = $('pill'); if (p) { p.textContent = txt; p.className = 'im-pill' + (cls ? ' ' + cls : ''); } }
  function progreso() {
    const i = root && root.querySelector('.im-prog i'); if (!i) return;
    const r = st.tanda ? IL.resumen(st.tanda) : null;
    i.style.width = r && r.total ? Math.round(((r.enStock + r.sinConfirmar + r.errores) / r.total) * 100) + '%' : '0';
  }

  function expertiseActual() {
    const c = st.consejero; if (!c) return '';
    return expertiseDe(c.hashtag, EM.EXPERTISE_CONSEJEROS, expertiseEditada(win.localStorage));
  }
  function consultaPrevia() {
    const c = st.consejero; if (!c) return '';
    const e = EM.especialidadDeTag ? EM.especialidadDeTag(c.hashtag) : null;
    return construirConsulta(expertiseActual(), e && e.consulta);
  }
  function pintarFicha() {
    const c = st.consejero, fi = $('ficha'); if (!fi) return;
    if (!c) { fi.textContent = 'Elige un consejero en la Demo Ventiladores (modo Entreno).'; return; }
    const e = EM.especialidadDeTag ? EM.especialidadDeTag(c.hashtag) : null;
    fi.textContent = IL.fichaTexto(c.persona, c.hashtag, expertiseActual(), e && e.especialidad);
    const q = $('q'), prev = consultaPrevia();
    if (q && (!q.value || q.value === st.prevQ)) q.value = prev;
    st.prevQ = prev;
  }
  /* Tabla de candidatos estilo Excel/Win95 (como la tabla de consejeros): ☐ · Miniatura · Nombre · Vistas · Progreso · Estado.
     El orden elegido solo cambia la VISTA; la cola real de importación sigue el orden de los candidatos. */
  const storage = () => { try { return win.localStorage; } catch (_) { return null; } };
  function ordenTabla() { try { return GS.leerOrden(IL.GRID_IMPORTER, null); } catch (_) { return st.orden || null; } }
  function columnasTabla() {
    let g = null; try { const s = storage(); g = s && JSON.parse(s.getItem(IL.CLAVE_COLUMNAS_IMPORTER) || 'null'); } catch (_) { g = null; }
    return IL.columnasImporter(g);
  }
  function itemDe(id) { const t = st.tanda; return (t && t.items[id]) || (!t && st.resultados && st.resultados[id]) || null; }
  function celdaProgreso(it) {
    const p = IL.progresoFila(it);
    if (!p.texto) return '';
    const tit = p.nota || p.texto;
    if (!p.barra) return `<span class="im-mb" title="${esc(tit)}">${esc(p.texto)}${p.nota ? '<small>*</small>' : ''}</span>`;
    return `<span class="im-pb" title="${esc(tit)}"><i style="width:${p.pct}%"></i></span><span class="im-pct">${p.pct} %</span>`;
  }
  function pintarCandidatos() {
    const box = $('cand'); if (!box) return;
    const c = st.consejero, t = st.tanda;
    if (st.buscando) { box.innerHTML = '<div class="im-vacio-c">Buscando Shorts en YouTube…</div>'; }
    else if (!st.candidatos.length) {
      box.innerHTML = '<div class="im-vacio-c">' + (st.datos ? 'Sin Shorts nuevos para esta consulta. Prueba otro periodo u otra búsqueda.' : 'Sin buscar todavía: pulsa «Buscar» (o «Entrenar consejero») para que el Importer busque Shorts de su expertise.') + '</div>';
    } else {
      const cols = columnasTabla(), sort = ordenTabla();
      const vista = IL.ordenarCandidatos(st.candidatos, itemDe, sort);
      let sinTotal = false;
      const cab = '<div class="lvh">' + cols.map((col, i) => {
        const ordenable = col[2];
        const flecha = ordenable && sort && sort.key === col[0] ? (sort.dir < 0 ? ' ▼' : ' ▲') : '';
        const attr = ordenable ? ' data-sort="' + esc(col[0]) + '" title="Ordenar por ' + esc(col[0]) + ' (clic: ascendente, otro clic: descendente)"' : '';
        return '<div class="lvhc' + (ordenable ? ' lv-sort' : '') + (col[0] === 'Nombre' ? ' lv-flex' : '') + '" data-col="' + i + '"' + attr + ' style="width:' + col[1] + 'px">' + esc(col[0]) + flecha + '<i class="lv-resizer" data-col="' + i + '"></i></div>';
      }).join('') + '</div>';
      const filas = vista.map((v, i) => {
        const it = itemDe(v.id), vistaE = IL.estadoColumna(it), p = IL.progresoFila(it);
        if (p.nota && p.pct == null && p.mb > 0) sinTotal = true;
        const cls = (v.recomendado ? 'rec ' : '') + (t && t.actual === v.id ? 'actual ' : '') + (it && it.estado === 'enstock' ? 'enstock' : '');
        const celdas = [
          `<input type="checkbox" data-id="${esc(v.id)}"${st.sel.has(v.id) ? ' checked' : ''}${t ? ' disabled' : ''} aria-label="Importar ${esc(v.titulo)}">`,
          `<img src="${esc(v.miniatura)}" alt="" loading="lazy">`,
          `<a href="${esc(v.url)}" target="_blank" rel="noopener" title="${esc(v.titulo)}">${esc(v.titulo)}</a><small>${esc(v.canal)}${v.duracionTxt ? ' · ' + esc(v.duracionTxt) : ''}</small>`,
          esc(v.vistas ? vistasTxt(v.vistas) : '—'),
          celdaProgreso(it),
          `<span class="im-e ${esc(vistaE.cls)}" data-estado="${esc(vistaE.cls)}" title="${esc(vistaE.txt)}">${esc(vistaE.txt)}</span>`,
        ];
        return `<div class="lvr im-r ${cls}" data-i="${i}" data-id="${esc(v.id)}">` + celdas.map((x, k) => `<div class="im-k${k}" style="width:${cols[k][1]}px">${x}</div>`).join('') + '</div>';
      }).join('');
      const sc = box.scrollTop;
      box.innerHTML = '<div class="im-lv">' + cab + filas + '</div>' + (sinTotal ? '<div class="im-pie-t">* MB ya descargados en el nodo: el nodo admira-tube no informa del tamaño total, así que no hay %.</div>' : '');
      box.scrollTop = sc;
    }
    const b = $('importar');
    if (b) { b.textContent = 'Importar seleccionados (' + st.sel.size + ')'; b.disabled = !c || !st.sel.size || st.sel.size > MAX_IMPORTAR || !!t; }
    progreso();
  }
  function cablearTabla() {
    const box = $('cand'); if (!box || typeof box.getAttribute !== 'function' || typeof box.addEventListener !== 'function' || box.getAttribute('data-tabla') === '1') return;
    box.setAttribute('data-tabla', '1');
    const ya = { k: '', t: 0 };
    const ordenar = (hc) => {
      const key = hc.getAttribute('data-sort');
      const nuevo = GS.alternarOrden(ordenTabla(), key);
      st.orden = nuevo;
      try { GS.guardarOrden(IL.GRID_IMPORTER, nuevo); } catch (_) {}
      pintarCandidatos();
    };
    // Como en la tabla de consejeros: se ordena al pulsar (el sondeo del nodo repinta cada 3 s y perdería el click).
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target.closest && e.target.closest('.lv-resizer'))) return;
      const hc = e.target.closest && e.target.closest('.lvhc[data-sort]'); if (!hc) return;
      ya.k = hc.getAttribute('data-sort'); ya.t = Date.now(); ordenar(hc);
    }, true);
    box.addEventListener('click', (e) => {
      const hc = e.target.closest && e.target.closest('.lvhc[data-sort]'); if (!hc || (e.target.closest && e.target.closest('.lv-resizer'))) return;
      e.preventDefault(); e.stopPropagation();
      if (ya.k === hc.getAttribute('data-sort') && Date.now() - ya.t < 2500) { ya.k = ''; return; }
      ordenar(hc);
    });
    box.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest && e.target.closest('.lv-resizer'); if (!grip) return;
      e.preventDefault(); e.stopPropagation();
      const col = +grip.getAttribute('data-col'), inicio = columnasTabla().map((c) => c[1]);
      const pid = e.pointerId, sx = e.clientX, scale = (typeof win.SCALE === 'number' && win.SCALE) ? win.SCALE : 1;
      try { grip.setPointerCapture(pid); } catch (_) {}
      let ultimos = inicio;
      const mover = (ev) => {
        if (ev.pointerId !== pid) return; ev.preventDefault();
        ultimos = inicio.slice();
        ultimos[col] = Math.max(IL.COL_IMP_MIN, Math.min(IL.COL_IMP_MAX, Math.round(inicio[col] + (ev.clientX - sx) / scale)));
        box.querySelectorAll('.lvh .lvhc, .lvr > div').forEach((cell) => {
          const row = cell.parentNode, idx = row.classList.contains('lvh') ? +cell.getAttribute('data-col') : [...row.children].indexOf(cell);
          if (idx >= 0 && ultimos[idx] != null) cell.style.width = ultimos[idx] + 'px';
        });
      };
      const soltar = (ev) => {
        if (ev.pointerId !== pid) return;
        doc.removeEventListener('pointermove', mover, true); doc.removeEventListener('pointerup', soltar, true); doc.removeEventListener('pointercancel', soltar, true);
        try { const s = storage(); if (s) s.setItem(IL.CLAVE_COLUMNAS_IMPORTER, JSON.stringify(ultimos)); } catch (_) {}
      };
      doc.addEventListener('pointermove', mover, true); doc.addEventListener('pointerup', soltar, true); doc.addEventListener('pointercancel', soltar, true);
    }, true);
  }
  function montar() {
    if (root) return;
    root = env.root || doc.getElementById('imPanel');
    if (!doc.getElementById('importerCss')) { const s = doc.createElement('style'); s.id = 'importerCss'; s.textContent = CSS; doc.head.appendChild(s); }
    root.innerHTML =
      '<div class="im-bar"><b>AdmiraStudio Importer</b><span class="im-pill" data-im="pill">en espera</span>' +
      '<a class="im-abrir" data-im="abrir" href="' + esc(STUDIO_STOCK) + '" target="' + VENTANA_IMPORTADOR + '" rel="noopener" title="Abre admira.studio/stock.html en una ventana propia (con tu sesión)">stock.html ↗</a>' +
      '<button class="btn" data-im="cerrar" type="button" title="Cerrar el panel">×</button></div>' +
      '<div class="im-ficha" data-im="ficha"></div>' +
      '<div class="im-cuaderno" data-im="cuaderno" style="max-height:52vh;overflow:auto;flex-shrink:0"></div>' +
      '<div class="im-fila"><label>Shorts de YouTube</label><input type="text" data-im="q" maxlength="120" title="Consulta = expertise del consejero (columna Expertise de la tabla) + su especialidad; se puede retocar aquí">' +
      '<select data-im="periodo" title="Solo vídeos nuevos">' + Object.keys(PERIODOS).map((k) => `<option value="${esc(k)}"${k === PERIODO_DEFECTO ? ' selected' : ''}>${esc(PERIODOS[k].txt)}</option>`).join('') + '</select>' +
      '<button class="btn" data-im="buscar" type="button">Buscar</button></div>' +
      '<div class="im-cand" data-im="cand" role="list"></div>' +
      '<div class="im-fila"><button class="btn" data-im="importar" type="button" title="Envía cada Short a AdmiraStudioImporter (en el visor de abajo, con tu sesión de admira.studio) y vigila el Stock">Importar seleccionados (0)</button>' +
      '<button class="btn" data-im="ventana" type="button" style="display:none" title="Abre la importación actual en una ventana de admira.studio (si el visor pide sesión)">Abrir en ventana</button>' +
      '<button class="btn" data-im="releer" type="button" title="Vuelve a leer la playlist #hashtag y la pone en los ventiladores">Releer playlist</button>' +
      '<span class="im-prog"><i></i></span></div>' +
      '<div class="im-visor"><iframe data-im="frame" title="admira.studio · Stock · AdmiraStudio Importer" referrerpolicy="origin" allow="clipboard-write"></iframe>' +
      '<div class="im-vacio" data-im="vacio"></div></div>' +
      '<div class="im-log" data-im="log" role="log" aria-live="polite" aria-label="Registro del Importer"></div>' +
      '<div class="im-nota">La importación se hace aquí mismo: admira.live pide al nodo admira-tube de la flota (Mac Studio) que descargue cada Short, de uno en uno, y lo publique en el Stock con #hashtag y entrenar-consejero. «en Stock · id» solo cuando el nodo o el índice del Stock lo confirman.</div>';
    if (env.sinPlaylist) { const rl = $('releer'); if (rl) rl.style.display = 'none'; }
    pintarVisor();
    root.addEventListener('click', onClick);
    root.addEventListener('change', (e) => { const cb = e.target.closest && e.target.closest('input[data-id]'); if (cb) { cb.checked ? st.sel.add(cb.dataset.id) : st.sel.delete(cb.dataset.id); pintarCandidatos(); } });
    cablearTabla();
    $('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(); });
    $('q').addEventListener('input', () => { if (st.tema && ($('q').value || '').trim() !== st.tema) { guardarTema(''); st.tema = ''; } });
    $('frame').addEventListener('load', alCargarVisor);
    win.addEventListener('message', onMensaje);
    nota('info', 'AdmiraStudio Importer listo. Elige un consejero y pulsa Buscar.');
    pintarFicha(); pintarCandidatos();
  }

  function setConsejero(c) {
    if (!c || !c.hashtag) return;
    const cambia = !st.consejero || st.consejero.hashtag !== c.hashtag;
    if (cambia && st.tanda) { if (root) nota('aviso', 'Hay una importación en curso para #' + st.consejero.hashtag + '; el panel sigue con ella.'); return; }
    if (cambia) {
      st.consejero = { persona: c.persona, hashtag: c.hashtag }; st.datos = null; st.candidatos = []; st.sel = new Set();
      if (root) { const q = $('q'); if (q) q.value = ''; nota('info', 'Consejero: ' + c.persona + ' · #' + c.hashtag); }
    }
    if (root) {
      if (!cuaderno) cuaderno = (env.crearCuaderno || crearCuadernoCapsulas)($('cuaderno'), c, { fetch: f });
      else cuaderno.setConsejero(c);
      pintarFicha(); pintarCandidatos();
    }
  }
  /** La expertise se ha editado en la tabla: la consulta se rehace con ella. */
  function refrescar() { if (!root || !st.consejero) return; pintarFicha(); nota('info', 'Expertise de ' + st.consejero.persona + ': «' + expertiseActual() + '» → consulta «' + consultaPrevia() + '»'); }

  /** Búsqueda escrita en la columna Contenido del consejero (guardada por hashtag en localStorage) o ''. */
  function temaGuardado() {
    const c = st.consejero; if (!c) return '';
    try { const s = storage(); return s ? busquedaContenidoDe(JSON.parse(s.getItem(CLAVE_BUSQUEDA_CONTENIDO) || 'null'), c.hashtag) : ''; } catch (_) { return ''; }
  }
  function guardarTema(tema) {
    const c = st.consejero; if (!c) return;
    try { const s = storage(); if (s) s.setItem(CLAVE_BUSQUEDA_CONTENIDO, JSON.stringify(guardarBusquedaContenido(JSON.parse(s.getItem(CLAVE_BUSQUEDA_CONTENIDO) || 'null'), c.hashtag, tema))); } catch (_) {}
  }
  /**
   * Busca en YouTube. Sin opciones: si la columna Contenido del consejero tiene una búsqueda escrita, busca ese tema (6 vídeos);
   * si no, la expertise + especialidad de siempre. opciones.tema fuerza un tema ('' vuelve a la expertise).
   */
  function buscar(opciones) {
    const c = st.consejero; if (!c || st.buscando || st.tanda) return Promise.resolve();
    let tema;
    if (opciones && typeof opciones === 'object' && 'tema' in opciones) { tema = limpiarBusquedaContenido(opciones.tema); guardarTema(tema); }
    else tema = temaGuardado();
    st.tema = tema;
    st.buscando = true; st.resultados = null; pill('buscando…', 'vivo'); pintarCandidatos();
    if (tema) { const qi = $('q'); if (qi) qi.value = tema; }
    const q = ($('q').value || '').trim(), periodo = $('periodo').value, ex = expertiseActual();
    const e = EM.especialidadDeTag ? EM.especialidadDeTag(c.hashtag) : null;
    nota('busca', c.persona + ' · #' + c.hashtag + ' · expertise «' + ex + '»' + (e ? ' · especialidad ' + e.especialidad : ''));
    if (tema) nota('busca', 'Contenido escrito para ' + c.persona + ': «' + tema + '» → búsqueda en internet de ' + N_CONTENIDO + ' Shorts (uno por cada uno de los otros 6 ventiladores).');
    nota('busca', 'Consulta en YouTube Shorts: «' + (tema || q || consultaPrevia()) + '» · ' + (PERIODOS[periodo] || PERIODOS[PERIODO_DEFECTO]).txt);
    const u = URL_ENTRENAR + '?tag=' + encodeURIComponent(c.hashtag) + '&periodo=' + encodeURIComponent(periodo) + '&expertise=' + encodeURIComponent(ex) +
      (tema ? '&tema=' + encodeURIComponent(tema) + '&n=' + N_CONTENIDO : '&n=' + N_CONTENIDO + (q && q !== st.prevQ ? '&q=' + encodeURIComponent(q) : ''));
    return getJson(u).then((d) => {
      st.buscando = false;
      if (c !== st.consejero) return;
      if (!d || d.ok === false) { nota('error', 'No se pudo buscar: ' + ((d && d.error) || 'error')); pill('error', ''); pintarCandidatos(); return; }
      st.datos = d; st.candidatos = d.candidatos || [];
      st.sel = new Set(st.candidatos.filter((v) => v.recomendado).map((v) => v.id));
      nota('ok', st.candidatos.length + ' Shorts' + ' encontrados (' + (d.buscador || 'YouTube') + '); ' + d.yaEnStock + ' ya estaban en el Stock y se omiten. Marcados los ' + st.sel.size + ' mejores.' + (d.aviso ? ' ' + d.aviso : ''));
      pill(st.candidatos.length ? 'candidatos listos' : 'sin novedades', st.candidatos.length ? 'ok' : '');
      pintarCandidatos();
    });
  }

  /** El comando /entrenar (Win95 → Ejecutar) ya buscó en YouTube con su propia ventana: aquí se cargan esos mismos candidatos
   *  (sin repetir la búsqueda) con los ids elegidos marcados. Misma lógica que el final de buscar(). */
  function usarBusqueda(d, ids) {
    st.buscando = false; st.resultados = null;
    st.datos = d; st.candidatos = (d && d.candidatos) || [];
    const validos = new Set(st.candidatos.map((v) => v.id));
    st.sel = new Set((Array.isArray(ids) ? ids : st.candidatos.filter((v) => v.recomendado).map((v) => v.id)).filter((id) => validos.has(id)));
    const q = $('q'); if (q && d && d.consulta) { q.value = d.consulta; st.prevQ = d.consulta; }
    nota('ok', st.candidatos.length + ' Shorts encontrados (' + ((d && d.buscador) || 'YouTube') + '); ' + ((d && d.yaEnStock) || 0) + ' ya estaban en el Stock y se omiten. Elegidos ' + st.sel.size + '.');
    pill(st.sel.size ? 'candidatos listos' : 'sin novedades', st.sel.size ? 'ok' : '');
    pintarCandidatos();
  }

  /* ── Importación: uno a uno, en el visor ── */
  function urlActual() {
    const t = st.tanda, c = st.consejero; if (!t || !t.actual) return '';
    const v = st.candidatos.find((x) => x.id === t.actual); return v ? urlImportador(v, c.hashtag, c.persona) : '';
  }
  /** Texto del visor: por defecto avisa de que la sesión no entra en el iframe y se importa en ventana. */
  function pintarVisor(estado) {
    const v = $('vacio'); if (!v) return;
    const fr = $('frame');
    if (st.via === 'servidor') {
      if (fr) fr.style.visibility = 'hidden';
      v.style.display = 'flex';
      const t = st.tanda, id = t && (t.actual || (st.job && st.job.id)), it = id && t.items[id], cand = id && st.candidatos.find((x) => x.id === id);
      const pie = '<button class="btn" type="button" data-im="abrir-ventana" title="Alternativa: importar en una ventana de admira.studio con tu sesión">Usar ventana de admira.studio</button>';
      if (!it) { v.innerHTML = '<span><b>AdmiraStudio Importer en admira.live</b></span><span>Al importar, admira.live pide al nodo admira-tube de la flota (Mac Studio) que descargue cada Short, de uno en uno, y lo publique en el Stock. Sin ventanas emergentes ni sesión de admira.studio.</span>' + pie; return; }
      const vista = IL.vistaEstado(it);
      v.innerHTML = '<div class="im-srv">' + (cand && cand.miniatura ? '<img src="' + esc(cand.miniatura) + '" alt="">' : '') + '<span><b>' + esc(cand ? cand.titulo : id) + '</b><br><span class="im-fase">' + esc(vista.txt) + '</span><br><small>nodo admira-tube · Mac Studio · cola de una descarga</small></span></div>' + pie;
      return;
    }
    if (st.via === 'visor') { v.style.display = st.visorVisto ? 'none' : 'flex'; if (!st.visorVisto) v.innerHTML = '<span>Visor de admira.studio/stock.html<br>Aquí se ve el Importer cuando envías un Short al Stock.</span>'; if (fr) fr.style.visibility = ''; return; }
    if (fr) fr.style.visibility = 'hidden';
    v.style.display = 'flex';
    const pie = '<button class="btn" type="button" data-im="usar-servidor" title="Importar desde admira.live con el nodo admira-tube (sin ventana)">Importar aquí (servidor)</button><button class="btn" type="button" data-im="abrir-ventana">Abrir Stock en ventana</button><button class="btn" type="button" data-im="probar-visor" title="Intenta importar dentro de este visor (solo funciona si el navegador deja pasar la cookie de admira.studio)">Probar en el visor</button>';
    if (estado === 'conectada') v.innerHTML = '<span class="ok">✓ Ventana de Stock conectada con tu sesión (lo confirma admira.studio)</span><span>La importación sigue allí; aquí se anota cada paso y el id de Stock.</span>' + pie;
    else if (estado === 'sesion') v.innerHTML = '<span class="aviso">La ventana de Stock pide iniciar sesión con Google.</span><span>Inicia sesión allí: la importación sigue sola al terminar.</span>' + pie;
    else v.innerHTML = '<span><b>Abre Stock en ventana.</b> El navegador bloquea la sesión de admira.studio dentro de admira.live, así que el visor no puede importar.</span><span>La importación se hace en esa ventana (con tu sesión) y aquí se confirma cada Short, con su id de Stock.</span>' + pie;
  }
  function enviarSiguiente() {
    const { tanda, id } = IL.enviar(st.tanda, ahora()); st.tanda = tanda;
    if (!id) { pintarCandidatos(); return; }
    const v = st.candidatos.find((x) => x.id === id), url = urlActual();
    clearTimeout(st.sesionTimer);
    $('ventana').style.display = '';
    nota('busca', 'Enviado a AdmiraStudioImporter (' + (((r0) => r0.enStock + r0.errores + r0.sinConfirmar + 1)(IL.resumen(st.tanda))) + ' de ' + st.tanda.ids.length + '): «' + (v ? v.titulo : id) + '» → ' + (st.via === 'servidor' ? 'nodo admira-tube (desde admira.live)' : 'stock.html (' + (st.via === 'visor' ? 'visor' : 'ventana de admira.studio') + ')') + ' · etiqueta #' + st.consejero.hashtag);
    if (st.via === 'servidor') { $('ventana').style.display = ''; enviarServidor(id, 0); return; }
    if (st.via === 'visor') { st.visorVisto = true; pintarVisor(); $('frame').src = url; }
    else if (!abrirVentana(url)) { st.tanda = IL.alPedirSesion(st.tanda, 'cerrada'); pintarVisor(); nota('aviso', 'No se pudo abrir la ventana de admira.studio (¿bloqueada?). Pulsa «Abrir en ventana» o permite ventanas emergentes para admira.live.'); }
    pill(st.tanda.items[id].estado === 'sesion' ? 'abre la ventana' : 'importando', 'vivo'); pintarCandidatos();
  }
  function alCargarVisor() {
    const t = st.tanda; if (st.via !== 'visor' || !t || !t.actual || t.items[t.actual].estado !== 'enviado') return;
    clearTimeout(st.sesionTimer);
    st.sesionTimer = setTimeout(() => {
      if (!st.tanda || st.tanda.actual !== t.actual || st.tanda.items[t.actual].estado !== 'enviado') return;
      st.tanda = IL.alCargar(st.tanda);
      nota('info', 'El visor terminó de cargar y no llegó ningún aviso de sesión: se da por «importando» (inferido; solo se confirma cuando Stock lo avisa o el vídeo aparece).');
      pintarCandidatos();
    }, IL.ESPERA_SESION_MS);
  }
  /* ── Importación en el servidor (admira.live → nodo admira-tube) ── */
  const postJson = (url, body) => f(url, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status })).then((j) => (r.status === 401 ? { ok: false, error: 'sesion' } : j)), () => ({ ok: false, error: 'sin red' }));
  function enviarServidor(id, intento) {
    const c = st.consejero, t0 = st.tanda; if (!c || !t0 || !t0.items[id]) return;
    st.tanda = IL.marcarNodo(st.tanda, id, { fase: 'cola', intento });
    pill('importando', 'vivo'); pintarVisor(); pintarCandidatos();
    return postJson(URL_IMPORTAR, { tag: c.hashtag, id, titulo: tituloDe(id) }).then((d) => {
      if (!st.tanda || !st.tanda.items[id]) return;
      if (!d || d.ok === false) return falloNodo(id, (d && d.error) || 'error', d && d.detail, intento);
      if (d.yaEnStock) { onAviso({ source: 'servidor', type: 'result', videoId: id, ok: true, id: d.stockId || '' }); nota('info', 'Ya estaba en el Stock: no se descarga de nuevo.'); return; }
      st.job = { id, job: d.job, nodo: d.nodo || 0, intento, desde: ahora() };
      nota('busca', 'El nodo admira-tube aceptó «' + tituloDe(id) + '» (trabajo ' + d.job + ')' + (intento ? ' · reintento ' + intento : '') + '.');
      sondearNodo();
    });
  }
  function sondearNodo() {
    clearTimeout(st.nodoTimer);
    st.nodoTimer = setTimeout(() => {
      const j = st.job; if (!j || !st.tanda || !st.tanda.items[j.id]) return;
      if (['enstock', 'error', 'sinconfirmar'].includes(st.tanda.items[j.id].estado)) { st.job = null; despuesDeUno(); return; }
      getJson(URL_IMPORTAR + '?job=' + encodeURIComponent(j.job) + '&nodo=' + j.nodo + '&tag=' + encodeURIComponent(st.consejero.hashtag) + '&id=' + encodeURIComponent(j.id)).then((d) => {
        if (st.job !== j || !st.tanda) return;
        const e = IL.estadoNodo(d);
        if (!e.final) {
          if (ahora() - j.desde > IL.NODO_ESPERA_MS) { st.job = null; return falloNodo(j.id, 'import-timeout', 'el nodo no terminó en ' + Math.round(IL.NODO_ESPERA_MS / 60000) + ' min', j.intento); }
          st.tanda = IL.marcarNodo(st.tanda, j.id, { fase: e.fase, mb: e.mb, totalMb: e.totalMb, intento: j.intento }); pintarVisor(); pintarCandidatos(); sondearNodo(); return;
        }
        st.job = null;
        if (e.fase === 'enstock') {
          onAviso({ source: 'servidor', type: 'result', videoId: j.id, ok: true, id: e.stockId });
          if (!e.stockId) nota('info', 'El nodo publicó el vídeo; el id de Stock llegará con el índice.');
          return;
        }
        falloNodo(j.id, e.error, e.detail, j.intento);
      });
    }, IL.NODO_SONDEO_MS);
  }
  function falloNodo(id, error, detail, intento) {
    const motivo = IL.motivoNodo(error, detail);
    if (IL.reintentable(error, detail) && intento < IL.NODO_REINTENTOS.length) {
      const espera = IL.NODO_REINTENTOS[intento];
      nota('aviso', 'Falló «' + tituloDe(id) + '»: ' + motivo + '. Reintento ' + (intento + 1) + ' de ' + IL.NODO_REINTENTOS.length + ' en ' + Math.round(espera / 1000) + ' s.');
      st.tanda = IL.marcarNodo(st.tanda, id, { fase: 'cola', intento: intento + 1 });
      if (st.tanda.items[id]) st.tanda.items[id].desde = ahora();
      pintarVisor(); pintarCandidatos();
      setTimeout(() => { if (st.tanda && st.tanda.items[id] && st.tanda.items[id].estado === 'importando') enviarServidor(id, intento + 1); }, espera);
      return;
    }
    onAviso({ source: 'servidor', type: 'result', videoId: id, ok: false, reason: 'importacion', error: motivo });
  }
  function tituloDe(id) { const v = st.candidatos.find((x) => x.id === id); return v ? v.titulo : id; }
  /** Aviso de la ventana/visor de admira.studio (origen y forma verificados en IL.esAvisoImporter). */
  function onAviso(d) {
    if (!st.tanda) return;
    const r = IL.alAvisoImporter(st.tanda, d); st.tanda = r.tanda;
    const nom = '«' + tituloDe(d.videoId) + '»';
    if (r.evento === 'sesion-ok') { nota('ok', 'admira.studio confirma que tu sesión está activa en la ventana del Importer. Importando ' + nom + '.'); pintarVisor('conectada'); pill('importando', 'vivo'); }
    else if (r.evento === 'importando') { nota('info', 'El Importer empezó la descarga de ' + nom + ' (confirmado por admira.studio).'); pill('importando', 'vivo'); }
    else if (r.evento === 'en-stock') { nota('ok', '✓ El Importer confirma que ' + nom + ' está en el Stock · id ' + (st.tanda.items[d.videoId].stockId || '—')); pill('importando', 'vivo'); }
    else if (r.evento === 'sesion') { nota('aviso', 'La ventana de admira.studio no tiene sesión: inicia sesión allí y se reanuda. ' + nom + ' queda pendiente de confirmar en Stock.'); pintarVisor('sesion'); pill('inicia sesión en la ventana', 'vivo'); }
    else if (r.evento === 'error') { nota('error', 'El Importer no pudo importar ' + nom + ': ' + (st.tanda.items[d.videoId].error || 'error')); }
    else return;
    pintarCandidatos();
    if (r.evento === 'en-stock' || r.evento === 'error') despuesDeUno();
  }
  function despuesDeUno() {
    if (!st.tanda) return;
    if (IL.resumen(st.tanda).terminada) { terminar(); return; }
    // Un único temporizador: la pausa cuenta desde el último resultado, aunque lo pidan a la vez el nodo y el índice.
    if (!IL.enCurso(st.tanda)) { clearTimeout(st.sigTimer); st.sigTimer = setTimeout(() => { if (st.tanda && !IL.enCurso(st.tanda) && !st.job) enviarSiguiente(); }, st.via === 'servidor' ? IL.NODO_PAUSA_MS : 1500); }
    pintarVisor();
  }
  function onMensaje(e) {
    if (IL.esAvisoImporter(e.origin, e.data)) { onAviso(e.data); return; }
    if (!IL.esMensajeSesion(e.origin, e.data)) return;
    const fr = $('frame'); if (!fr || e.source !== fr.contentWindow) return;
    if (!st.tanda || !st.tanda.actual) return;
    clearTimeout(st.sesionTimer);
    st.tanda = IL.alPedirSesion(st.tanda, 'visor'); st.via = 'ventana';
    $('ventana').style.display = ''; pintarVisor();
    nota('aviso', 'El navegador no deja pasar tu sesión de admira.studio al visor (cookie SameSite): la importación sigue en una ventana de admira.studio. Pulsa «Abrir en ventana».');
    pill('abre la ventana', 'vivo'); pintarCandidatos();
  }
  /** Abre (o reutiliza) la ventana de admira.studio con la URL dada; true si hay ventana. Con gesto del usuario no la bloquea el navegador. */
  function abrirVentana(url) {
    url = url || urlActual() || STUDIO_STOCK;
    try { if (st.pop && !st.pop.closed) { st.pop.location.href = url; return true; } } catch (_) {}
    st.pop = win.open(url, VENTANA_IMPORTADOR);
    if (!st.pop) return false;
    nota('info', 'Importación abierta en una ventana de admira.studio.');
    return true;
  }
  function clicVentana() {
    const nodoOcupado = st.via === 'servidor' && !!st.job;
    if (nodoOcupado) nota('aviso', 'El nodo sigue con «' + tituloDe(st.job.id) + '»; la ventana de admira.studio se usará para los siguientes.');
    st.via = 'ventana';
    if (st.tanda && st.tanda.actual && st.tanda.items[st.tanda.actual].estado === 'sesion') st.tanda = IL.reenviar(st.tanda, ahora());
    if (!abrirVentana(nodoOcupado ? STUDIO_STOCK : '')) nota('error', 'El navegador bloqueó la ventana: permite ventanas emergentes para admira.live.');
    else if (st.tanda) pill('importando', 'vivo');
    pintarVisor(); pintarCandidatos();
  }
  function probarVisor() {
    st.via = 'visor'; st.visorVisto = false; pintarVisor();
    nota('info', 'Visor activado: el siguiente envío se intenta dentro del panel. Si admira.studio pide sesión, vuelve a la ventana.');
    if (st.tanda && st.tanda.actual) { st.tanda = IL.reenviar(st.tanda, ahora()); st.visorVisto = true; pintarVisor(); $('frame').src = urlActual(); pintarCandidatos(); }
  }
  function importar() {
    const c = st.consejero; if (!c || st.tanda) return;
    const ids = st.candidatos.filter((v) => st.sel.has(v.id)).map((v) => v.id).slice(0, MAX_IMPORTAR);
    if (!ids.length) return;
    st.tanda = IL.crearTanda(ids, ahora());
    nota('busca', 'Importando ' + ids.length + ' Short(s) de #' + c.hashtag + ' con AdmiraStudioImporter, uno a uno.');
    enviarSiguiente();
    clearInterval(st.poll); st.poll = setInterval(sondear, SONDEO_MS);
  }
  function sondear() {
    const t = st.tanda, c = st.consejero; if (!t || !c) { clearInterval(st.poll); return Promise.resolve(); }
    return getJson(URL_ENTRENAR + '?tag=' + encodeURIComponent(c.hashtag) + '&entreno=1&estado=' + t.ids.join(',')).then((d) => {
      if (t !== st.tanda && !st.tanda) return;
      if (d && d.ok) {
        const r = IL.conStock(st.tanda, d.enStock || []); st.tanda = r.tanda;
        r.nuevos.forEach((id) => { const v = st.candidatos.find((x) => x.id === id); nota('ok', '✓ En el Stock: «' + (v ? v.titulo : id) + '» · id ' + (st.tanda.items[id].stockId || '—')); });
      } else nota('aviso', 'No se pudo leer el Stock ahora: ' + ((d && d.error) || 'error'));
      const cad = IL.caducar(st.tanda, ahora(), ESPERA_IMPORT_MS); st.tanda = cad.tanda;
      if (cad.vencido) nota('aviso', 'Sin confirmar tras ' + Math.round(ESPERA_IMPORT_MS / 60000) + ' min: pendiente de confirmar en Stock (mira la ventana de admira.studio).');
      const r = IL.resumen(st.tanda);
      if (r.terminada) { terminar(); return; }
      if (st.via === 'servidor') { if (!IL.enCurso(st.tanda) && !st.job) despuesDeUno(); pintarCandidatos(); }
      else if (!IL.enCurso(st.tanda)) enviarSiguiente(); else pintarCandidatos();
    });
  }
  function terminar() {
    const c = st.consejero, t = st.tanda; clearInterval(st.poll); clearTimeout(st.sesionTimer); clearTimeout(st.nodoTimer); clearTimeout(st.sigTimer); st.job = null;
    const r = IL.resumen(t);
    const hechos = t.ids.filter((id) => t.items[id] && t.items[id].estado === 'enstock').map((id) => ({ id, titulo: tituloDe(id), stockId: t.items[id].stockId || '' }));
    st.candidatos = st.candidatos.filter((v) => !(t.items[v.id] && t.items[v.id].estado === 'enstock'));
    st.resultados = Object.fromEntries(Object.entries(t.items).filter(([, x]) => x.estado !== 'enstock'));
    st.tanda = null; st.sel.clear(); pintarCandidatos();
    $('ventana').style.display = 'none';
    nota('ok', '✓ ' + r.enStock + ' Short(s) en el Stock con #' + c.hashtag + (r.sinConfirmar ? ' · ' + r.sinConfirmar + ' pendiente(s) de confirmar en Stock' : '') + (r.errores ? ' · ' + r.errores + ' fallaron en el Importer' : '') + (env.sinPlaylist ? '. Abriendo el Stock…' : '. Releyendo la playlist…'));
    pill(r.sinConfirmar || r.errores ? 'terminado con pendientes' : 'terminado', 'ok');
    const i = root.querySelector('.im-prog i'); if (i) i.style.width = '100%';
    if (env.sinPlaylist) { if (env.alTerminar) env.alTerminar({ consejero: c, hechos, resumen: r }); return; }
    Promise.resolve(env.releer && env.releer()).then(() => { nota('ok', 'Playlist #' + c.hashtag + ' releída. Pulsa Activar para mandarla a los ventiladores.'); if (env.alTerminar) env.alTerminar({ consejero: c, hechos, resumen: r }); });
  }
  function onClick(e) {
    const b = e.target.closest && e.target.closest('[data-im]'); if (!b) return;
    const a = b.getAttribute('data-im');
    if (a === 'buscar') buscar();
    else if (a === 'importar') importar();
    else if (a === 'ventana' || a === 'abrir-ventana') clicVentana();
    else if (a === 'probar-visor') probarVisor();
    else if (a === 'usar-servidor') { st.via = 'servidor'; nota('info', 'Importación en el servidor de admira.live (nodo admira-tube).'); pintarVisor(); }
    else if (a === 'abrir') { e.preventDefault(); if (!abrirVentana(STUDIO_STOCK)) nota('error', 'El navegador bloqueó la ventana: permite ventanas emergentes para admira.live.'); }
    else if (a === 'releer') { nota('info', 'Releyendo #' + (st.consejero && st.consejero.hashtag) + '…'); Promise.resolve(env.releer && env.releer()).then(() => nota('ok', 'Playlist releída.')); }
    else if (a === 'cerrar') { cerrar(); if (env.alCerrar) env.alCerrar(); }
  }

  function abrir(c, opciones) {
    montar(); st.abierta = true;
    if (c) setConsejero(c);
    root.style.display = 'flex';
    if (opciones && opciones.buscar && !st.tanda && st.consejero) return buscar();
    return Promise.resolve();
  }
  function cerrar() { st.abierta = false; if (root) root.style.display = 'none'; }
  return { abrir, cerrar, setConsejero, refrescar, buscar, buscarTema: (tema) => buscar({ tema }), usarBusqueda, importar, sondear, estado: st, enviarSiguiente };
}
