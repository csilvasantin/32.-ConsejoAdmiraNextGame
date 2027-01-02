/** Editor Custom de XpaceOS. Los dispositivos proceden del registro de la plataforma. */
import { t, tabla, estilosFoldPhones, opcionesFoldPhones, abrirInstruccionFoldPhones, abrirFichaFoldPhones, abrirRemotarFoldPhones, asociarFoldPhones, enviarOrdenFoldPhones } from "./win95-foldphones-ui.mjs?v=20270102-custom1";
import { fpDispositivo } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";
import { abrirMenuCustom, cerrarMenuCustom } from "./win95-xpaceos-mando.mjs?v=20270102-custom1";

export const CUSTOM_ID = "custom";
const API = "/api/win95/xpaceos-custom";
const MIME = "application/x-xpaceos-custom";
const limitar = (n) => Math.max(0, Math.min(1, n));
const normalizar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function puntoCustom(rect, x, y) {
  return { x: limitar(rect.width ? (x - rect.left) / rect.width : 0.5), y: limitar(rect.height ? (y - rect.top) / rect.height : 0.5) };
}
export function huecoCustom(elementos) {
  for (let fila = 0; fila < 6; fila++) for (let col = 0; col < 4; col++) {
    const p = { x: 0.14 + col * 0.24, y: 0.14 + fila * 0.145 };
    if (!elementos.some((e) => Math.abs(e.x - p.x) < 0.12 && Math.abs(e.y - p.y) < 0.1)) return p;
  }
  const i = elementos.length;
  return { x: 0.1 + (i % 5) * 0.2, y: 0.1 + (Math.floor(i / 5) % 5) * 0.2 };
}
export function colocarCustom(elementos, id, punto) {
  const previo = elementos.find((e) => e.dispositivo === id);
  if (previo) {
    if (!punto) return elementos;
    return elementos.map((e) => e.dispositivo === id ? { ...e, x: limitar(punto.x), y: limitar(punto.y) } : e);
  }
  if (elementos.length >= 60) return elementos;
  const p = punto || huecoCustom(elementos);
  return [...elementos, { dispositivo: id, x: limitar(p.x), y: limitar(p.y) }];
}

const tipos = () => ({
  ordenador: t("Ordenador", "Computer"), pilar: t("Pilar", "Pillar computer"), player: t("Player admira.tv", "admira.tv player"),
  movil: t("Móvil", "Phone"), taza: t("Taza", "Mug"), pantalla: t("Pantalla", "Screen"), sensor: t("Sensor", "Sensor"),
  ventilador: t("Ventilador", "Fan"), iot: t("IoT", "IoT"),
});
const iconos = { ordenador: "🖥️", pilar: "🖥️", player: "📺", movil: "📱", taza: "☕", pantalla: "📺", sensor: "📡", ventilador: "🌀", iot: "📟" };
const estado = (d) => d?.estado === "online" ? "Online" : d?.estado === "offline" ? "Offline" : t("Sin datos", "No data");
const hora = (ms) => ms ? new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Helsinki", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(ms) : "—";

const errores = {
  "Los Xpacios han cambiado en otra ventana. Vuelve a cargarlos.": "The Xpacios changed in another window. Reload them.",
  "Ya tienes un Xpacio con ese nombre.": "You already have an Xpacio with that name.",
  "Solo se pueden añadir dispositivos dados de alta en la plataforma.": "Only devices registered in the platform can be added.",
  "Escribe un nombre válido (máximo 80 caracteres) sin direcciones ni secretos.": "Enter a valid name (up to 80 characters) without addresses or secrets.",
  "Este dispositivo no admite esa instrucción.": "This device does not support that instruction.",
};
function el(tag, cls = "", texto = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texto) e.textContent = texto;
  return e;
}
function boton(texto, fn, accion = "") {
  const b = el("button", "btn", texto);
  b.type = "button";
  if (accion) b.dataset.xc = accion;
  b.onclick = fn;
  return b;
}
function estilo() {
  estilosFoldPhones();
  if (document.getElementById("xc-estilos")) return;
  const s = el("style");
  s.id = "xc-estilos";
  s.textContent = `
.xc-editor{display:flex;flex-direction:column;gap:5px;flex:1;min-height:0;height:100%;color:#000;background:#c0c0c0;font:12px/16px Tahoma,Arial,sans-serif;box-sizing:border-box;container-type:inline-size}
.xc-editor *{box-sizing:border-box}
.xc-editor .xc-fila{display:flex;align-items:center;gap:4px;flex-wrap:wrap;flex:none}
.xc-editor .xc-cab{padding:5px;background:#fff;border:1px solid #808080;gap:5px}
.xc-editor button,.xc-editor input,.xc-editor select{font:12px/16px Tahoma,Arial,sans-serif}
.xc-editor .btn{padding:2px 6px;min-height:23px;height:auto;min-width:0;line-height:16px}
.xc-editor .xc-nombre{width:170px;min-width:90px;flex:0 1 170px}
.xc-editor .xc-guardados{max-width:180px}
.xc-sucio{color:#800000;font-weight:bold}
.xc-principal{display:grid;grid-template-columns:minmax(340px,46%) minmax(0,1fr);gap:6px;flex:1;min-height:0}
.xc-panel{display:flex;flex-direction:column;gap:4px;min-width:0;min-height:0;margin:0;padding:6px;border:2px groove #fff}
.xc-panel>legend{font-weight:bold;padding:0 3px}
.xc-editor .xc-buscar{flex:1;min-width:100px;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080;padding:3px}
.xc-editor .xc-grid{flex:1;min-height:150px;margin:0;overflow:auto}
.xc-editor .xc-grid td{padding:3px 5px;vertical-align:middle}
.xc-editor .xc-grid tr[data-xc-dispositivo]{cursor:grab;user-select:none}
.xc-editor .xc-grid tr.sel td{background:#dce6f7}
.xc-editor .xc-grid .xc-add{padding:0 3px;min-width:0;width:100%;height:20px;min-height:20px;font-size:11px;line-height:18px;overflow:hidden;white-space:nowrap}
.xc-editor .xc-grid button.xc-add{display:block;width:100%!important;max-width:100%;min-width:0!important;margin:0;padding:0 2px!important;font-size:11px}
.xc-editor .xc-grid td{overflow:hidden}
.xc-estado{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.xc-estado:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#999;border:1px solid #666}
.xc-estado.online:before{background:#20b840}.xc-estado.offline:before{background:#d33}
.xc-marco{flex:1;display:flex;flex-direction:column;min-height:260px;background:#20242b;border:9px solid #454545;border-bottom-width:18px;border-radius:5px;box-shadow:inset 0 0 0 2px #111,2px 2px 0 #fff;overflow:hidden}
.xc-monitor-cab{display:flex;justify-content:space-between;gap:8px;padding:6px 10px;background:#101c2d;color:#dcecff;font-weight:bold}
.xc-lienzo{position:relative;flex:1;min-height:230px;overflow:hidden;background-color:#10283c;background-image:linear-gradient(#ffffff0d 1px,transparent 1px),linear-gradient(90deg,#ffffff0d 1px,transparent 1px);background-size:24px 24px}
.xc-lienzo.xc-sobre{outline:3px dashed #ffe36e;outline-offset:-4px}
.xc-vacio{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#dcecff;pointer-events:none;font-size:13px}
.xc-editor .xc-tarjeta,.xc-tarjeta.xc-fantasma{position:absolute;width:124px;min-height:68px;padding:6px 7px;background:#d4d4d4;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:2px 3px 0 #0007;cursor:move;user-select:none;touch-action:none;font:11px/14px Tahoma,Arial,sans-serif}
.xc-editor .xc-tarjeta.sel{outline:2px solid #ffe36e;outline-offset:1px;z-index:3;background:#e8efff}
.xc-tarjeta b{display:block;overflow-wrap:break-word;padding-right:13px}
.xc-tarjeta .xc-icono{font-size:17px;line-height:20px;display:block}
.xc-editor .xc-quitar{position:absolute;right:1px;top:1px;padding:0;width:17px;height:16px;min-height:0;font:bold 11px/12px Arial,sans-serif;cursor:pointer}
.xc-fantasma{width:124px;z-index:10000;position:fixed!important;z-index:10000;pointer-events:none;opacity:.88;left:0;top:0}
.xc-aviso{min-height:18px;margin:0;padding:2px 3px;flex:none}
.xc-ayuda{margin:0;color:#333}
.xc-inline{padding:6px;background:#fff;border:2px solid #808080;display:flex;gap:5px;align-items:center;flex-wrap:wrap;flex:none}
.xc-inline[hidden]{display:none}
.xc-demo .xc-inline{padding:3px 5px}
.xc-demo{box-sizing:border-box}
.xc-demo{position:absolute;z-index:6950;display:flex;flex-direction:column;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:3px 3px 8px #0008}
.xc-demo>.xc-editor{padding:6px;height:auto;overflow:auto}
@container(min-width:500px) and (max-width:820px){
.xc-principal{grid-template-columns:minmax(0,49%) minmax(0,51%);gap:4px}
.xc-editor .xc-cab{padding:3px;gap:3px}
.xc-editor .xc-nombre{width:130px;flex:1 1 100px}
.xc-editor .xc-guardados{max-width:125px}
.xc-editor .btn{padding:1px 4px;min-height:21px;font-size:11px}
.xc-panel{padding:4px;gap:3px}
.xc-editor .xc-grid{min-height:80px}
.xc-editor .xc-buscar{min-width:75px;padding:1px 3px}
.xc-editor select{font-size:11px;max-width:100%}
.xc-marco{min-height:140px;border-width:5px;border-bottom-width:10px}
.xc-lienzo{min-height:120px}
.xc-monitor-cab{padding:3px 6px;font-size:11px}
.xc-editor .xc-tarjeta{width:108px;min-height:48px;padding:3px 4px;font-size:10px;line-height:12px}
.xc-tarjeta .xc-icono{display:none}
.xc-ayuda{display:none}
.xc-aviso{min-height:14px;padding:0 2px;font-size:11px}
}
@container(max-width:499px){
.xc-principal{grid-template-columns:1fr;min-height:auto;grid-auto-rows:minmax(280px,auto)}
.xc-editor{overflow:auto}
.xc-panel{min-height:280px}
.xc-marco{min-height:240px}
}
`;
  document.head.append(s);
}

function crearEditor(cuerpoInicial, ctxInicial, demo = false) {
  estilo();
  let cuerpo = cuerpoInicial, ctx = ctxInicial;
  const f = (...args) => (ctx.fetch || fetch)(...args);
  const S = {
    dispositivos: [], xpacios: [], revision: 0, cargado: false, consulta: null,
    id: null, nombre: "", elementos: [], base: "", registroSel: null, sel: null,
    busca: "", tipo: "", conexion: "", ocupado: false, arrastre: null, degradado: false,
  };
  const root = el("div", "xc-editor");
  if (demo) root.dataset.demo = "1";
  const cab = el("div", "xc-fila xc-cab");
  const selector = el("select");
  selector.dataset.xo = "xpace";
  selector.setAttribute("aria-label", t("XpaceOS activo", "Active XpaceOS"));
  const labelSel = el("label", "xc-fila", "XpaceOS: ");
  labelSel.append(selector);
  const guardados = el("select", "xc-guardados");
  guardados.dataset.xc = "guardados";
  guardados.setAttribute("aria-label", t("Mis Xpacios Custom", "My Custom Xpacios"));
  const nombre = el("input", "xc-nombre");
  nombre.type = "text"; nombre.maxLength = 80; nombre.dataset.xc = "nombre";
  nombre.placeholder = t("Nombre del Xpacio", "Xpacio name");
  nombre.setAttribute("aria-label", t("Nombre del Xpacio", "Xpacio name"));
  const sucio = el("span", "xc-sucio");
  const aviso = el("p", "xc-aviso");
  aviso.setAttribute("role", "status"); aviso.dataset.xc = "aviso";
  const inline = el("div", "xc-inline"); inline.hidden = true;

  const firma = () => JSON.stringify([S.nombre.trim(), S.elementos]);
  const hayCambios = () => firma() !== S.base;
  const decir = (msg) => { aviso.textContent = msg; };
  const disp = (id) => S.dispositivos.find((d) => d.id === id);
  function pintarSucio() { sucio.textContent = S.cargado && hayCambios() ? t("Sin guardar", "Unsaved") : ""; }
  function cerrarInline() { inline.hidden = true; inline.replaceChildren(); }
  function mostrarInline(...nodos) { inline.replaceChildren(...nodos); inline.hidden = false; }
  function conCambios(fn) {
    if (!hayCambios()) { fn(); pintarGuardados(); return; }
    mostrarInline(el("span", "", t("¿Descartar los cambios sin guardar?", "Discard unsaved changes?")),
      boton(t("Descartar", "Discard"), () => { cerrarInline(); fn(); pintar(); }, "descartar"),
      boton(t("Cancelar", "Cancel"), () => { cerrarInline(); pintarGuardados(); }));
  }
  async function pedir(body, query = "") {
    const op = { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(25000) };
    if (body) Object.assign(op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const r = await f(API + query, op);
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) {
      const e = new Error(r.status === 401 || r.status === 403 ? t("Inicia sesión para usar el editor Custom.", "Sign in to use the Custom editor.") :
        d?.error ? t(d.error, errores[d.error] || "Could not complete the operation.") : t("Sin respuesta válida del servicio.", "No valid response from the service."));
      e.status = r.status; e.datos = d;
      throw e;
    }
    return d;
  }
  function demoDatos() {
    return { revision: S.revision, xpacios: S.xpacios };
  }
  async function guardarDemo(body) {
    if (body.op === "borrar") {
      S.xpacios = S.xpacios.filter((x) => x.id !== body.id);
      return { ok: true, ...demoDatos(), id: null };
    }
    const n = body.xpacio.nombre.trim();
    if (!n) throw new Error(t("Escribe un nombre para el Xpacio.", "Enter a name for the Xpacio."));
    if (S.xpacios.some((x) => x.id !== body.id && x.nombre.toLowerCase() === n.toLowerCase()))
      throw new Error(t("Ya tienes un Xpacio con ese nombre.", "You already have an Xpacio with that name."));
    const id = body.id || crypto.randomUUID();
    const x = { id, nombre: n, elementos: structuredClone(body.xpacio.elementos), actualizado: Date.now() };
    S.xpacios = S.xpacios.some((y) => y.id === id) ? S.xpacios.map((y) => y.id === id ? x : y) : [...S.xpacios, x];
    S.revision++;
    return { ok: true, ...demoDatos(), id };
  }

  function cargar(x) {
    S.id = x?.id || null;
    S.nombre = x?.nombre || "";
    S.elementos = structuredClone(x?.elementos || []);
    S.base = firma();
    S.sel = null; S.registroSel = null;
    nombre.value = S.nombre;
  }
  const nuevo = boton(t("Nuevo", "New"), () => conCambios(() => { cargar(null); nombre.focus(); }), "nuevo");
  const guardar = boton(t("Guardar", "Save"), () => salvar(false), "guardar");
  const guardarComo = boton(t("Guardar como…", "Save as…"), () => {
    if (!S.cargado) return;
    const input = el("input"); input.maxLength = 80; input.dataset.xc = "nombre-copia";
    input.setAttribute("aria-label", t("Nombre de la copia", "Copy name"));
    input.value = S.nombre ? S.nombre.slice(0, 70) + t(" (copia)", " (copy)") : "";
    const aceptar = async () => { if (await salvar(true, input.value)) cerrarInline(); };
    input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); aceptar(); } };
    mostrarInline(el("span", "", t("Guardar como:", "Save as:")), input, boton(t("Guardar copia", "Save copy"), aceptar, "guardar-copia"), boton(t("Cancelar", "Cancel"), cerrarInline));
    input.focus(); input.select();
  }, "guardar-como");
  const borrar = boton(t("Eliminar", "Delete"), () => {
    if (!S.id) return;
    mostrarInline(el("span", "", t("¿Eliminar el Xpacio «", "Delete the Xpacio “") + S.nombre + t("»? Los dispositivos seguirán registrados.", "”? The devices will remain registered.")),
      boton(t("Eliminar Xpacio", "Delete Xpacio"), async () => {
        if (S.ocupado) return;
        S.ocupado = true;
        try {
          const b = { op: "borrar", id: S.id, revision: S.revision };
          const d = demo ? await guardarDemo(b) : await pedir(b);
          S.revision = d.revision; S.xpacios = d.xpacios;
          cargar(null); cerrarInline(); pintar(); decir(t("Xpacio eliminado.", "Xpacio deleted."));
        } catch (e) { fallo(e); } finally { S.ocupado = false; }
      }, "confirmar-eliminar"), boton(t("Cancelar", "Cancel"), cerrarInline));
  }, "eliminar");
  const actualizar = boton(t("Actualizar", "Refresh"), () => consultar(true), "actualizar");

  async function salvar(copia = false, otroNombre = "") {
    if (!S.cargado || S.ocupado) return false;
    const n = (copia ? otroNombre : nombre.value).trim();
    if (!n) { decir(t("Escribe un nombre para el Xpacio.", "Enter a name for the Xpacio.")); nombre.focus(); return false; }
    S.ocupado = true;
    const enviado = structuredClone(S.elementos);
    try {
      const b = { op: "guardar", id: copia ? null : S.id, revision: S.revision, xpacio: { nombre: n, elementos: enviado } };
      const d = demo ? await guardarDemo(b) : await pedir(b);
      S.revision = d.revision; S.xpacios = d.xpacios; S.id = d.id;
      S.base = JSON.stringify([n, enviado]);
      if (copia) { S.nombre = n; nombre.value = n; }
      pintar();
      decir(demo ? t("Demo: Xpacio guardado solo en esta ventana.", "Demo: Xpacio saved only in this window.") :
        t("Xpacio guardado en tu cuenta.", "Xpacio saved to your account."));
      return true;
    } catch (e) { fallo(e); return false; }
    finally { S.ocupado = false; }
  }
  function fallo(e) {
    decir(e.message || t("No se pudo completar la operación.", "Could not complete the operation."));
    if (e.status === 409 && Array.isArray(e.datos?.xpacios)) {
      mostrarInline(el("span", "", t("Hay cambios guardados desde otra ventana.", "Changes were saved from another window.")),
        boton(t("Recargar mis Xpacios", "Reload my Xpacios"), async () => {
          try {
            const d = await pedir(null, "?guardados=1");
            S.revision = d.revision; S.xpacios = d.xpacios;
            cargar(S.xpacios.find((x) => x.id === S.id) || null);
            cerrarInline(); pintar(); decir(t("Xpacios recargados.", "Xpacios reloaded."));
          } catch (err) { decir(err.message); }
        }),
        boton(t("Conservar como copia nueva", "Keep as a new copy"), async () => {
          S.revision = e.datos.revision; S.xpacios = e.datos.xpacios;
          let n = (S.nombre.trim() || "Custom").slice(0, 65) + t(" (copia)", " (copy)");
          let i = 2; const base = n;
          while (S.xpacios.some((x) => x.nombre.toLowerCase() === n.toLowerCase())) n = base + " " + i++;
          cerrarInline(); await salvar(true, n);
        }), boton(t("Cancelar", "Cancel"), cerrarInline));
    }
    if (e.status === 401 || e.status === 403) {
      if (!S.cargado) { S.dispositivos = []; pintar(); }
    }
  }

  cab.append(labelSel, el("span", "", t("Mis Xpacios:", "My Xpacios:")), guardados, nombre, nuevo, guardar, guardarComo, borrar, sucio);
  selector.onchange = () => { if (!demo) ctx.onElegirXpace?.(selector.value); };
  guardados.onchange = () => {
    const id = guardados.value;
    conCambios(() => cargar(S.xpacios.find((x) => x.id === id) || null));
  };
  nombre.oninput = () => { S.nombre = nombre.value; pintarSucio(); pintarTitulo(); };

  const principal = el("div", "xc-principal");
  const izq = el("fieldset", "xc-panel"), der = el("fieldset", "xc-panel");
  const leyenda = el("legend");
  izq.append(leyenda);
  der.append(el("legend", "", t("Monitor de XpaceOS", "XpaceOS monitor")));
  const busca = el("input", "xc-buscar"); busca.type = "search"; busca.dataset.xc = "buscar";
  busca.placeholder = t("Buscar dispositivos…", "Search devices…");
  busca.setAttribute("aria-label", t("Buscar dispositivos", "Search devices"));
  const filtroTipo = el("select"); filtroTipo.dataset.xc = "filtro-tipo"; filtroTipo.setAttribute("aria-label", t("Filtrar por tipo", "Filter by type"));
  const filtroEstado = el("select"); filtroEstado.dataset.xc = "filtro-estado"; filtroEstado.setAttribute("aria-label", t("Filtrar por estado", "Filter by status"));
  function opciones(select, lista, valor) {
    select.replaceChildren(...lista.map(([v, n]) => { const o = el("option", "", n); o.value = v; return o; }));
    select.value = valor;
  }
  opciones(filtroEstado, [["", t("Todos los estados", "All statuses")], ["online", "Online"], ["offline", "Offline"], ["desconocido", t("Sin datos", "No data")]], "");
  const filtros = el("div", "xc-fila"); filtros.append(busca, filtroTipo, filtroEstado, actualizar);
  busca.oninput = () => { S.busca = busca.value; pintarRegistro(); };
  filtroTipo.onchange = () => { S.tipo = filtroTipo.value; pintarRegistro(); };
  filtroEstado.onchange = () => { S.conexion = filtroEstado.value; pintarRegistro(); };
  const grid = el("div", "xc-grid"); grid.dataset.xc = "registro";

  const anadir = boton(t("Añadir seleccionado →", "Add selected →"), () => {
    if (S.registroSel) anadirDispositivo(S.registroSel);
  }, "anadir");
  const cuenta = el("span");
  const pieIzq = el("div", "xc-fila"); pieIzq.append(anadir, cuenta);
  izq.append(filtros, grid, pieIzq, el("p", "xc-ayuda", t("Arrastra un dispositivo al monitor, pulsa Añadir o selecciona uno y haz clic en el monitor.", "Drag a device onto the monitor, click Add, or select one and click the monitor.")));

  const marco = el("div", "xc-marco");
  const monitorCab = el("div", "xc-monitor-cab");
  const titulo = el("span"), resumen = el("span");
  monitorCab.append(titulo, resumen);
  const lienzo = el("div", "xc-lienzo"); lienzo.dataset.xc = "lienzo";
  lienzo.setAttribute("aria-label", t("Monitor de XpaceOS", "XpaceOS monitor"));
  marco.append(monitorCab, lienzo);
  const instrucciones = boton(t("Instrucciones…", "Instructions…"), (ev) => {
    if (!S.sel) return;
    const card = [...lienzo.querySelectorAll(".xc-tarjeta")].find((x) => x.dataset.xcDispositivo === S.sel);
    menu(S.sel, card || instrucciones, { clientX: ev.clientX, clientY: ev.clientY });
  }, "instrucciones");
  const quitar = boton(t("Quitar del Xpacio", "Remove from Xpacio"), () => { if (S.sel) retirar(S.sel); }, "quitar");
  const seleccion = el("span");
  const pieDer = el("div", "xc-fila"); pieDer.append(instrucciones, quitar, seleccion);
  der.append(marco, pieDer, el("p", "xc-ayuda", t("Arrastra los dispositivos del monitor para moverlos. Clic derecho: instrucciones.", "Drag devices on the monitor to move them. Right-click: instructions.")));
  principal.append(izq, der);
  if (demo) root.append(el("div", "xc-inline", t("Demo: guardado e instrucciones simulados.", "Demo: simulated saving and instructions.")));
  if (demo) root.firstChild.style.background = "#fffbe0";
  root.append(cab, inline, principal, aviso);

  function disponiblesFiltros() {
    const ts = tipos();
    const usados = [...new Set(S.dispositivos.map((d) => d.tipo))].sort((a, b) => (ts[a] || a).localeCompare(ts[b] || b));
    opciones(filtroTipo, [["", t("Todos los tipos", "All types")], ...usados.map((k) => [k, ts[k] || k])], S.tipo);
  }
  function indicador(d) { return el("span", "xc-estado " + (d?.estado || "desconocido"), estado(d)); }
  function situar() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    for (const card of lienzo.querySelectorAll(".xc-tarjeta")) {
      const e = S.elementos.find((x) => x.dispositivo === card.dataset.xcDispositivo);
      if (!e) continue;
      card.style.left = Math.max(0, Math.min(w - card.offsetWidth, e.x * w - card.offsetWidth / 2)) + "px";
      card.style.top = Math.max(0, Math.min(h - card.offsetHeight, e.y * h - card.offsetHeight / 2)) + "px";
    }
  }
  function pintarRegistro() {
    if (S.arrastre) return;
    const ts = tipos(), q = normalizar(S.busca).trim().split(/\s+/).filter(Boolean);
    const filas = S.dispositivos.filter((d) => (!S.tipo || d.tipo === S.tipo) && (!S.conexion || d.estado === S.conexion) &&
      q.every((w) => normalizar([d.nombre, ts[d.tipo], d.ubicacion, d.id.split(":")[0], estado(d)].join(" ")).includes(w)));
    const top = grid.scrollTop, left = grid.scrollLeft;
    tabla(grid, [
      { titulo: t("Dispositivo", "Device"), ancho: cuerpo.clientWidth && cuerpo.clientWidth < 820 ? 132 : 180 },
      { titulo: t("Estado", "Status"), ancho: cuerpo.clientWidth && cuerpo.clientWidth < 820 ? 72 : 83 },
      { titulo: t("Acción", "Action"), ancho: 72 },
      { titulo: t("Tipo", "Type"), ancho: 110 },
      { titulo: t("Última señal", "Last signal"), ancho: 100 },
      { titulo: t("Ubicación", "Location"), ancho: 100 },
    ], filas.map((d) => {
      const puesto = S.elementos.some((e) => e.dispositivo === d.id);
      const b = boton(puesto ? t("Añadido", "Added") : t("Añadir", "Add"), (ev) => { ev.stopPropagation(); anadirDispositivo(d.id); }, "anadir-fila");
      b.classList.add("xc-add"); b.disabled = puesto;
      b.style.cssText = "width:100%;min-width:0;max-width:100%;margin:0;padding:0 2px;box-sizing:border-box;";
      b.setAttribute("aria-label", (puesto ? t("Añadido: ", "Added: ") : t("Añadir ", "Add ")) + d.nombre);
      return { d, celdas: [d.nombre, { nodo: indicador(d), texto: estado(d), orden: d.estado }, { nodo: b, texto: b.textContent, orden: puesto ? 1 : 0 },
        ts[d.tipo] || d.tipo, { texto: hora(d.ultimaSenal), orden: String(d.ultimaSenal || 0).padStart(15, "0") }, d.ubicacion || "—"] };
    }), { nombre: t("Dispositivos registrados", "Registered devices"), fila(tr, fila) {
      const d = fila.d;
      tr.dataset.xcDispositivo = d.id;
      tr.tabIndex = 0;
      tr.draggable = false;
      tr.classList.toggle("sel", S.registroSel === d.id);
      tr.onclick = () => seleccionarRegistro(d.id);
      tr.onkeydown = (ev) => {
        if (ev.target !== tr) return;
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); seleccionarRegistro(d.id); }
      };
      tr.addEventListener("dragstart", (ev) => {
        ev.dataTransfer.setData(MIME, d.id); ev.dataTransfer.setData("text/plain", d.id);
        ev.dataTransfer.effectAllowed = "copy";
        cancelarPuntero();
      });
      iniciarPuntero(tr, d.id, false);
    } });
    grid.scrollTop = top; grid.scrollLeft = left;
    leyenda.textContent = t("Dispositivos registrados en la plataforma", "Devices registered in the platform") + " (" + S.dispositivos.length + ")";
    cuenta.textContent = filas.length + t(" mostrados", " shown") + (S.degradado ? t(" · Algunas fuentes no responden", " · Some sources are not responding") : "");
    anadir.disabled = !S.registroSel || S.elementos.some((e) => e.dispositivo === S.registroSel);
  }
  function marcar() {
    for (const tr of grid.querySelectorAll("tr[data-xc-dispositivo]")) tr.classList.toggle("sel", tr.dataset.xcDispositivo === S.registroSel);
    for (const c of lienzo.querySelectorAll(".xc-tarjeta")) c.classList.toggle("sel", c.dataset.xcDispositivo === S.sel);
    anadir.disabled = !S.registroSel || S.elementos.some((e) => e.dispositivo === S.registroSel);
    instrucciones.disabled = quitar.disabled = !S.sel;
    const id = S.sel || S.registroSel, d = id && disp(id);
    seleccion.textContent = id ? (d?.nombre || id) + " · " + estado(d) : "";
  }
  function seleccionarRegistro(id) {
    S.registroSel = id;
    S.sel = S.elementos.some((e) => e.dispositivo === id) ? id : null;
    marcar();
  }
  function anadirDispositivo(id, punto) {
    if (!S.cargado || !disp(id)) return;
    if (S.elementos.length >= 60 && !S.elementos.some((e) => e.dispositivo === id)) { decir(t("Máximo 60 dispositivos por Xpacio.", "Maximum 60 devices per Xpacio.")); return; }
    if (!punto && !S.elementos.some((e) => e.dispositivo === id)) punto = puntoLibre();
    S.elementos = colocarCustom(S.elementos, id, punto);
    S.sel = id; S.registroSel = null;
    pintarLienzo(); pintarRegistro(); pintarSucio();
  }
  function puntoLibre() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return undefined;
    const compacto = root.clientWidth >= 500 && root.clientWidth <= 820;
    const cw = compacto ? 108 : 124, ch = compacto ? 54 : 80;
    const cols = Math.max(1, Math.min(5, Math.floor(w / (cw + 4))));
    const filas = Math.max(1, Math.floor(h / (ch + 4)));
    const ocupados = [...lienzo.querySelectorAll(".xc-tarjeta")].map((c) => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }));
    let mejor = null, minimo = Infinity;
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      const x = (c + .5) / cols, y = (f + .5) / filas;
      const l = Math.max(0, Math.min(w - cw, x * w - cw / 2)), top = Math.max(0, Math.min(h - ch, y * h - ch / 2));
      const area = ocupados.reduce((n, o) => n + Math.max(0, Math.min(l + cw, o.x + o.w) - Math.max(l, o.x)) *
        Math.max(0, Math.min(top + ch, o.y + o.h) - Math.max(top, o.y)), 0);
      if (area === 0) return { x, y };
      if (area < minimo) { minimo = area; mejor = { x, y }; }
    }
    return mejor || undefined;
  }
  function retirar(id) {
    S.elementos = S.elementos.filter((e) => e.dispositivo !== id);
    if (S.sel === id) S.sel = null;
    cerrarMenuCustom();
    pintarLienzo(); pintarRegistro(); pintarSucio();
  }
  function pintarTitulo() {
    titulo.textContent = S.nombre.trim() || t("Nuevo Xpacio Custom", "New Custom Xpacio");
    resumen.textContent = S.elementos.length + t(" dispositivos", " devices");
  }
  function pintarLienzo() {
    lienzo.replaceChildren();
    for (const e of S.elementos) {
      const id = e.dispositivo, d = disp(id);
      const card = el("div", "xc-tarjeta");
      card.dataset.xcDispositivo = id; card.tabIndex = 0; card.setAttribute("role", "group");
      card.setAttribute("aria-label", (d?.nombre || id) + " · " + estado(d));
      const x = boton("×", (ev) => { ev.stopPropagation(); retirar(id); }, "quitar-tarjeta");
      x.className = "xc-quitar"; x.setAttribute("aria-label", t("Quitar ", "Remove ") + (d?.nombre || id)); x.title = t("Quitar del Xpacio", "Remove from Xpacio");
      card.append(x, el("span", "xc-icono", iconos[d?.tipo] || "📟"), el("b", "", d?.nombre || id), indicador(d));
      card.onclick = () => { S.sel = id; S.registroSel = null; marcar(); };
      card.oncontextmenu = (ev) => { ev.preventDefault(); ev.stopPropagation(); S.sel = id; S.registroSel = null; marcar(); menu(id, card, ev); };
      card.onkeydown = (ev) => {
        if (ev.target !== card) return;
        if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); retirar(id); }
        else if (ev.key.startsWith("Arrow")) {
          ev.preventDefault();
          const actual = S.elementos.find((a) => a.dispositivo === id);
          const dx = ev.key === "ArrowLeft" ? -.03 : ev.key === "ArrowRight" ? .03 : 0;
          const dy = ev.key === "ArrowUp" ? -.03 : ev.key === "ArrowDown" ? .03 : 0;
          S.elementos = colocarCustom(S.elementos, id, { x: actual.x + dx, y: actual.y + dy });
          situar(); pintarSucio();
        } else if (ev.key === "Enter") { ev.preventDefault(); S.sel = id; marcar(); menu(id, card, {}); }
      };
      iniciarPuntero(card, id, true);
      lienzo.append(card);
    }
    if (!S.elementos.length) lienzo.append(el("div", "xc-vacio", t("Arrastra aquí dispositivos registrados o usa el botón Añadir.", "Drag registered devices here or use the Add button.")));
    pintarTitulo(); situar(); marcar();
  }
  function pintarGuardados() {
    opciones(guardados, [["", t("— Nuevo Xpacio —", "— New Xpacio —")], ...S.xpacios.map((x) => [x.id, x.nombre])], S.id || "");
    borrar.disabled = !S.id;
    for (const b of [guardar, guardarComo, nuevo]) b.disabled = !S.cargado;
  }
  function pintarSelector() {
    if (demo) {
      opciones(selector, [["custom", "Custom"]], "custom"); selector.disabled = true;
    } else {
      opciones(selector, (ctx.lista || []).map((x) => [x.id, x.nombre]), "custom");
    }
  }
  function pintar() {
    pintarSelector(); pintarGuardados(); pintarRegistro(); pintarLienzo(); pintarSucio();
    nombre.value = S.nombre;
  }

  let suprimirClick = false;
  function dentro(ev) {
    const r = lienzo.getBoundingClientRect();
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  }
  function cancelarPuntero() { S.arrastre?.cancelar(); }
  function iniciarPuntero(nodo, id, moverNodo) {
    nodo.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || ev.target.closest?.("button") || !S.cargado) return;
      cancelarPuntero();
      const sx = ev.clientX, sy = ev.clientY;
      const inicio = S.elementos.find((e) => e.dispositivo === id);
      let activo = false, fantasma = null;
      const fin = (cancelado, e) => {
        document.removeEventListener("pointermove", move, true);
        document.removeEventListener("pointerup", up, true);
        document.removeEventListener("pointercancel", cancel, true);
        fantasma?.remove(); lienzo.classList.remove("xc-sobre");
        S.arrastre = null;
        if (activo) {
          suprimirClick = true;
          setTimeout(() => { suprimirClick = false; }, 0);
          if (!cancelado && e) {
            if (moverNodo && inicio) {
              const r = lienzo.getBoundingClientRect();
              S.elementos = colocarCustom(S.elementos, id, { x: inicio.x + (r.width ? (e.clientX - sx) / r.width : 0), y: inicio.y + (r.height ? (e.clientY - sy) / r.height : 0) });
              S.sel = id; S.registroSel = null;
              pintarLienzo(); pintarSucio();
              return;
            }
            if (!moverNodo && dentro(e)) { anadirDispositivo(id, puntoCustom(lienzo.getBoundingClientRect(), e.clientX, e.clientY)); return; }
          }
          pintarRegistro(); pintarLienzo();
        }
      };
      const move = (e) => {
        if (e.pointerId !== ev.pointerId) return;
        if (!activo && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
        if (!activo) {
          activo = true;
          if (!moverNodo) {
            nodo.draggable = false;
            fantasma = el("div", "xc-tarjeta xc-fantasma", disp(id)?.nombre || id);
            document.body.append(fantasma);
          }
        }
        e.preventDefault();
        if (fantasma) { fantasma.style.left = (e.clientX + 8) + "px"; fantasma.style.top = (e.clientY + 8) + "px"; }
        else if (inicio) {
          const r = lienzo.getBoundingClientRect();
          const escala = lienzo.clientWidth ? r.width / lienzo.clientWidth : 1;
          nodo.style.transform = `translate(${(e.clientX - sx) / escala}px,${(e.clientY - sy) / escala}px)`;
          nodo.style.zIndex = "5";
        }
        lienzo.classList.toggle("xc-sobre", dentro(e));
      };
      const up = (e) => { if (e.pointerId === ev.pointerId) { fin(false, e); } };
      const cancel = (e) => { if (e.pointerId === ev.pointerId) { fin(true); } };
      S.arrastre = { cancelar() { fin(true); } };
      document.addEventListener("pointermove", move, true);
      document.addEventListener("pointerup", up, true);
      document.addEventListener("pointercancel", cancel, true);
    });
  }
  root.addEventListener("click", (ev) => {
    if (suprimirClick) { ev.preventDefault(); ev.stopPropagation(); suprimirClick = false; }
  }, true);
  lienzo.addEventListener("click", (ev) => {
    if (ev.target !== lienzo || !S.registroSel) return;
    anadirDispositivo(S.registroSel, puntoCustom(lienzo.getBoundingClientRect(), ev.clientX, ev.clientY));
  });
  lienzo.addEventListener("dragover", (ev) => {
    if ([...(ev.dataTransfer?.types || [])].includes(MIME)) { ev.preventDefault(); ev.dataTransfer.dropEffect = "copy"; lienzo.classList.add("xc-sobre"); }
  });
  lienzo.addEventListener("dragleave", () => lienzo.classList.remove("xc-sobre"));
  lienzo.addEventListener("drop", (ev) => {
    ev.preventDefault(); ev.stopPropagation(); lienzo.classList.remove("xc-sobre");
    const id = ev.dataTransfer?.getData(MIME);
    if (id) anadirDispositivo(id, puntoCustom(lienzo.getBoundingClientRect(), ev.clientX, ev.clientY));
  });
  root.addEventListener("keydown", (ev) => {
    if (!ev.ctrlKey && !ev.metaKey && ev.target.matches?.("input,textarea,select,[data-xc-dispositivo]")) ev.stopPropagation();
  });
  root.addEventListener("contextmenu", (ev) => ev.stopPropagation());

  function mensajeDemo() { return t("Simulación: no se ha enviado nada al dispositivo.", "Simulation: nothing was sent to the device."); }
  async function enviar(d, accion, extra = {}) {
    if (demo) { cerrarInline(); decir(d.nombre + " · " + mensajeDemo()); return; }
    try {
      await pedir({ op: "orden", dispositivo: d.id, accion, ...extra });
      cerrarInline();
      decir(d.nombre + " · " + t("Instrucción enviada al canal; pendiente de confirmación del dispositivo.", "Instruction sent to the channel; waiting for device confirmation."));
    } catch (e) { decir(e.message); }
  }
  function ficha(d) {
    const datos = [d.nombre, tipos()[d.tipo] || d.tipo, estado(d),
      t("Última señal (Helsinki): ", "Last signal (Helsinki): ") + hora(d.ultimaSenal),
      d.ubicacion, d.contenido].filter(Boolean).join(" · ");
    mostrarInline(el("span", "", datos), boton(t("Cerrar", "Close"), cerrarInline));
  }
  async function elegirContenido(d) {
    if (demo) {
      const sel = el("select"); opciones(sel, [["1", t("Contenido de ejemplo 1", "Sample content 1")], ["2", t("Contenido de ejemplo 2", "Sample content 2")]], "1");
      mostrarInline(el("b", "", d.nombre), sel, boton(t("Simular envío", "Simulate sending"), () => enviar(d, "elegir")), boton(t("Cancelar", "Cancel"), cerrarInline));
      return;
    }
    try {
      const r = await f("/api/win95/mando-iot?equipo=" + encodeURIComponent(d.canal), { credentials: "same-origin", cache: "no-store" });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(t("No se pudo cargar el contenido del dispositivo.", "Could not load the device content."));
      const items = (data.items || []).map((x, i) => ({ ...x, i })).filter((x) => x.elegible);
      if (!items.length) { decir(t("No hay contenido disponible para este dispositivo.", "No content is available for this device.")); return; }
      const sel = el("select"); sel.setAttribute("aria-label", t("Contenido", "Content"));
      opciones(sel, items.map((x) => [String(x.i), x.titulo]), String(items[0].i));
      mostrarInline(el("b", "", d.nombre), sel, boton(t("Enviar", "Send"), () => {
        const x = items.find((y) => String(y.i) === sel.value);
        if (x) enviar(d, "elegir", { indice: x.i, contenido: x.id });
      }), boton(t("Cancelar", "Cancel"), cerrarInline));
    } catch (e) { decir(e.message); }
  }
  function instruccion(d) {
    const etiquetas = {
      next: t("Siguiente contenido", "Next content"), prev: t("Contenido anterior", "Previous content"),
      mute: t("Silenciar", "Mute"), unmute: t("Activar sonido", "Unmute"),
      elegir: t("Reproducir contenido…", "Play content…"), seguir: t("Seguir la programación", "Follow schedule"),
    };
    const caps = d.capacidades.filter((c) => etiquetas[c]);
    if (!caps.length) { ficha(d); return; }
    const sel = el("select"); sel.setAttribute("aria-label", t("Instrucción", "Instruction"));
    opciones(sel, caps.map((c) => [c, etiquetas[c]]), caps[0]);
    const nota = d.estado === "online" ? "" : " · " + estado(d);
    mostrarInline(el("b", "", t("Enviar instrucción a ", "Send instruction to ") + d.nombre + nota), sel,
      boton(demo ? t("Simular envío", "Simulate sending") : t("Enviar", "Send"), () => sel.value === "elegir" ? elegirContenido(d) : enviar(d, sel.value), "enviar"),
      boton(t("Cancelar", "Cancel"), cerrarInline));
  }
  function menu(id, origen, ev) {
    const d = disp(id);
    if (!d) { decir(t("Este dispositivo ya no aparece en el registro.", "This device no longer appears in the registry.")); return; }
    const p = d.control === "foldphones" ? fpDispositivo(d.canal) : null;
    let items = [];
    if (p) items = opcionesFoldPhones({ xpace: "foldphones" }, { id: p.id, gemelo: p.gemelo }).map((x, i) => i === 0 ? { ...x, separadorAntes: false } : x);
    else {
      const caps = d.capacidades || [];
      if (caps.some((c) => ["next", "prev", "mute", "unmute", "elegir", "seguir"].includes(c))) {
        items.push({ accion: "instruccion", etiqueta: t("Enviar instrucción…", "Send instruction…") });
        for (const [c, es, en] of [["elegir", "Reproducir contenido…", "Play content…"], ["next", "Siguiente contenido", "Next content"], ["prev", "Contenido anterior", "Previous content"],
          ["mute", "Silenciar", "Mute"], ["unmute", "Activar sonido", "Unmute"], ["seguir", "Seguir la programación", "Follow schedule"]])
          if (caps.includes(c)) items.push({ accion: c, etiqueta: t(es, en) });
      } else if (caps.includes("energia")) {
        items.push({ accion: "energia", etiqueta: t("Abrir Dispositivos AdmiraNeXT…", "Open AdmiraNeXT Devices…") });
      } else {
        items.push({ accion: "no", etiqueta: t("Instrucciones no disponibles para este dispositivo", "Instructions unavailable for this device"), deshabilitado: true });
      }
      items.push({ accion: "ficha", etiqueta: t("Ver ficha", "View details"), separadorAntes: true });
    }
    items.unshift({ accion: "estado", etiqueta: d.nombre + " · " + estado(d), deshabilitado: true });
    items[1] = { ...items[1], separadorAntes: true };
    items.push({ accion: "quitar", etiqueta: t("Quitar del Xpacio", "Remove from Xpacio"), separadorAntes: true });
    abrirMenuCustom(cuerpo, { id: d.id, nombre: d.nombre }, origen, ev, items, async (item) => {
      try {
        if (item.accion === "quitar") { retirar(id); return; }
        if (p) {
          if (demo) {
            const campo = el("input"); campo.maxLength = 300; campo.setAttribute("aria-label", item.etiqueta);
            campo.value = item.fp === "instruccion" ? "" : item.etiqueta;
            mostrarInline(el("b", "", item.etiqueta + " · " + d.nombre), campo,
              boton(t("Simular envío", "Simulate sending"), () => {
                if (!campo.value.trim()) { campo.focus(); return; }
                cerrarInline(); decir(d.nombre + " · " + campo.value.trim() + " · " + mensajeDemo());
              }, "enviar"), boton(t("Cancelar", "Cancel"), cerrarInline));
            return;
          }
          const a = item.fp, contexto = { ...ctx, fetch: ctx.fetch || fetch };
          if (["lanzar_sincro", "lanzar_extendido", "lanzar_random", "matar_tv"].includes(a)) {
            await enviarOrdenFoldPhones(p, a, ctx.fetch || fetch);
            decir(d.nombre + " · " + t("Instrucción registrada en FoldPhones.", "Instruction recorded in FoldPhones."));
          } else if (a === "asociar") await asociarFoldPhones(p);
          else if (a === "ficha") await abrirFichaFoldPhones(cuerpo, contexto, p.id);
          else if (a === "remotar") abrirRemotarFoldPhones(cuerpo, contexto, p.id);
          else await abrirInstruccionFoldPhones(cuerpo, contexto, p.id, a);
          return;
        }
        if (item.accion === "instruccion") instruccion(d);
        else if (item.accion === "ficha") ficha(d);
        else if (item.accion === "elegir") await elegirContenido(d);
        else if (item.accion === "energia") {
          if (demo) decir(d.nombre + " · " + mensajeDemo());
          else if (ctx.abrirTelemetria) ctx.abrirTelemetria([d.id.split(":")[1]]);
          else ctx.abrirEnergia?.();
        } else await enviar(d, item.accion);
      } catch (e) { decir(e.message); }
    });
  }

  async function consultar(manual = false) {
    if (S.consulta) return S.consulta;
    S.consulta = (async () => {
      try {
        const d = await pedir(null, manual ? "?actualizar=1" : "");
        S.dispositivos = d.dispositivos || [];
        S.degradado = (d.fuentes || []).some((x) => x.estado === "degraded");
        if (!S.cargado) {
          S.revision = demo ? 0 : d.revision;
          S.xpacios = demo ? [] : d.xpacios || [];
          S.cargado = true;
          cargar(S.xpacios[0] || null);
          if (demo) {
            S.nombre = t("Mi primer Xpacio", "My first Xpacio");
            // Un representante de cada tipo registrado, sin inventar dispositivos.
            const vistos = new Set();
            for (const tipo of ["ordenador", "movil", "player", "taza"]) {
              const x = (tipo === "movil" ? S.dispositivos.find((y) => y.id === "iot:iphone-duo-fisico") : null) || S.dispositivos.find((y) => y.tipo === tipo);
              if (x && !vistos.has(x.id)) { vistos.add(x.id); S.elementos = colocarCustom(S.elementos, x.id); }
            }
            S.elementos = S.elementos.map((e, i) => ({ ...e, x: i % 2 ? .74 : .26, y: i < 2 ? .26 : .74 }));
            S.base = firma();
          }
          disponiblesFiltros(); pintar();
          decir("");
        } else {
          disponiblesFiltros();
          if (!S.arrastre) {
            pintarRegistro(); pintarLienzo();
          } 
          if (!demo && !S.ocupado && d.revision > S.revision && !S.arrastre) {
            if (!hayCambios() && inline.hidden) {
              S.revision = d.revision; S.xpacios = d.xpacios;
              cargar(S.xpacios.find((x) => x.id === S.id) || null);
              pintar();
            } else {
              decir(t("Hay cambios guardados desde otra ventana. Al guardar podrás recargarlos o conservar una copia.", "Changes were saved from another window. When saving, you can reload them or keep a copy."));
            }
          }
          if (manual) decir(t("Estado de los dispositivos actualizado.", "Device status updated."));
        }
      } catch (e) {
        if (e.status === 401 || e.status === 403) {
          S.dispositivos = []; S.cargado = false; S.xpacios = []; cargar(null); pintar();
        } else if (S.cargado) {
          S.dispositivos = S.dispositivos.map((d) => ({ ...d, estado: "desconocido" }));
          if (!S.arrastre) { pintarRegistro(); pintarLienzo(); }
        }
        decir(e.message || t("No se pudo cargar el editor Custom.", "Could not load the Custom editor."));
      }
    })().finally(() => { S.consulta = null; });
    return S.consulta;
  }

  let timer = null;
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => situar()) : null;
  observer?.observe(lienzo);
  function iniciar() {
    if (!timer) timer = setInterval(() => { if (root.isConnected && !document.hidden) consultar(false); }, 30000);
  }
  S.base = firma();
  pintar();
  decir(t("Cargando dispositivos registrados…", "Loading registered devices…"));
  consultar();
  iniciar();
  return {
    root,
    actualizar(c, nuevoCtx) {
      cuerpo = c; ctx = nuevoCtx || ctx;
      pintarSelector(); situar(); iniciar();
    },
    parar() {
      clearInterval(timer); timer = null;
      cancelarPuntero(); cerrarMenuCustom();
    },
    destruir() { this.parar(); observer?.disconnect(); root.remove(); },
    get cargado() { return S.cargado; },
    consultar,
  };
}

let actual = null;
export function montarCustom(cuerpo, ctx) {
  if (!actual) actual = crearEditor(cuerpo, ctx, false);
  const root = actual.root;
  const foco = root.contains(document.activeElement) ? document.activeElement : null;
  const inicio = foco && typeof foco.selectionStart === "number" ? foco.selectionStart : null;
  const fin = foco && typeof foco.selectionEnd === "number" ? foco.selectionEnd : null;
  cuerpo.classList?.toggle("xo-planeta-vista", false);
  cuerpo._xoCtxModo = ctx;
  if (cuerpo.children.length !== 1 || cuerpo.firstElementChild !== root) cuerpo.replaceChildren(root);
  actual.actualizar(cuerpo, ctx);
  if (foco && document.activeElement !== foco) {
    foco.focus({ preventScroll: true });
    if (inicio !== null) try { foco.setSelectionRange(inicio, fin); } catch {}
  }
  return root;
}
export function soltarCustom(cerrar = false) {
  if (!actual) return;
  actual.parar();
  if (cerrar) {
    // Al cerrar la ventana se descarta la vista en memoria; lo guardado permanece en la cuenta.
    actual.destruir();
    actual = null;
  }
}

let demoActual = null;
export function abrirDemoCustom(abrirReal) {
  demoActual?.cerrar();
  estilo();
  const host = document.getElementById("desk") || document.getElementById("stage") || document.body;
  const win = el("div", "win xc-demo");
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", t("Xpacio Custom IoT", "Custom IoT Xpacio"));
  const W = host.clientWidth || innerWidth, H = host.clientHeight || innerHeight;
  const w = Math.min(1150, W - 12), h = Math.min(745, H - 40);
  Object.assign(win.style, { width: w + "px", height: h + "px", left: Math.max(4, Math.round((W - w) / 2)) + "px", top: Math.max(4, Math.round((H - h) / 2)) + "px" });
  const tb = el("div", "tb");
  const x = el("span", "x gap", "×"); x.setAttribute("role", "button"); x.tabIndex = 0; x.setAttribute("aria-label", t("Cerrar", "Close"));
  tb.append(el("span", "t", t("Xpacio Custom IoT · Demo", "Custom IoT Xpacio · Demo")), x);
  win.append(tb); host.append(win);
  const editor = crearEditor(win, { fetch: (...a) => fetch(...a) }, true);
  win.append(editor.root);
  const real = boton(t("Abrir editor Custom", "Open Custom editor"), () => { cerrar(); abrirReal?.(); }, "abrir-real");
  const barra = editor.root.querySelector(".xc-inline");
  barra.append(real);
  function cerrar() {
    editor.destruir(); win.remove();
    if (demoActual?.win === win) demoActual = null;
  }
  x.onclick = cerrar;
  x.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") cerrar(); };
  win.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } });
  win.addEventListener("pointerdown", (e) => e.stopPropagation());
  demoActual = { win, cerrar };
  return demoActual;
}
