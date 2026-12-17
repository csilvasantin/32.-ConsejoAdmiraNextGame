/* XpaceOS · escritorio por usuario (Win95 Xperience y sus 4 skins: win95, generico, next/xpaceos, matrix).
 *
 * 1) Rejilla: los iconos del escritorio encajan en celdas (78×62 px) sin solaparse; los nuevos van al primer hueco libre.
 * 2) Perfil por usuario: posiciones, carpetas y su contenido, papelera, apps ocultas y skin viajan a un JSON en el servidor
 *    (GET/PUT /api/win95/escritorio, clave = email de la sesión de admira.live) con localStorage como caché y copia sin conexión.
 *    Lo que se tira a la papelera no vuelve en el siguiente arranque, ni en otro equipo ni en otro navegador.
 * 3) Esquema versionado (v1) y migración de lo que ya había en localStorage (admira-win95-notepad + vuelta95.icons.<usuario>).
 *
 * Sin dependencias, ES5 (players ≈Chrome 80). Interruptor sin tocar código: ?escritorio=0 (lo recuerda) y ?escritorio=1 (lo quita),
 * o WIN95_ESCRITORIO_OFF=1 en el servidor. Apagado, el escritorio se comporta como antes (sin rejilla, sin sincronía, sin separar usuarios).
 * Esquema y validación del lado servidor: win95-escritorio-lib.mjs (la autoridad).
 */
(function (root) {
  "use strict";
  var ESQUEMA = "admira-win95-escritorio", VERSION = 1;
  var ICON_W = 72, ICON_H = 48, COL = 78, ROW = 62, ML = 4, MT = 6, RIGHT_PAD = 76;
  var URL_API = "/api/win95/escritorio", MAX_CUERPO = 524288;
  var K_NOTE = "admira-win95-notepad", K_OWNER = "admira-win95-escritorio-owner", K_OFF = "admira-win95-escritorio-off";
  var K_STASH = "admira-win95-notepad-de.", K_META = "admira-win95-escritorio-meta.", K_RESPALDO = "admira-win95-notepad-respaldo";
  var K_LAYOUT = "vuelta95.icons.", LAYOUT_VER = 4;

  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function lget(k) { var s = ls(); try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function lset(k, v) { var s = ls(); try { if (s) s.setItem(k, v); return true; } catch (e) { return false; } }
  function ldel(k) { var s = ls(); try { if (s) s.removeItem(k); } catch (e) {} }
  function ljson(k) { try { return JSON.parse(lget(k) || "null"); } catch (e) { return null; } }
  function clamp(v, a, b) { v = +v; if (!isFinite(v)) v = a; return v < a ? a : (v > b ? b : v); }
  function esObj(o) { return !!o && typeof o === "object" && !Array.isArray(o); }

  /* ------------------------------------------------------------------ 1) Rejilla (puro) */
  function rejilla(w, h) {
    w = Math.max(ICON_W, +w || 640); h = Math.max(ICON_H, +h || 452);
    var right = Math.max(ML, w - RIGHT_PAD), cols = [], rows = [], x, y;
    for (x = ML; x + ICON_W <= right; x += COL) cols.push(x);
    if (cols[cols.length - 1] !== right) cols.push(right);
    for (y = MT; y + ICON_H <= h; y += ROW) rows.push(y);
    if (!rows.length) rows.push(MT);
    return { cols: cols, rows: rows, right: right, lastTop: rows[rows.length - 1], flow: cols.slice(0, cols.length - 1), w: w, h: h };
  }
  function choca(a, b) { return Math.abs(a.left - b.left) < ICON_W && Math.abs(a.top - b.top) < ROW; }
  function libre(pos, ocupados) {
    for (var i = 0; i < ocupados.length; i++) if (choca(pos, ocupados[i])) return false;
    return true;
  }
  /* Celda libre más cercana a (x,y). Si el escritorio está lleno, la celda más cercana aunque choque. */
  function snap(x, y, ocupados, g) {
    var best = null, bestLibre = null, bd = 1e12, bld = 1e12, c, r, d, p;
    for (c = 0; c < g.cols.length; c++) for (r = 0; r < g.rows.length; r++) {
      p = { left: g.cols[c], top: g.rows[r] };
      d = (p.left - x) * (p.left - x) + (p.top - y) * (p.top - y);
      if (d < bd) { bd = d; best = p; }
      if (d < bld && libre(p, ocupados)) { bld = d; bestLibre = p; }
    }
    return bestLibre || best;
  }
  /* Primer hueco libre: por columnas de arriba abajo, empezando por la izquierda; la columna derecha va la última. */
  function primerHueco(ocupados, g) {
    var c, r, p, cols = g.flow.concat([g.right]);
    for (c = 0; c < cols.length; c++) for (r = 0; r < g.rows.length; r++) {
      p = { left: cols[c], top: g.rows[r] };
      if (libre(p, ocupados)) return p;
    }
    return { left: g.flow[0] || ML, top: MT };
  }
  /* Organizar: lista [{id, borde:'arriba'|'abajo'|null}] en el orden pedido → {id:{left,top}}, sin solapes. */
  function organizar(lista, g) {
    var out = {}, ocup = [], i, it, p, flow = g.flow.length ? g.flow : [ML];
    lista.forEach(function (e) {
      if (e.borde === "arriba") out[e.id] = { left: g.right, top: g.rows[0] };
      else if (e.borde === "abajo") out[e.id] = { left: g.right, top: g.lastTop };
      if (out[e.id]) ocup.push(out[e.id]);
    });
    var c = 0, r = 0;
    for (i = 0; i < lista.length; i++) {
      it = lista[i]; if (out[it.id]) continue;
      p = null;
      while (c < flow.length) {
        var q = { left: flow[c], top: g.rows[r] };
        r++; if (r >= g.rows.length) { r = 0; c++; }
        if (libre(q, ocup)) { p = q; break; }
      }
      if (!p) p = primerHueco(ocup, g);
      out[it.id] = p; ocup.push(p);
    }
    return out;
  }

  /* ------------------------------------------------------------------ 2) Perfil (puro) */
  function construir(tienda, layout, skin) {
    var t = esObj(tienda) ? tienda : {}, l = esObj(layout) ? layout : {}, iconos = {}, ic = esObj(l.icons) ? l.icons : {};
    Object.keys(ic).forEach(function (id) {
      var p = ic[id]; if (!esObj(p)) return;
      iconos[id] = { left: Math.round(+p.left || 0), top: Math.round(+p.top || 0), movido: !!p.userMoved };
    });
    var d = esObj(l.desk) ? l.desk : {};
    return {
      esquema: ESQUEMA, v: VERSION, skin: skin || "win95",
      escritorio: { w: +d.w || 640, h: +d.h || 452, extended: !!d.extended },
      iconos: iconos,
      tienda: {
        v: 2, items: Array.isArray(t.items) ? t.items : [], trash: Array.isArray(t.trash) ? t.trash : [],
        hidden: esObj(t.hidden) ? t.hidden : {}, apps: esObj(t.apps) ? t.apps : {}, seq: +t.seq || 0, leeme: typeof t.leeme === "string" ? t.leeme : null
      }
    };
  }
  /* perfil → {tienda (formato admira-win95-notepad), layout (formato vuelta95.icons.*)}. Conserva las ventanas del layout local. */
  function separar(perfil, layoutLocal) {
    var p = perfil || {}, t = p.tienda || {}, icons = {}, e = p.escritorio || {};
    Object.keys(p.iconos || {}).forEach(function (id) {
      var q = p.iconos[id]; icons[id] = { left: q.left, top: q.top, userMoved: !!q.movido };
    });
    var wins = layoutLocal && esObj(layoutLocal.windows) ? layoutLocal.windows : {};
    return {
      tienda: { v: 2, docs: (t.items || []).filter(function (it) { return it && it.kind === "doc" && !it.parent; }).map(function (it) { return { id: it.id, name: it.name, text: it.text || "", left: it.left, top: it.top }; }),
        items: t.items || [], trash: t.trash || [], hidden: t.hidden || {}, apps: t.apps || {}, seq: t.seq || 0, leeme: t.leeme == null ? null : t.leeme },
      layout: { v: LAYOUT_VER, at: Date.now(), icons: icons, windows: wins, desk: { w: e.w || 640, h: e.h || 452, extended: !!e.extended } }
    };
  }
  /* Entrada de cualquier origen (perfil v1, o el formato antiguo {tienda|store, layout}) → perfil v1, o null. */
  function migrar(raw) {
    if (!esObj(raw)) return null;
    if (raw.esquema === ESQUEMA) return +raw.v === 1 ? raw : null;       // perfil de otra versión del esquema: no se toca
    if (raw.tienda || raw.store || raw.layout) return construir(raw.tienda || raw.store, raw.layout, raw.skin);
    if (raw.items || raw.trash || raw.apps || raw.hidden) return construir(raw, null, raw.skin);
    return null;
  }
  function vacioLocal(tienda, layout) {
    var t = esObj(tienda) ? tienda : null, l = esObj(layout) ? layout : null;
    var hay = t && ((t.items && t.items.length) || (t.trash && t.trash.length) || (t.hidden && Object.keys(t.hidden).length) || (t.apps && Object.keys(t.apps).length) || (t.docs && t.docs.length));
    var hayL = l && l.icons && Object.keys(l.icons).length;
    return !(hay || hayL);
  }

  /* ------------------------------------------------------------------ 3) Glue de navegador */
  var E = { reconciliado: false, cambioTemprano: false, activo: true, uid: "visita", sync: false, hooks: null, timer: null, subiendo: false, listo: null, estado: "inactivo", ultimo: null };

  function desactivadoPorUrl() {
    try {
      var q = new URL(root.location.href).searchParams.get("escritorio");
      if (q === "0") { lset(K_OFF, "1"); return true; }
      if (q === "1") { ldel(K_OFF); return false; }
    } catch (e) {}
    return lget(K_OFF) === "1";
  }
  function usuario() {
    try {
      var g = JSON.parse(lget("admira_gate") || "null");
      if (g && typeof g.email === "string" && g.email) return String(g.email).toLowerCase().slice(0, 80);
    } catch (e) {}
    return "visita";
  }
  function meta() { return ljson(K_META + E.uid) || { at: 0, rev: 0, sucio: false }; }
  function guardaMeta(m) { lset(K_META + E.uid, JSON.stringify(m)); }
  function layoutKey() { return K_LAYOUT + E.uid; }
  function skinActual() { try { return (root.XpaceOS && root.XpaceOS.current && root.XpaceOS.current()) || "win95"; } catch (e) { return "win95"; } }
  function instantanea() { return construir(ljson(K_NOTE), ljson(layoutKey()), skinActual()); }

  /* Cada usuario con su escritorio también en el mismo navegador: el almacén activo pasa al del usuario que entra. */
  function cambiarDeUsuario() {
    var owner = lget(K_OWNER);
    if (!owner) { lset(K_OWNER, E.uid); return; }
    if (owner === E.uid) return;
    var actual = lget(K_NOTE);
    if (actual != null) lset(K_STASH + owner, actual); else ldel(K_STASH + owner);
    var suyo = lget(K_STASH + E.uid);
    if (suyo != null) lset(K_NOTE, suyo); else ldel(K_NOTE);
    lset(K_OWNER, E.uid);
  }

  function peticion(metodo, cuerpo, opts) {
    var f = root.fetch; if (typeof f !== "function") return Promise.reject(new Error("sin fetch"));
    var init = { method: metodo, credentials: "same-origin", headers: {}, cache: "no-store" };
    if (cuerpo != null) { init.body = cuerpo; init.headers["Content-Type"] = "application/json"; }
    if (opts && opts.keepalive) init.keepalive = true;
    return f(URL_API, init).then(function (r) { return r.json().then(function (j) { return { status: r.status, json: j }; }, function () { return { status: r.status, json: null }; }); });
  }

  function subir(opts) {
    if (!E.activo || !E.sync) return Promise.resolve(false);
    if (E.subiendo) { E.pendiente = true; return Promise.resolve(false); }
    var perfil = instantanea(), cuerpo = JSON.stringify({ perfil: perfil });
    if (cuerpo.length > MAX_CUERPO) { E.estado = "demasiado-grande"; return Promise.resolve(false); }
    E.subiendo = true;
    var enviadoAt = meta().at;
    return peticion("PUT", cuerpo, { keepalive: !!(opts && opts.keepalive) && cuerpo.length < 60000 }).then(function (r) {
      E.subiendo = false;
      if (r.status === 200 && r.json && r.json.ok) {
        var m = meta();
        // si mientras subía hubo otro cambio, sigue sucio (se vuelve a subir)
        guardaMeta({ at: r.json.at || Date.now(), rev: r.json.rev || 0, sucio: m.at > enviadoAt });
        E.estado = "sincronizado";
        if (E.pendiente || meta().sucio) { E.pendiente = false; programar(400); }
        return true;
      }
      E.estado = r.status === 401 ? "sin-sesion" : r.status === 503 ? "servidor-sin-almacen" : "error-" + r.status;
      if (r.status === 503 && r.json && r.json.error === "desactivado") E.activo = false;
      return false;
    }, function () { E.subiendo = false; E.estado = "sin-conexion"; return false; });
  }
  function programar(ms) {
    if (!E.activo || !E.sync) return;
    if (E.timer) root.clearTimeout(E.timer);
    E.timer = root.setTimeout(function () { E.timer = null; subir(); }, ms == null ? 1500 : ms);
  }
  /* Lo llama la página tras cada saveNoteDocs()/saveDeskLayout(): marca el perfil como pendiente de subir. */
  function cambio() {
    if (!E.activo) return;
    if (E.sync && !E.reconciliado) { E.cambioTemprano = true; return; }   // lo que guarda la página al arrancar no pisa al servidor antes de saber qué hay allí
    var m = meta(); m.sucio = true; m.at = Date.now(); guardaMeta(m);
    programar();
  }
  function volcar(perfil) {
    var prev = ljson(layoutKey()), s = separar(perfil, prev);
    var viejo = lget(K_NOTE);
    if (viejo != null) lset(K_RESPALDO, viejo);       // copia de seguridad de lo local antes de pisarlo
    lset(K_NOTE, JSON.stringify(s.tienda));
    lset(layoutKey(), JSON.stringify(s.layout));
    if (perfil && perfil.skin && perfil.skin !== "win95" && root.XpaceOS && !root.XpaceOS.saved()) lset("admira-xpaceos-skin", perfil.skin);   // se nota al siguiente arranque
  }
  function reconciliar(r) {
    if (!r || !r.json) { E.estado = "sin-conexion"; return false; }
    if (r.status === 401) { E.estado = "sin-sesion"; E.sync = false; return false; }
    if (!r.json.ok) { E.estado = "error-" + r.status; return false; }
    if (r.json.activo === false) { E.activo = false; E.estado = "desactivado-en-servidor"; return false; }
    if (r.json.almacen === false) { E.estado = "servidor-sin-almacen"; E.sync = false; return false; }
    var m = meta(), remoto = r.json.perfil ? migrar(r.json.perfil) : null;
    if (!remoto) {
      // primera vez de este usuario en el servidor: lo que hay en este navegador pasa a ser su perfil
      if (!vacioLocal(ljson(K_NOTE), ljson(layoutKey()))) { subir(); E.estado = "migrando"; }
      else E.estado = "sincronizado";
      return false;
    }
    var rev = +r.json.rev || 0, at = +r.json.at || 0;
    if (m.sucio && m.at > at) { subir(); E.estado = "subiendo-local"; return false; }
    if (rev === m.rev && !m.sucio) { E.estado = "sincronizado"; return false; }
    volcar(remoto);
    guardaMeta({ at: at, rev: rev, sucio: false });
    E.estado = "aplicado-del-servidor";
    if (E.hooks && typeof E.hooks.recargar === "function") { try { E.hooks.recargar(); } catch (e) {} }
    return true;
  }
  function bajar() {
    if (!E.activo || !E.sync) return Promise.resolve(false);
    return peticion("GET", null).then(reconciliar, function () { E.estado = "sin-conexion"; return false; }).then(function (aplicado) {
      E.reconciliado = true;
      if (E.cambioTemprano && !aplicado) { E.cambioTemprano = false; cambio(); }
      E.cambioTemprano = false;
      return aplicado;
    });
  }

  /* Se llama UNA vez al construir el escritorio, antes de leer iconos y papelera de localStorage. Devuelve true si está activo. */
  function arrancar(opts) {
    E.activo = !desactivadoPorUrl();
    E.uid = (opts && typeof opts.uid === "string" && opts.uid) ? opts.uid.toLowerCase().slice(0, 80) : usuario();
    E.sync = E.activo && E.uid.indexOf("@") > 0;
    if (!E.activo) { E.estado = "apagado"; return false; }
    cambiarDeUsuario();
    E.estado = E.sync ? "conectando" : "solo-local";
    if (E.sync) E.listo = bajar();
    return true;
  }
  function enlazar(hooks) {
    E.hooks = hooks || null;
    if (root.addEventListener && !E.eventos) {
      E.eventos = true;
      root.addEventListener("pagehide", function () { var m = meta(); if (E.activo && E.sync && m.sucio) subir({ keepalive: true }); });
      root.addEventListener("online", function () { if (E.activo && E.sync && meta().sucio) programar(300); });
      root.addEventListener("xpaceos-skin", function () { cambio(); });
    }
  }

  root.Win95Escritorio = {
    ESQUEMA: ESQUEMA, VERSION: VERSION, GRID: { w: ICON_W, h: ICON_H, col: COL, row: ROW, ml: ML, mt: MT, rightPad: RIGHT_PAD },
    rejilla: rejilla, choca: choca, libre: libre, snap: snap, primerHueco: primerHueco, organizar: organizar,
    construir: construir, separar: separar, migrar: migrar, vacioLocal: vacioLocal,
    arrancar: arrancar, enlazar: enlazar, cambio: cambio, subir: subir, bajar: bajar, volcar: volcar,
    activo: function () { return E.activo; }, estado: function () { return { activo: E.activo, usuario: E.uid, sync: E.sync, estado: E.estado, meta: meta() }; },
    _E: E
  };
})(typeof window !== "undefined" ? window : this);
