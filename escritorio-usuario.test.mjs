// Pruebas de assets/xpaceos/escritorio-usuario.js: rejilla, perfil, migración y sincronía (sin navegador).
// node --test escritorio-usuario.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { sanear } from "./win95-escritorio-lib.mjs";

const codigo = readFileSync(new URL("./assets/xpaceos/escritorio-usuario.js", import.meta.url), "utf8");
const timers = [];
function entorno({ href = "https://www.admira.live/windows95/", guardado = {}, servidor = null, skin = "win95", saved = null } = {}) {
  const store = { ...guardado }, llamadas = [], eventos = {};
  const srv = servidor || { perfil: null, rev: 0, at: 0, status: 200, activo: true, almacen: true };
  const win = {
    location: { href },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    setTimeout: (f) => { const t = { f }; timers.push(t); return t; }, clearTimeout: (t) => { if (t) t.f = null; },
    addEventListener: (n, f) => { eventos[n] = f; },
    XpaceOS: { current: () => skin, saved: () => saved },
    fetch: async (url, init) => {
      llamadas.push({ url, metodo: init.method, cuerpo: init.body, keepalive: !!init.keepalive });
      const resp = (status, j) => ({ status, json: async () => j });
      if (srv.status === 401) return resp(401, { ok: false, error: "sesion" });
      if (init.method === "GET") return resp(srv.status, { ok: srv.status === 200, activo: srv.activo, almacen: srv.almacen, perfil: srv.perfil, rev: srv.rev, at: srv.at });
      const { perfil, errores } = sanear(JSON.parse(init.body).perfil);
      srv.perfil = perfil; srv.rev += 1; srv.at = 5000 + srv.rev;
      return resp(200, { ok: true, rev: srv.rev, at: srv.at, errores });
    },
  };
  win.window = win;
  vm.runInNewContext(codigo, { ...win, window: win, URL, console, Promise, JSON, Date, Math, Object, Array, Number, String }, { filename: "escritorio-usuario.js" });
  return { win, E: win.Win95Escritorio, store, llamadas, srv, eventos };
}
const J = (o) => JSON.stringify(o);
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const gate = (email) => ({ admira_gate: J({ email }) });
const tiendaConPapelera = () => ({ v: 2, items: [{ id: "fld-1", kind: "folder", name: "Proyectos", parent: null, left: 82, top: 130 }], trash: [{ def: { id: "ssaver", kind: "app", app: "ssaver", name: "Protector de pantalla", parent: null, left: 564, top: 192 }, from: null, when: "2026-12-05T18:00:00.000Z" }], hidden: {}, apps: { ssaver: { parent: null, trashed: true } }, seq: 4, leeme: null });

test("rejilla 640×452: 7 columnas de flujo + columna derecha, 7 filas; los iconos de fábrica caen en celdas", () => {
  const { E } = entorno(); const g = E.rejilla(640, 452);
  assert.deepEqual(Array.from(g.cols), [4, 82, 160, 238, 316, 394, 472, 564]);
  assert.deepEqual(Array.from(g.rows), [6, 68, 130, 192, 254, 316, 378]);
  assert.equal(g.right, 564); assert.equal(g.lastTop, 378);
  for (const [l, t] of [[4, 6], [4, 68], [82, 192], [564, 6], [564, 192], [564, 378], [160, 6]]) assert.ok(g.cols.includes(l) && g.rows.includes(t), l + "," + t);
});

test("rejilla Extended y móvil: celdas dentro del escritorio, sin solapes entre columnas", () => {
  const { E } = entorno();
  for (const [w, h] of [[1440, 872], [390, 780], [800, 600], [200, 150]]) {
    const g = E.rejilla(w, h);
    for (let i = 1; i < g.cols.length; i++) assert.ok(g.cols[i] - g.cols[i - 1] >= 72, w + " col " + i);
    assert.ok(g.cols.every((x) => x >= 0 && x + 72 <= Math.max(w, 72) + 0), w + " dentro");
    assert.ok(g.rows.every((y) => y + 48 <= Math.max(h, 48)), h + " filas dentro");
  }
});

test("snap: encaja en la celda más cercana y, si está ocupada, en la libre más próxima (sin solapar)", () => {
  const { E } = entorno(); const g = E.rejilla(640, 452);
  const ocup = [{ left: 4, top: 254 }];
  const p = E.snap(50, 254, ocup, g);
  assert.ok(E.libre(p, ocup), J(p));
  assert.equal(J(p), J({ left: 82, top: 254 }));                 // 50 → la celda de 82 está libre y es la más cercana tras 4 (ocupada)
  assert.equal(J(E.snap(10, 10, [], g)), J({ left: 4, top: 6 }));
  assert.equal(J(E.snap(900, 900, [], g)), J({ left: 564, top: 378 }));
  const lleno = []; g.cols.forEach((c) => g.rows.forEach((r) => lleno.push({ left: c, top: r })));
  assert.ok(E.snap(100, 100, lleno, g));                        // sin hueco: devuelve celda, no revienta
});

test("primerHueco: por columnas, salta lo ocupado, la columna derecha va la última", () => {
  const { E } = entorno(); const g = E.rejilla(640, 452);
  assert.equal(J(E.primerHueco([], g)), J({ left: 4, top: 6 }));
  assert.equal(J(E.primerHueco([{ left: 4, top: 6 }, { left: 4, top: 68 }], g)), J({ left: 4, top: 130 }));
  const col0 = g.rows.map((r) => ({ left: 4, top: r }));
  assert.equal(J(E.primerHueco(col0, g)), J({ left: 82, top: 6 }));
  const flow = []; g.flow.forEach((c) => g.rows.forEach((r) => flow.push({ left: c, top: r })));
  assert.equal(J(E.primerHueco(flow, g)), J({ left: 564, top: 6 }));
  // también ve un icono suelto fuera de rejilla (legado)
  assert.equal(J(E.primerHueco([{ left: 20, top: 20 }], g)), J({ left: 4, top: 130 }));
});

test("organizar: bordes derechos fijos, resto en columnas sin solapes", () => {
  const { E } = entorno(); const g = E.rejilla(640, 452);
  const ids = ["mypc", "browser", "a", "b", "c", "d", "e", "f", "g", "h", "trash", "inbox"];
  const out = E.organizar(ids.map((id) => ({ id, borde: id === "trash" ? "abajo" : id === "inbox" ? "arriba" : null })), g);
  assert.equal(J(out.trash), J({ left: 564, top: 378 })); assert.equal(J(out.inbox), J({ left: 564, top: 6 }));
  assert.equal(J(out.mypc), J({ left: 4, top: 6 })); assert.equal(J(out.h), J({ left: 82, top: 130 }));
  const lista = Object.keys(out).map((k) => out[k]);
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) assert.ok(!E.choca(lista[i], lista[j]), i + "/" + j);
});

test("construir/separar/migrar: ida y vuelta del formato de localStorage, papelera incluida", () => {
  const { E } = entorno();
  const layout = { v: 4, at: 1, icons: { browser: { left: 4, top: 68, userMoved: false }, "fld-1": { left: 82, top: 130, userMoved: true } }, windows: { note: { left: 1, top: 2, width: 3, height: 4 } }, desk: { w: 640, h: 452, extended: false } };
  const perfil = E.construir(tiendaConPapelera(), layout, "xpaceos");
  assert.equal(perfil.esquema, "admira-win95-escritorio"); assert.equal(perfil.v, 1); assert.equal(perfil.skin, "xpaceos");
  assert.equal(perfil.iconos["fld-1"].movido, true);
  assert.equal(perfil.tienda.trash[0].def.id, "ssaver");
  const s = E.separar(perfil, layout);
  assert.equal(s.tienda.trash.length, 1); assert.equal(s.tienda.apps.ssaver.trashed, true);
  assert.equal(s.layout.icons["fld-1"].userMoved, true); assert.equal(s.layout.v, 4);
  assert.equal(s.layout.windows.note.width, 3);               // las ventanas son del equipo: no viajan pero no se pierden
  assert.equal(J(E.migrar(perfil)), J(perfil));
  assert.equal(E.migrar({ v: 99 }), null); assert.equal(E.migrar(null), null); assert.equal(E.migrar("x"), null);
  const viejo = E.migrar({ store: tiendaConPapelera(), layout });  // formato antiguo suelto
  assert.equal(viejo.v, 1); assert.equal(viejo.tienda.trash.length, 1);
  assert.equal(E.migrar(tiendaConPapelera()).tienda.items.length, 1);
  assert.equal(E.vacioLocal(null, null), true); assert.equal(E.vacioLocal(tiendaConPapelera(), null), false);
});

test("migración: primer arranque con datos locales y servidor vacío → se suben como perfil", async () => {
  const e = entorno({ guardado: { ...gate("csilva@admira.com"), "admira-win95-notepad": J(tiendaConPapelera()) } });
  assert.equal(e.E.arrancar(), true);
  await flush();
  assert.equal(e.llamadas[0].metodo, "GET");
  assert.equal(e.llamadas.filter((c) => c.metodo === "PUT").length, 1);
  assert.equal(e.srv.perfil.tienda.trash[0].def.id, "ssaver");
  assert.equal(JSON.parse(e.store["admira-win95-escritorio-meta.csilva@admira.com"]).rev, 1);
  assert.equal(e.E.estado().estado, "sincronizado");
});

test("el Protector de pantalla en la papelera no vuelve en otro equipo", async () => {
  // equipo 1: el usuario lo tira; la página llama a cambio() y se sube
  const srv = { perfil: null, rev: 0, at: 0, status: 200, activo: true, almacen: true };
  const a = entorno({ guardado: gate("csilva@admira.com"), servidor: srv });
  a.E.arrancar(); await flush();
  a.store["admira-win95-notepad"] = J(tiendaConPapelera()); a.store["vuelta95.icons.csilva@admira.com"] = J({ v: 4, icons: { mypc: { left: 4, top: 6, userMoved: false } }, desk: { w: 640, h: 452 } });
  a.E.cambio(); timers.splice(0).forEach((t) => t.f && t.f()); await flush();
  assert.equal(srv.rev, 1);
  // equipo 2: navegador limpio, mismo usuario
  const b = entorno({ guardado: gate("csilva@admira.com"), servidor: srv });
  let recargado = 0; b.E.enlazar({ recargar: () => { recargado++; } });
  b.E.arrancar(); await flush();
  const tienda = JSON.parse(b.store["admira-win95-notepad"]);
  assert.equal(tienda.trash[0].def.id, "ssaver"); assert.equal(tienda.apps.ssaver.trashed, true);
  assert.equal(recargado, 1);
  assert.equal(JSON.parse(b.store["vuelta95.icons.csilva@admira.com"]).icons.mypc.left, 4);
  assert.equal(b.llamadas.filter((c) => c.metodo === "PUT").length, 0);   // no vuelve a escribir lo que acaba de bajar
  // y en el segundo arranque del mismo equipo no recarga nada
  const c = entorno({ guardado: b.store, servidor: srv }); let rc = 0; c.E.enlazar({ recargar: () => { rc++; } });
  c.E.arrancar(); await flush(); assert.equal(rc, 0);
});

test("restaurar desde la papelera también viaja: el perfil nuevo sustituye al anterior", async () => {
  const srv = { perfil: null, rev: 0, at: 0, status: 200, activo: true, almacen: true };
  const a = entorno({ guardado: { ...gate("csilva@admira.com"), "admira-win95-notepad": J(tiendaConPapelera()) }, servidor: srv });
  a.E.arrancar(); await flush();
  const t = JSON.parse(a.store["admira-win95-notepad"]); t.trash = []; t.apps = {}; a.store["admira-win95-notepad"] = J(t);
  a.E.cambio(); timers.splice(0).forEach((x) => x.f && x.f()); await flush();
  assert.equal(srv.rev, 2); assert.equal(srv.perfil.tienda.trash.length, 0);
});

test("cada usuario con su escritorio en el mismo navegador (sin mezclar papeleras)", () => {
  const e1 = entorno({ guardado: { ...gate("ana@admira.com"), "admira-win95-notepad": J(tiendaConPapelera()), "admira-win95-escritorio-owner": "ana@admira.com" } });
  const store = e1.store; store.admira_gate = J({ email: "luis@admira.com" });
  const e2 = entorno({ guardado: store }); e2.E.arrancar();
  assert.equal(e2.store["admira-win95-notepad"], undefined);                 // Luis no ve la papelera de Ana
  assert.ok(e2.store["admira-win95-notepad-de.ana@admira.com"]);             // la de Ana queda guardada
  assert.equal(e2.store["admira-win95-escritorio-owner"], "luis@admira.com");
  e2.store["admira-win95-notepad"] = J({ v: 2, items: [], trash: [], hidden: { x: 1 }, apps: {} });
  e2.store.admira_gate = J({ email: "ana@admira.com" });
  const e3 = entorno({ guardado: e2.store }); e3.E.arrancar();
  assert.equal(JSON.parse(e3.store["admira-win95-notepad"]).trash[0].def.id, "ssaver");   // Ana recupera lo suyo
  assert.equal(JSON.parse(e3.store["admira-win95-notepad-de.luis@admira.com"]).hidden.x, 1);
});

test("sin sesión (visita) solo local; 401 apaga la sincronía; offline conserva lo pendiente", async () => {
  const v = entorno({}); v.E.arrancar(); await flush();
  assert.equal(v.llamadas.length, 0); assert.equal(v.E.estado().estado, "solo-local");
  const s = entorno({ guardado: gate("csilva@admira.com"), servidor: { status: 401 } }); s.E.arrancar(); await flush();
  assert.equal(s.E.estado().estado, "sin-sesion"); assert.equal(s.E.estado().sync, false);
  const o = entorno({ guardado: gate("csilva@admira.com") });
  o.win.fetch = async () => { throw new Error("offline"); };
  o.E.arrancar(); await flush(); o.E.cambio();
  assert.equal(JSON.parse(o.store["admira-win95-escritorio-meta.csilva@admira.com"]).sucio, true);
  assert.equal(o.E.estado().estado, "sin-conexion");
});

test("cambios locales sin subir ganan al servidor si son más recientes; si no, gana el servidor", async () => {
  const perfil = sanear({ v: 1, tienda: tiendaConPapelera() }).perfil;
  const meta = (o) => ({ "admira-win95-escritorio-meta.csilva@admira.com": J(o) });
  const local = { ...gate("csilva@admira.com"), "admira-win95-notepad": J({ v: 2, items: [], trash: [], hidden: {}, apps: {} }), ...meta({ at: 9000, rev: 1, sucio: true }) };
  const a = entorno({ guardado: local, servidor: { perfil, rev: 2, at: 6000, status: 200, activo: true, almacen: true } });
  a.E.arrancar(); await flush();
  assert.equal(a.llamadas.filter((c) => c.metodo === "PUT").length, 1);       // local más nuevo: se sube
  const b = entorno({ guardado: { ...local, ...meta({ at: 3000, rev: 1, sucio: true }) }, servidor: { perfil, rev: 2, at: 6000, status: 200, activo: true, almacen: true } });
  b.E.arrancar(); await flush();
  assert.equal(b.llamadas.filter((c) => c.metodo === "PUT").length, 0);       // servidor más nuevo: se aplica
  assert.equal(JSON.parse(b.store["admira-win95-notepad"]).trash.length, 1);
  assert.ok(b.store["admira-win95-notepad-respaldo"]);                        // y lo local se guarda como respaldo
});

test("interruptor: ?escritorio=0 apaga (y lo recuerda), ?escritorio=1 lo quita; apagado en servidor también", async () => {
  const off = entorno({ href: "https://www.admira.live/windows95/?escritorio=0", guardado: gate("csilva@admira.com") });
  assert.equal(off.E.arrancar(), false); await flush(); assert.equal(off.llamadas.length, 0); assert.equal(off.E.activo(), false);
  const recuerda = entorno({ guardado: off.store }); assert.equal(recuerda.E.arrancar(), false);
  const on = entorno({ href: "https://www.admira.live/windows95/?escritorio=1", guardado: off.store }); assert.equal(on.E.arrancar(), true);
  const srvOff = entorno({ guardado: gate("csilva@admira.com"), servidor: { perfil: null, rev: 0, at: 0, status: 200, activo: false, almacen: true } });
  srvOff.E.arrancar(); await flush(); assert.equal(srvOff.E.activo(), false);
});

test("cambio() sin activar no escribe nada; pagehide sube con keepalive si hay cambios", async () => {
  const off = entorno({ href: "https://www.admira.live/windows95/?escritorio=0", guardado: gate("csilva@admira.com") });
  off.E.arrancar(); off.E.cambio(); assert.equal(Object.keys(off.store).some((k) => k.indexOf("meta") >= 0), false);
  const e = entorno({ guardado: gate("csilva@admira.com") });
  e.E.enlazar({}); e.E.arrancar(); await flush(); e.E.cambio(); e.eventos.pagehide(); await flush();
  const puts = e.llamadas.filter((c) => c.metodo === "PUT"); assert.equal(puts.length >= 1, true); assert.equal(puts[0].keepalive, true);
});

test("carrera de arranque: lo que la página guarda antes de saber qué hay en el servidor no lo pisa", async () => {
  const perfil = sanear({ v: 1, tienda: tiendaConPapelera() }).perfil;
  const srv = { perfil, rev: 7, at: 7000, status: 200, activo: true, almacen: true };
  const e = entorno({ guardado: gate("csilva@admira.com"), servidor: srv });
  let recargado = 0; e.E.enlazar({ recargar: () => { recargado++; } });
  e.E.arrancar();
  e.E.cambio();                                              // saveNoteDocs() del arranque, antes de que llegue el GET
  assert.equal(e.store["admira-win95-escritorio-meta.csilva@admira.com"], undefined);   // no se marcó como pendiente
  await flush();
  assert.equal(e.llamadas.filter((c) => c.metodo === "PUT").length, 0);                 // y no se subió nada
  assert.equal(srv.rev, 7); assert.equal(recargado, 1);                                  // el servidor manda
  // sin servidor que aplicar (mismo rev): el cambio temprano sí se sube después
  const srv2 = { perfil, rev: 1, at: 7000, status: 200, activo: true, almacen: true };
  const m = entorno({ guardado: { ...gate("csilva@admira.com"), "admira-win95-escritorio-meta.csilva@admira.com": J({ at: 7000, rev: 1, sucio: false }) }, servidor: srv2 });
  m.E.arrancar(); m.E.cambio(); await flush(); timers.splice(0).forEach((t) => t.f && t.f()); await flush();
  assert.equal(m.llamadas.filter((c) => c.metodo === "PUT").length, 1);
});
