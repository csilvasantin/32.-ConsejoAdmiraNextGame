// ICQGram · grupo Legacy (Carlos, 29-12-2026): Telegram personal opcional dentro de Win95.
// Grupo y ventana propios: nada de esto pasa por el historial, la presencia ni las API de consejeros.
import * as L from '/win95-icqgram-legacy-lib.mjs?v=20261229-1';

const CSS = `
#icqLegacy[hidden],#icqLegacy [hidden],#icqLegacyW [hidden]{display:none!important}
#icqLegacyTog{display:block;width:100%;border:0;background:#fff;text-align:left;font-family:inherit;font-size:inherit}
#icqLegacyTog:focus-visible,#icqLegacy .crow:focus-visible{outline:1px dotted #000;outline-offset:-2px}
#icqLegacy .lg-cuerpo{border-bottom:1px solid #aaa;padding-bottom:4px}
#icqLegacy .lg-pad{padding:3px 8px 4px 14px;line-height:14px}
#icqLegacy .lg-pad p,#icqLegacyW p{margin:0 0 6px}
#icqLegacy .lg-cuenta{display:flex;gap:4px;align-items:center;padding:2px 4px 3px 14px;color:#606060}
#icqLegacy .lg-cuenta span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#icqLegacy .btn.lg-mini,#icqLegacyW .btn.lg-mini{min-width:0;height:19px;padding:0 6px}
#icqLegacy .lg-busca{display:block;width:calc(100% - 20px);margin:0 4px 3px 14px;box-sizing:border-box}
#icqLegacy .lg-lista{max-height:216px;overflow-y:auto}
#icqLegacy .crow{cursor:pointer}
#icqLegacy .lg-n{flex:none;margin-left:auto;padding:0 4px;font-style:normal;font-weight:bold;font-size:10px;line-height:13px;background:#2a8fd0;color:#fff}
#icqLegacy .lg-n.mudo{background:#909090}
#icqLegacy .lg-pie{display:flex;flex-wrap:wrap;gap:4px;padding:4px 4px 0 14px}
.lg-in{height:22px;border:0;border-radius:0;outline:none;padding:3px 5px;font:11px "MS Sans Serif",Tahoma,sans-serif;color:#000;background:#fff;-webkit-user-select:text;user-select:text;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff,inset 2px 2px #000,inset -2px -2px #dfdfdf}
#icqLegacyW .lg-marco{position:absolute;left:3px;right:3px;top:23px;bottom:3px;display:flex;flex-direction:column;gap:4px}
#icqLegacyW .lg-cab{flex:none;display:flex;align-items:center;gap:6px;height:22px;padding:0 4px;white-space:nowrap;overflow:hidden}
#icqLegacyW .lg-cab svg{flex:none;width:14px;height:14px}
#icqLegacyW .lg-cab b{overflow:hidden;text-overflow:ellipsis}
#icqLegacyW .lg-cab span{flex:1;min-width:0;color:#606060;overflow:hidden;text-overflow:ellipsis}
#icqLegacyW .lg-panel{flex:1;min-height:0;overflow-y:auto;padding:6px 8px;background:#fff;line-height:14px;-webkit-user-select:text;user-select:text;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff,inset 2px 2px #000,inset -2px -2px #dfdfdf}
#icqLegacyW .lg-form{padding:10px 12px}
#icqLegacyW .lg-form label{display:block;margin:8px 0 3px;font-weight:bold}
#icqLegacyW .lg-form .lg-in{width:100%;box-sizing:border-box}
#icqLegacyW .lg-acc{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#icqLegacyW .lg-tabs{display:flex;gap:4px;margin-bottom:10px}
#icqLegacyW canvas{display:block;margin:8px auto;image-rendering:pixelated}
#icqLegacyW .im .tx{white-space:pre-wrap;overflow-wrap:anywhere}
#icqLegacyW .im.srv .tx{color:#808080;font-style:italic}
#icqLegacyW .lg-mas{display:block;margin:0 auto 6px}
#icqLegacyW .lg-env{flex:none;display:flex;gap:4px;align-items:flex-end}
#icqLegacyW textarea.lg-in{flex:1;min-width:0;height:36px;resize:none}
#icqLegacyW .lg-est{flex:none;height:20px;padding:3px 6px 0;box-sizing:border-box;color:#404040;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff}
#icqLegacyW .lg-est.mal,.lg-mal{color:#c00000!important}
#icqLegacy code,#icqLegacyW code{font:11px "Courier New",monospace;background:#eee;padding:0 2px}
`;
const COLOR = { persona: '#2aabee', grupo: '#3cc83c', canal: '#e8a020', bot: '#8a5cc8', guardados: '#3c6cc8' };

function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...hijos.filter((h) => h != null));
  return n;
}
const btn = (text, onclick, extra = {}) => el('button', { type: 'button', class: 'btn', text, onclick, ...extra });
function burbuja(color) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 14 14'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M1.5 2.5h11v7h-6l-3 3v-3h-2z'); p.setAttribute('fill', color); p.setAttribute('stroke', '#000'); p.setAttribute('shape-rendering', 'crispEdges');
  s.append(p); return s;
}
const g = (nombre, ...a) => { const wm = window.__win95WM; try { if (wm && typeof wm[nombre] === 'function') return wm[nombre](...a); } catch (_) {} };
const conLimite = (p, ms = 30000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no({ codigo: 'RED' }), ms); })]).finally(() => clearTimeout(t)); };
const errLogin = (e) => (e && e.codigo === 'OCUPADO' ? 'Legacy ya está abierto en otra pestaña.' : L.textoError(e));

function iniciar() {
  const icq = document.getElementById('icq'), ancla = document.getElementById('icqLive');
  if (!icq || !ancla || document.getElementById('icqLegacy')) return;
  document.head.append(el('style', { text: CSS }));

  const S = { fase: 'inicial', cfg: null, boveda: null, cli: null, yo: null, chats: [], limite: 100, archivados: false, busca: '', aviso: '', gen: 0, abierto: false, persona: false, soltar: null, reloj: null, vigia: null, conv: null, login: null, confirmar: false };
  const flecha = el('span', { class: 'chv', 'aria-hidden': 'true', text: '▸' }), rotulo = el('span', { text: 'Legacy' });
  const tog = el('button', { type: 'button', class: 'cgrp', id: 'icqLegacyTog', 'aria-expanded': 'false', 'aria-controls': 'icqLegacyCuerpo', title: 'Tus chats personales de Telegram (opcional)' }, flecha, ' ', rotulo);
  const caja = el('div', { class: 'lg-cuerpo', id: 'icqLegacyCuerpo', hidden: true });
  const grupo = el('section', { id: 'icqLegacy', hidden: true, translate: 'no' }, tog, caja);
  ancla.before(grupo);

  // Las teclas escritas aquí no deben activar atajos del escritorio.
  const aislar = (n) => { for (const t of ['keydown', 'keyup', 'keypress', 'paste', 'copy', 'cut']) n.addEventListener(t, (e) => { if (e.target.closest && e.target.closest('input,textarea')) e.stopPropagation(); }); };
  aislar(grupo);

  /* ---------- ventana ---------- */
  let W = null;
  function ventana() {
    if (W) return W;
    const ico = el('span', { 'data-ico': 'chat' }); const orig = icq.querySelector('.tb [data-ico] svg'); if (orig) ico.append(orig.cloneNode(true));
    const titulo = el('span', { class: 't' });
    const barra = el('div', { class: 'tb' }, ico, titulo,
      el('span', { class: 'x', title: 'Minimizar', text: '_', onclick: () => g('minimize', 'icqLegacyW') }),
      el('span', { class: 'x', 'data-max': 'icqLegacyW', title: 'Maximizar', text: '□', onclick: (e) => { e.stopPropagation(); g('winToggleMax', w); } }),
      el('span', { class: 'x gap', title: 'Cerrar', text: '×', onclick: cerrarVentana }));
    const cab = el('div', { class: 'lg-cab' }), panel = el('div', { class: 'lg-panel' }), pie = el('div', { class: 'lg-env', hidden: true }), est = el('div', { class: 'lg-est', role: 'status' });
    const w = el('div', { id: 'icqLegacyW', class: 'win', translate: 'no', style: 'left:160px;top:90px;width:400px;height:380px;display:none' }, barra, el('div', { class: 'lg-marco' }, cab, panel, pie, est));
    icq.parentNode.append(w);
    g('makeDraggable', barra, w); g('attachResize', w);
    w.addEventListener('pointerdown', () => g('focusWin', w));
    aislar(w);
    return (W = { w, titulo, cab, panel, pie, est });
  }
  function mostrar(titulo, nombre, sub, color = COLOR.persona, extra) {
    const v = ventana();
    v.titulo.textContent = titulo;
    v.cab.replaceChildren(burbuja(color), el('b', { text: nombre }), el('span', { text: sub }), ...(extra ? [extra] : []));
    v.pie.hidden = true; v.pie.replaceChildren(); v.panel.replaceChildren(); v.panel.className = 'lg-panel';
    estado('');
    if (!v.colocada) {
      // La primera vez se abre al lado de ICQGram, sin taparlo.
      v.colocada = true;
      const ancho = icq.parentNode.clientWidth || innerWidth, alto = icq.parentNode.clientHeight || innerHeight;
      const hueco = Math.max(icq.offsetLeft, ancho - icq.offsetLeft - icq.offsetWidth) - 12;
      const ww = Math.min(400, hueco >= 280 ? hueco : ancho - 8), wh = Math.min(380, alto - 8);
      const izq = icq.offsetLeft - ww - 8, der = icq.offsetLeft + icq.offsetWidth + 8;
      Object.assign(v.w.style, { width: ww + 'px', height: wh + 'px', left: Math.max(4, izq >= 4 ? izq : Math.min(der, ancho - ww - 4)) + 'px', top: Math.max(4, Math.min(icq.offsetTop, alto - wh - 4)) + 'px' });
    }
    v.w.style.display = 'block';
    // En la barra de tareas va un rótulo genérico: no se expone con quién se habla.
    g('addTask', 'icqLegacyW', 'Legacy - ICQGram', 'chat', [v.w]); g('focusWin', v.w);
    return v;
  }
  function estado(t, mal) { if (!W) return; W.est.textContent = t; W.est.title = t; W.est.classList.toggle('mal', !!mal); }
  function cerrarVentana() {
    cancelarLogin(); S.conv = null;
    if (!W) return;
    W.w.style.display = 'none'; W.titulo.textContent = ''; W.cab.replaceChildren(); W.panel.replaceChildren(); W.pie.replaceChildren(); estado('');
    g('removeTask', 'icqLegacyW');
    if (S.fase === 'conectado') pintar();
  }

  /* ---------- ciclo de vida ---------- */
  function soltarCliente() {
    clearInterval(S.reloj); S.reloj = null;
    const c = S.cli; S.cli = null; S.yo = null; S.chats = []; S.confirmar = false; S.busca = '';
    if (c) c.cerrar();
    liberar();
  }
  function liberar() { if (S.soltar) { S.soltar(); S.soltar = null; } }
  // Una sola pestaña por sesión: Telegram anula las sesiones usadas a la vez desde dos sitios.
  function tomar() {
    if (S.soltar || !navigator.locks) return Promise.resolve(true);
    return new Promise((ok) => {
      navigator.locks.request('icqgram-legacy:' + S.cfg.usuario, { ifAvailable: true }, (l) => {
        if (!l) { ok(false); return; }
        return new Promise((fin) => { S.soltar = fin; ok(true); });
      }).catch(() => ok(true));
    });
  }
  function apagar() {
    S.gen++; cerrarVentana(); soltarCliente();
    clearInterval(S.vigia); S.vigia = null;
    if (S.boveda) S.boveda.olvidar();
    S.boveda = null; S.cfg = null; S.fase = 'inicial'; S.aviso = '';
    plegar(false);
  }
  function plegar(si) {
    S.abierto = si; caja.hidden = !si; tog.setAttribute('aria-expanded', String(si)); flecha.textContent = si ? '▾' : '▸';
    if (!si) caja.replaceChildren();
    cabecera();
  }
  function cabecera() {
    const n = S.fase === 'conectado' ? L.totalNoLeidos(S.chats) : 0;
    rotulo.textContent = 'Legacy' + (n ? ' (' + n + ' sin leer)' : '');
  }
  async function nuevoCliente(sesion) {
    const gen = S.gen, { apiId, apiHash } = S.cfg;
    const mod = await import('/icqgram-legacy/telegram-mtproto.mjs?v=20261229-1');
    return mod.crearCliente({ apiId, apiHash, sesion, alMensaje: (id, m) => { if (gen === S.gen) entrante(id, m); } });
  }
  // Antes de enviar y cada minuto se confirma que sigue siendo la misma persona de Win95.
  async function mismaPersona() {
    if (!S.cfg) return false;
    let c; try { c = await L.pedirConfig(); } catch (_) { return null; }
    if (!S.cfg) return false;
    if (c.denegado || (c.ok && c.usuario !== S.cfg.usuario)) { apagar(); revisarAcceso(); return false; }
    return c.ok ? true : null;
  }
  function vigilar() { if (!S.vigia) S.vigia = setInterval(() => { if (!document.hidden) mismaPersona(); }, 60000); }

  async function arrancar() {
    const gen = ++S.gen; S.fase = 'cargando'; S.aviso = ''; pintar();
    try {
      const c = await L.pedirConfig();
      if (gen !== S.gen) return;
      if (c.denegado) { apagar(); S.persona = false; grupo.hidden = true; return; }
      if (!c.ok) throw 0;
      const boveda = await L.crearBoveda({ usuario: c.usuario, clave: c.clave, almacen: localStorage });
      if (gen !== S.gen) return;
      S.cfg = c; S.boveda = boveda; vigilar();
      if (!c.configurado) { S.fase = 'sinconfig'; pintar(); return; }
      const sesion = await boveda.leer();
      if (gen !== S.gen) return;
      if (!sesion) { boveda.borrar(); S.fase = 'desconectado'; pintar(); return; }
      const libre = await tomar();
      if (gen !== S.gen) { if (libre && !S.login && !S.cli) liberar(); return; }
      if (!libre) { S.fase = 'error'; S.aviso = 'Legacy ya está abierto en otra pestaña.'; pintar(); return; }
      S.fase = 'conectando'; pintar();
      const cli = await nuevoCliente(sesion);
      if (gen !== S.gen) { cli.cerrar(); return; }
      S.cli = cli;
      const yo = await conLimite(cli.yo());
      if (gen !== S.gen) return;
      await conectado(yo);
    } catch (e) {
      if (gen !== S.gen) return;
      soltarCliente();
      if (L.sesionCaducada(e)) { S.boveda.borrar(); S.fase = 'desconectado'; } else S.fase = 'error';
      S.aviso = e && e.codigo ? L.textoError(e) : 'No se pudo cargar Legacy. Inténtalo de nuevo.';
      pintar();
    }
  }
  async function conectado(yo) {
    S.yo = yo; S.fase = 'conectado'; S.aviso = ''; S.limite = 100; S.archivados = false; S.hayMas = false; S.cargandoChats = true; pintar();
    clearInterval(S.reloj);
    S.reloj = setInterval(() => { if (!document.hidden && S.fase === 'conectado') { cargarChats(); refrescarConv(); } }, 45000);
    await cargarChats();
  }

  /* ---------- lista ---------- */
  let pidiendo = 0;
  async function cargarChats() {
    const cli = S.cli, n = ++pidiendo; if (!cli) return;
    try {
      const chats = await conLimite(cli.chats({ limite: S.limite, archivados: S.archivados }), 60000);
      if (cli !== S.cli || n !== pidiendo) return;
      S.chats = chats; S.hayMas = chats.length >= S.limite; S.aviso = '';
    } catch (e) {
      if (cli !== S.cli || n !== pidiendo) return;
      if (L.sesionCaducada(e)) return caducada(e);
      S.aviso = L.textoError(e);
    }
    S.cargandoChats = false; pintar();
  }
  function caducada(e) { cerrarVentana(); soltarCliente(); S.boveda.borrar(); S.fase = 'desconectado'; S.aviso = L.textoError(e); pintar(); }

  function pintar() {
    cabecera();
    if (!S.abierto) return;
    const pad = (...h) => caja.replaceChildren(el('div', { class: 'lg-pad' }, ...h));
    const aviso = S.aviso ? el('p', { class: 'lg-mal', text: S.aviso }) : null;
    if (S.fase === 'cargando' || S.fase === 'inicial') return pad(el('p', { text: 'Comprobando tu sesión…' }));
    if (S.fase === 'conectando') return pad(el('p', { text: 'Conectando con Telegram…' }));
    if (S.fase === 'saliendo') return pad(el('p', { text: 'Cerrando la sesión de Telegram…' }));
    if (S.fase === 'error') return pad(aviso, btn('Reintentar', arrancar));
    if (S.fase === 'sinconfig') return pad(
      el('p', {}, el('b', { text: 'Telegram sin configurar' })),
      el('p', { text: 'Faltan las credenciales de la aplicación de Telegram en admira.live:' }),
      el('p', {}, ...(S.cfg.faltan || []).flatMap((f, i) => [i ? ' y ' : '', el('code', { text: f })])),
      el('p', {}, 'Se obtienen en ', el('a', { href: 'https://my.telegram.org/apps', target: '_blank', rel: 'noopener noreferrer', text: 'my.telegram.org' }), ' (API development tools) y se guardan como secretos del proyecto admira-live en Cloudflare Pages.'),
      btn('Conectar mi Telegram', () => {}, { disabled: true, title: 'Falta configurar Telegram' }), ' ', btn('Comprobar de nuevo', arrancar));
    if (S.fase === 'desconectado') return pad(aviso,
      el('p', {}, el('b', { text: 'Telegram personal · sin conectar' })),
      el('p', { text: 'Opcional. Conecta tu cuenta para leer y responder tus chats desde Win95.' }),
      btn('Conectar mi Telegram', abrirLogin));
    // conectado: se conserva el buscador para no perder el foco al refrescar
    let lista = caja.querySelector('.lg-lista');
    if (!lista) {
      const busca = el('input', { type: 'search', class: 'lg-in lg-busca', placeholder: 'Buscar chat…', 'aria-label': 'Buscar chat', autocomplete: 'off', oninput: (e) => { S.busca = e.target.value; pintar(); } });
      busca.value = S.busca; lista = el('div', { class: 'lg-lista', role: 'list' });
      caja.replaceChildren(el('div', { class: 'lg-cuenta' }), busca, lista, el('div', { class: 'lg-pie' }));
    }
    caja.querySelector('.lg-cuenta').replaceChildren(el('span', { text: (S.archivados ? 'Archivados · ' : '') + S.yo.nombre, title: S.yo.nombre }),
      btn('↻', () => { S.cargandoChats = true; pintar(); cargarChats(); }, { class: 'btn lg-mini', title: 'Actualizar chats', 'aria-label': 'Actualizar chats' }));
    const top = lista.scrollTop, vis = L.filtrar(S.chats, S.busca);
    lista.replaceChildren(...vis.map((c) => {
      const abrir = () => abrirConv(c);
      return el('div', { class: 'crow' + (c.noLeidos ? ' msg' : '') + (S.conv && S.conv.chat.id === c.id ? ' sel' : ''), role: 'listitem', tabindex: '0',
        title: c.nombre + ' · ' + L.TIPOS[c.tipo] + (c.ultimo ? '\n' + L.cuerpo(c.ultimo).slice(0, 120) : ''), onclick: abrir, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); abrir(); } } },
        el('i', { class: 'ctog', style: 'visibility:hidden' }), burbuja(COLOR[c.tipo] || COLOR.persona), el('span', { text: c.nombre }),
        c.noLeidos ? el('i', { class: 'lg-n' + (c.silenciado ? ' mudo' : ''), text: c.noLeidos > 999 ? '999+' : String(c.noLeidos) }) : null);
    }));
    if (!vis.length) lista.append(el('div', { class: 'lg-pad', text: S.cargandoChats ? 'Cargando chats…' : S.busca ? 'Ningún chat coincide.' : 'No hay chats.' }));
    lista.scrollTop = top;
    const mini = (t, f) => btn(t, f, { class: 'btn lg-mini' });
    const pie = caja.querySelector('.lg-pie');
    if (S.confirmar) pie.replaceChildren(el('span', { text: '¿Cerrar sesión en Telegram y borrarla de este navegador?' }), mini('Sí, desconectar', desconectar), mini('Cancelar', () => { S.confirmar = false; pintar(); }));
    else pie.replaceChildren(...[
      aviso && el('div', { class: 'lg-mal', style: 'width:100%', text: S.aviso }),
      S.hayMas && mini('Cargar más', () => { S.limite += 100; S.cargandoChats = true; cargarChats(); }),
      mini(S.archivados ? 'Ver chats' : 'Archivados', () => { S.archivados = !S.archivados; S.chats = []; S.hayMas = false; S.limite = 100; S.cargandoChats = true; pintar(); cargarChats(); }),
      mini('Desconectar', () => { S.confirmar = true; pintar(); }),
    ].filter(Boolean));
  }

  async function desconectar() {
    const cli = S.cli, gen = S.gen, boveda = S.boveda; cerrarVentana(); clearInterval(S.reloj);
    S.fase = 'saliendo'; pintar();
    boveda.borrar();
    let ok = true;
    try { await conLimite(cli.salir(), 10000); } catch (e) { ok = L.sesionCaducada(e); }
    if (gen !== S.gen) return;
    soltarCliente(); S.fase = 'desconectado';
    S.aviso = ok ? '' : 'Sesión borrada aquí, pero Telegram no confirmó el cierre. Ciérrala en Telegram › Ajustes › Dispositivos.';
    pintar();
  }

  /* ---------- conexión ---------- */
  function cancelarLogin() {
    const l = S.login; if (!l) return; S.login = null;
    l.ctl.abort(); if (l.cli) l.cli.cerrar(); liberar();
  }
  function abrirLogin() {
    cancelarLogin();
    const l = (S.login = { ctl: new AbortController(), cli: null, ocupado: false });
    const v = mostrar('Conectar Telegram - Legacy de ICQGram', 'Conectar mi Telegram', 'Legacy · Telegram personal');
    v.panel.classList.add('lg-form');
    pasoTelefono(l);
  }
  const vivo = (l) => S.login === l;
  async function clienteLogin(l) {
    if (l.cli) return l.cli;
    if (!(await tomar())) throw { codigo: 'OCUPADO' };
    if (!vivo(l)) { if (!S.login && !S.cli) liberar(); throw { codigo: 'CANCELADO' }; }
    const cli = await nuevoCliente(null);
    if (!vivo(l)) { cli.cerrar(); throw { codigo: 'CANCELADO' }; }
    return (l.cli = cli);
  }
  async function paso(l, espera, fn) {
    if (l.ocupado || !vivo(l)) return;
    l.ocupado = true; estado(espera);
    const bs = [...W.panel.querySelectorAll('button')]; bs.forEach((b) => (b.disabled = true));
    try { await fn(); } catch (e) { if (vivo(l)) estado(errLogin(e), true); }
    finally { l.ocupado = false; bs.forEach((b) => (b.disabled = false)); }
  }
  function formulario(texto, etiqueta, attrs, accion, alEnviar, otros = []) {
    const inp = el('input', { class: 'lg-in', id: 'icqLegacyCampo', autocomplete: 'off', spellcheck: 'false', ...attrs });
    const f = el('form', { onsubmit: (e) => { e.preventDefault(); alEnviar(inp.value, inp); } },
      el('p', { text: texto }), el('label', { for: 'icqLegacyCampo', text: etiqueta }), inp,
      el('div', { class: 'lg-acc' }, el('button', { type: 'submit', class: 'btn', text: accion }), ...otros));
    setTimeout(() => inp.focus(), 0);
    return f;
  }
  const pestanas = (l, qr) => el('div', { class: 'lg-tabs' },
    btn('Teléfono', () => { if (qr) abrirLogin(); }, { class: 'btn' + (qr ? '' : ' pressed') }),
    btn('Código QR', () => { if (!qr) pasoQr(l); }, { class: 'btn' + (qr ? ' pressed' : '') }));
  function pasoTelefono(l) {
    W.panel.replaceChildren(pestanas(l, false),
      formulario('Tu teléfono, el código y la contraseña van directos de este navegador a Telegram. La sesión se guarda cifrada solo en este navegador y solo para tu usuario.', 'Teléfono con prefijo', { type: 'tel', placeholder: '+34 600 000 000' }, 'Enviar código', (val) => {
        const tel = L.normalizarTelefono(val);
        if (!tel) return estado('Escribe el número con prefijo internacional, p. ej. +34…', true);
        paso(l, 'Pidiendo el código a Telegram…', async () => {
          const cli = await clienteLogin(l), r = await conLimite(cli.pedirCodigo(tel));
          if (!vivo(l)) return;
          if (r.usuario) return terminar(l, r.usuario);
          pasoCodigo(l, r.via);
        });
      }, [btn('Cancelar', cerrarVentana)]));
  }
  function pasoCodigo(l, via) {
    estado('Código enviado');
    W.panel.replaceChildren(formulario(L.viaCodigo(via) + ' No lo compartas con nadie.', 'Código de Telegram', { type: 'text', maxlength: '16' }, 'Entrar', (val) => {
      const cod = val.trim(); if (!cod) return estado(L.textoError({ codigo: 'PHONE_CODE_EMPTY' }), true);
      paso(l, 'Comprobando el código…', async () => {
        try { const u = await conLimite(l.cli.entrarCodigo(cod)); await terminar(l, u); }
        catch (e) { if (e.codigo !== 'SESSION_PASSWORD_NEEDED') throw e; if (vivo(l)) pasoClave(l, (c) => paso(l, 'Comprobando la contraseña…', async () => terminar(l, await conLimite(l.cli.entrarClave(c), 60000)))); }
      });
    }, [btn('Volver', abrirLogin)]));
  }
  async function pasoClave(l, alEnviar) {
    const pista = await conLimite(l.cli.pista(), 5000).catch(() => '');
    if (!vivo(l)) return;
    estado('Verificación en dos pasos');
    W.panel.replaceChildren(formulario('Tu cuenta tiene verificación en dos pasos.' + (pista ? ' Pista: ' + pista : ''), 'Contraseña de Telegram', { type: 'password', autocomplete: 'new-password' }, 'Entrar', (val, inp) => { if (!val) return; inp.value = ''; alEnviar(val); }, [btn('Cancelar', cerrarVentana)]));
  }
  function dibujarQr(m) {
    const n = m.length, k = 5, b = 4, c = el('canvas', { width: (n + 2 * b) * k, height: (n + 2 * b) * k, role: 'img', 'aria-label': 'Código QR para entrar en Telegram' });
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
    m.forEach((f, r) => f.forEach((on, i) => { if (on) x.fillRect((i + b) * k, (r + b) * k, k, k); }));
    return c;
  }
  async function pasoQr(l) {
    if (l.ocupado) return;
    const hueco = el('div');
    W.panel.replaceChildren(pestanas(l, true), el('p', { text: 'En tu móvil abre Telegram › Ajustes › Dispositivos › Vincular dispositivo y escanea este código.' }), hueco);
    estado('Generando el código QR…');
    let entregar = null, mala = false;
    try {
      const cli = await clienteLogin(l);
      const u = await cli.entrarQr({
        signal: l.ctl.signal,
        alQr: (m) => { if (vivo(l)) { hueco.replaceChildren(dibujarQr(m)); estado('Esperando a que escanees el código…'); } },
        alEscanear: () => { if (vivo(l)) estado('Código escaneado…'); },
        claveMala: () => { mala = true; },
        pedirClave: () => new Promise((ok, no) => {
          l.ctl.signal.addEventListener('abort', () => no({ codigo: 'CANCELADO' }), { once: true });
          if (entregar) { if (mala) estado(L.textoError({ codigo: 'PASSWORD_HASH_INVALID' }), true); entregar = ok; return; }
          entregar = ok; pasoClave(l, (c) => { estado('Comprobando la contraseña…'); entregar(c); });
        }),
      });
      await terminar(l, u);
    } catch (e) {
      if (!vivo(l)) return;
      estado(errLogin(e), true);
      W.panel.append(el('div', { class: 'lg-acc' }, btn('Volver a empezar', abrirLogin)));
    }
  }
  async function terminar(l, u) {
    if (!vivo(l)) return;
    const sesion = await l.cli.exportar();
    if (!vivo(l)) return;
    S.login = null; S.cli = l.cli; cerrarVentana();
    let guardada = true;
    try { await S.boveda.guardar(sesion); } catch (_) { guardada = false; }
    if (S.cli !== l.cli) return;
    await conectado(u);
    if (!guardada && S.fase === 'conectado') { S.aviso = 'No se pudo guardar la sesión: durará solo mientras siga abierta esta página.'; pintar(); }
  }

  /* ---------- conversación ---------- */
  async function abrirConv(chat) {
    cancelarLogin();
    const c = (S.conv = { chat, msgs: [], antes: null, enviando: false });
    c.leer = btn('Marcar como leído', () => marcarLeido(c), { class: 'btn lg-mini', hidden: !chat.noLeidos });
    const v = mostrar(chat.nombre + ' - Legacy de ICQGram', chat.nombre, L.TIPOS[chat.tipo] + ' · Telegram', COLOR[chat.tipo], c.leer);
    if (chat.escribir) {
      c.inp = el('textarea', { class: 'lg-in', maxlength: String(L.MAX_TEXTO), placeholder: 'Escribe aquí y pulsa Enviar', 'aria-label': 'Mensaje para ' + chat.nombre });
      // Solo un gesto real del usuario envía: ningún script puede disparar mensajes.
      c.env = btn('Enviar', (e) => { if (e.isTrusted) enviar(c); });
      c.inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (e.isTrusted && !e.repeat) enviar(c); } });
      v.pie.replaceChildren(c.inp, c.env); v.pie.hidden = false; c.inp.focus();
    }
    pintar(); estado('Cargando mensajes…');
    try {
      const r = await conLimite(S.cli.historial(chat.id));
      if (S.conv !== c) return;
      c.msgs = L.fusionar(r.mensajes, c.msgs); c.antes = r.antes; c.listo = true;
      pintarConv(c, 'fin'); resumen(c);
    } catch (e) { if (S.conv === c) errorConv(e); }
  }
  function errorConv(e) { if (L.sesionCaducada(e)) caducada(e); else estado(L.textoError(e), true); }
  function resumen(c) { estado(c.chat.escribir ? c.msgs.length + ' mensajes · Intro envía, Mayús+Intro salta de línea' : 'Solo lectura en este chat'); }
  function pintarConv(c, modo) {
    const p = W.panel, prev = p.scrollTop, alto = p.scrollHeight, abajo = alto - prev - p.clientHeight < 40;
    const nodos = c.msgs.map((m) => el('div', { class: 'im' + (m.servicio ? ' srv' : '') + (!m.servicio && !m.mio && window.AdmiraBocadillos && window.AdmiraBocadillos.esConsejero(m.autor) ? ' im-consejero bocadillo-consejero' : '') },
      m.servicio ? null : el('b', { class: 'who ' + (m.mio ? 'me' : 'them'), text: (m.mio ? 'Tú' : m.autor) + ':' }), ' ',
      el('span', { class: 'ts', text: '(' + L.hora(m.fecha) + ')' }), el('div', { class: 'tx', text: L.cuerpo(m) })));
    if (c.antes) nodos.unshift(btn('Ver mensajes anteriores', () => anteriores(c), { class: 'btn lg-mini lg-mas' }));
    if (!nodos.length) nodos.push(el('div', { class: 'im', text: 'Todavía no hay mensajes.' }));
    p.replaceChildren(...nodos);
    p.scrollTop = modo === 'fin' || (modo !== 'arriba' && abajo) ? p.scrollHeight : modo === 'arriba' ? prev + p.scrollHeight - alto : prev;
  }
  async function anteriores(c) {
    if (c.mas) return; c.mas = true; estado('Cargando mensajes anteriores…');
    try {
      const r = await conLimite(S.cli.historial(c.chat.id, c.antes));
      if (S.conv !== c) return;
      c.msgs = L.fusionar(r.mensajes, c.msgs); c.antes = r.antes; pintarConv(c, 'arriba'); resumen(c);
    } catch (e) { if (S.conv === c) errorConv(e); } finally { c.mas = false; }
  }
  async function refrescarConv() {
    const c = S.conv; if (!c || !c.listo) return;
    try {
      const r = await conLimite(S.cli.historial(c.chat.id));
      if (S.conv !== c) return;
      const n = L.fusionar(c.msgs, r.mensajes);
      if (JSON.stringify(n) !== JSON.stringify(c.msgs)) { c.msgs = n; pintarConv(c); }
    } catch (_) {}
  }
  async function enviar(c) {
    const texto = c.inp.value.trim();
    if (!texto || c.enviando || S.conv !== c || !S.cli) return;
    c.enviando = true; c.env.disabled = true; estado('Enviando a ' + c.chat.nombre + '…');
    try {
      const ok = await mismaPersona();
      if (S.conv !== c) return;
      if (!ok) { estado('No se pudo comprobar tu sesión de Win95. No se ha enviado.', true); return; }
      const m = await conLimite(S.cli.enviar(c.chat.id, texto));
      const ch = S.chats.find((x) => x.id === c.chat.id); if (ch && m) ch.ultimo = m;
      if (S.conv !== c) return;
      if (c.inp.value.trim() === texto) c.inp.value = '';
      if (m) { c.msgs = L.fusionar(c.msgs, [m]); pintarConv(c, 'fin'); } else refrescarConv(); estado('Enviado a ' + c.chat.nombre);
    } catch (e) {
      if (S.conv !== c) return;
      if (e && e.codigo === 'RED') { estado('Envío sin confirmar. Revisa el chat antes de repetirlo.', true); refrescarConv(); } else errorConv(e);
    } finally { c.enviando = false; c.env.disabled = false; if (S.conv === c) c.inp.focus(); }
  }
  async function marcarLeido(c) {
    try {
      const ult = c.msgs[c.msgs.length - 1];
      await conLimite(S.cli.leido(c.chat.id, ult && ult.id));
      const ch = S.chats.find((x) => x.id === c.chat.id); if (ch) ch.noLeidos = 0;
      c.leer.hidden = true; pintar();
    } catch (e) { if (S.conv === c) errorConv(e); }
  }
  let pronto = null;
  function entrante(id, m) {
    if (S.fase !== 'conectado') return;
    const c = S.conv && S.conv.chat.id === id ? S.conv : null;
    if (c) { c.msgs = L.fusionar(c.msgs, [m]); if (c.listo) pintarConv(c); if (!m.mio) c.leer.hidden = false; }
    const ch = S.chats.find((x) => x.id === id);
    if (!ch) { if (!pronto) pronto = setTimeout(() => { pronto = null; cargarChats(); }, 2000); return; }
    if (ch.ultimo && ch.ultimo.id >= m.id) return;
    ch.ultimo = m; if (!m.mio) ch.noLeidos++;
    if (!ch.fijado) { S.chats = S.chats.filter((x) => x !== ch); const i = S.chats.findIndex((x) => !x.fijado); S.chats.splice(i < 0 ? S.chats.length : i, 0, ch); }
    pintar();
  }

  /* ---------- enganche con ICQGram ---------- */
  tog.addEventListener('click', () => {
    if (S.abierto) return plegar(false);
    plegar(true);
    if (S.fase === 'inicial' || S.fase === 'error') arrancar(); else pintar();
  });
  let consultado = false;
  async function revisarAcceso() {
    try {
      const r = await fetch('/puerta/estado', { cache: 'no-store', credentials: 'same-origin' });
      const d = await r.json(); S.persona = !!(d && d.ok && d.tipo === 'persona');
    } catch (_) { S.persona = false; consultado = false; }
    sincronizar();
  }
  function sincronizar() {
    const activo = !ancla.hidden;
    if (activo && !consultado) { consultado = true; revisarAcceso(); }
    grupo.hidden = !(activo && S.persona);
    if (!activo && S.fase !== 'inicial') apagar();
    const t = (g('tasks') || {}).icq, cerrado = icq.style.display === 'none' && !(t && t.min);
    if (cerrado && S.fase !== 'inicial') apagar();
  }
  const obs = new MutationObserver(sincronizar);
  obs.observe(ancla, { attributes: true, attributeFilter: ['hidden'] });
  obs.observe(icq, { attributes: true, attributeFilter: ['style'] });
  window.addEventListener('pagehide', apagar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.cfg) mismaPersona(); });
  sincronizar();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
