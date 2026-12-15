// Perfil de escritorio por usuario de Win95 Xperience / XpaceOS (admira.live).
// Lo usa functions/api/win95/escritorio.js (servidor, autoridad) y lo refleja assets/xpaceos/escritorio-usuario.js (navegador).
// Un perfil es JSON: posiciones de iconos, carpetas y su contenido, papelera, apps ocultas, skin. Sin secretos ni credenciales.
//
// {
//   "esquema": "admira-win95-escritorio", "v": 1, "skin": "win95",
//   "escritorio": { "w": 640, "h": 452, "extended": false },
//   "iconos":  { "ssaver": { "left": 564, "top": 192, "movido": true }, ... },
//   "tienda":  { "v": 2, "items": [...], "trash": [...], "hidden": {...}, "apps": {...}, "seq": 12, "leeme": null }
// }
export const ESQUEMA = "admira-win95-escritorio";
export const VERSION = 1;
export const MAX_CUERPO = 524288;          // 512 KB por perfil
export const MAX_ICONOS = 400;
export const MAX_ITEMS = 2000;
export const MAX_PAPELERA = 500;
export const SKINS = ["win95", "generico", "xpaceos", "matrix", "zorin", "xero", "nextstep", "omarchy"];
export const claveKV = (email) => "win95:escritorio:v1:" + String(email || "").trim().toLowerCase();

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const PROHIBIDAS = { "__proto__": 1, "constructor": 1, "prototype": 1 };
const esObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);
const ent = (n, a, b, def) => { n = Math.round(+n); if (!isFinite(n)) return def; return n < a ? a : n > b ? b : n; };
const idOk = (s) => typeof s === "string" && ID.test(s) && !PROHIBIDAS[s];

function saneaItem(t, errores, donde) {
  if (!esObj(t) || !idOk(t.id)) { errores.push(donde + ": elemento sin id válido"); return null; }
  const o = {};
  for (const k of Object.keys(t)) { if (!PROHIBIDAS[k]) o[k] = t[k]; }
  if (typeof o.parent === "string" && !idOk(o.parent)) o.parent = null;
  return o;
}

/** Devuelve { perfil, errores }. perfil es null si la entrada no sirve. No se fía de nada que venga de fuera. */
export function sanear(entrada) {
  const errores = [];
  if (!esObj(entrada)) return { perfil: null, errores: ["el perfil debe ser un objeto"] };
  if (entrada.v != null && +entrada.v > VERSION) return { perfil: null, errores: ["versión de esquema posterior a la soportada"] };
  const p = { esquema: ESQUEMA, v: VERSION };
  p.skin = SKINS.indexOf(entrada.skin) >= 0 ? entrada.skin : "win95";
  const e = esObj(entrada.escritorio) ? entrada.escritorio : {};
  p.escritorio = { w: ent(e.w, 160, 8000, 640), h: ent(e.h, 120, 8000, 452), extended: !!e.extended };
  p.iconos = {};
  const ic = esObj(entrada.iconos) ? entrada.iconos : {};
  let n = 0;
  for (const id of Object.keys(ic)) {
    if (!idOk(id) || !esObj(ic[id])) { errores.push("icono descartado: " + String(id).slice(0, 40)); continue; }
    if (++n > MAX_ICONOS) { errores.push("demasiados iconos"); break; }
    p.iconos[id] = { left: ent(ic[id].left, -64, 8000, 4), top: ent(ic[id].top, -64, 8000, 6), movido: !!ic[id].movido };
  }
  const t = esObj(entrada.tienda) ? entrada.tienda : {};
  const items = [];
  (Array.isArray(t.items) ? t.items : []).slice(0, MAX_ITEMS).forEach((x) => { const s = saneaItem(x, errores, "items"); if (s) items.push(s); });
  const trash = [];
  (Array.isArray(t.trash) ? t.trash : []).slice(0, MAX_PAPELERA).forEach((x) => {
    if (!esObj(x)) { errores.push("papelera: entrada inválida"); return; }
    const def = saneaItem(x.def, errores, "papelera");
    if (!def) return;
    trash.push({ def, from: (typeof x.from === "string" && idOk(x.from)) ? x.from : null, when: typeof x.when === "string" ? x.when.slice(0, 40) : null });
  });
  const hidden = {};
  if (esObj(t.hidden)) Object.keys(t.hidden).slice(0, 600).forEach((k) => { if (idOk(k) && t.hidden[k]) hidden[k] = 1; });
  const apps = {};
  if (esObj(t.apps)) Object.keys(t.apps).slice(0, 200).forEach((k) => {
    const a = t.apps[k];
    if (idOk(k) && esObj(a)) apps[k] = { parent: (typeof a.parent === "string" && idOk(a.parent)) ? a.parent : null, trashed: !!a.trashed };
  });
  p.tienda = { v: 2, items, trash, hidden, apps, seq: ent(t.seq, 0, 1e9, 0), leeme: typeof t.leeme === "string" ? t.leeme.slice(0, 200000) : null };
  if (JSON.stringify(p).length > MAX_CUERPO) return { perfil: null, errores: ["perfil demasiado grande"] };
  return { perfil: p, errores };
}

/** Registro que se guarda en KV: lo único que el cliente no controla es quién (email de la sesión), cuándo y la revisión. */
export function registro(email, perfil, previo, ahora = Date.now()) {
  const rev = previo && Number.isFinite(+previo.rev) ? +previo.rev + 1 : 1;
  return { v: VERSION, email: String(email).toLowerCase(), at: ahora, rev, perfil };
}
