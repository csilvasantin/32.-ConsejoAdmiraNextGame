/* /assets/consejeros-estado.js — une lo que dice la ficha de cada consejero (/api/consejeros/estado) con su tarjeta de la
 * flota (/api/flota/trabajando) para la página /consejeros. Carlos, 5-dic-2026 12:42. Puro: sin DOM ni red.
 * Solo datos reales: lo que falta queda en null y la página escribe «sin dato». */
(function (root, factory) {
  var api = factory();
  root.ConsejerosEstado = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }

  /** «hace 7 min» / «hace 3 h» / «hace 2 días»; null si no hay dato. */
  function edad(seg) {
    if (seg == null || !isFinite(seg) || seg < 0) return null;
    if (seg < 90) return "hace " + Math.max(1, Math.round(seg)) + " s";
    if (seg < 5400) return "hace " + Math.round(seg / 60) + " min";
    if (seg < 36 * 3600) return "hace " + Math.round(seg / 3600) + " h";
    var d = Math.round(seg / 86400);
    return "hace " + d + (d === 1 ? " día" : " días");
  }

  /** «05/12 12:33» en hora de Madrid; null si no hay dato. */
  function fecha(ts) {
    if (!ts) return null;
    try {
      return new Date(ts * 1000).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return null; }
  }

  function tarjetaDe(tarjetas, persona) {
    var k = norm(persona), ts = tarjetas || [];
    for (var i = 0; i < ts.length; i++) if (ts[i] && norm(ts[i].agente) === k) return ts[i];
    return null;
  }

  /** Vista de un consejero: ficha de la API + tarjeta de la flota (cualquiera de las dos puede faltar). */
  function vista(ficha, tarjeta, ahoraS) {
    var f = ficha || {}, t = tarjeta || null;
    var ahora = f.ahora || null, ultimoDecl = f.ultimo || null, ab = f.abiertos || null;
    var ts = [];
    if (f.latido && f.latido.ts) ts.push(f.latido.ts);
    if (t && t.haceS != null && ahoraS) ts.push(ahoraS - t.haceS);
    var ultimo = ts.length ? Math.max.apply(null, ts) : null;
    var otras = [];
    if (t && Array.isArray(t.appMaquinas)) t.appMaquinas.forEach(function (m) { if (m && m.corta) otras.push(m.corta); });
    // «Ahora» solo existe si el consejero declaró una tarea hace < 30 min (lo decide la API); aquí solo se pinta.
    var viva = !!ahora;
    return {
      persona: f.persona || (t && t.agente) || "", nombre: f.nombre || "", rol: f.rol || "", proyecto: f.proyecto || "",
      ahora: ahora, ultimo: ultimoDecl, captura: f.captura || null, luz: viva ? "verde" : "gris",
      maquina: (t && t.maquina) || null,
      appsAbiertas: otras,
      ultimoLatido: ultimo, ultimoLatidoEdad: ultimo && ahoraS ? edad(ahoraS - ultimo) : null,
      abiertos: ab ? ab.total : (t && t.abiertos != null ? t.abiertos : null),
      bloqueados: ab ? ab.bloqueados : (t && t.bloqueados != null ? t.bloqueados : null),
      abiertosRecientes: ab && Array.isArray(ab.recientes) ? ab.recientes : [],
      hechasHoy: t && Array.isArray(t.hechasHoy) ? t.hechasHoy.length : null,
      historico: Array.isArray(f.historico) ? f.historico : [],
      conProof: f.con_proof || 0,
    };
  }

  /** Filtra el histórico por texto (título, número, estado, con quién). */
  function filtrar(historico, q) {
    var k = norm(q).trim();
    if (!k) return historico;
    return historico.filter(function (e) {
      return norm([e.titulo, e.etiqueta, e.estado, e.con, e.proyecto, e.dir].join(" ")).indexOf(k) >= 0;
    });
  }

  return { norm: norm, edad: edad, fecha: fecha, tarjetaDe: tarjetaDe, vista: vista, filtrar: filtrar };
});
