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
    // La luz la decide el grupo (luzGrupo / luzTarjeta): no se pinta aquí con la tarea individual.
    return {
      persona: f.persona || (t && t.agente) || "", nombre: f.nombre || "", rol: f.rol || "", proyecto: f.proyecto || "", grupo: f.grupo || "",
      ahora: ahora, ultimo: ultimoDecl, captura: f.captura || null, luz: null,
      maquina: (t && t.maquina) || null,
      appsAbiertas: otras,
      ultimoLatido: ultimo, ultimoLatidoEdad: ultimo && ahoraS ? edad(ahoraS - ultimo) : null,
      abiertos: ab ? ab.total : (t && t.abiertos != null ? t.abiertos : null),
      bloqueados: ab ? ab.bloqueados : (t && t.bloqueados != null ? t.bloqueados : null),
      abiertosRecientes: ab && Array.isArray(ab.recientes) ? ab.recientes : [],
      hoy: f.hoy || null,
      proyectoPrincipal: f.proyecto_principal || null,
      hechasHoy: f.hoy ? f.hoy.x : (t && Array.isArray(t.hechasHoy) ? t.hechasHoy.length : null),
      capturas: f.capturas || null,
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


  /** 30 min: tarea declarada o señal de vida. 15 min: pulso de Grok Bot abierto (la misma ventana que la flota). */
  var FRESCO_S = 30 * 60, APP_FRESCA_S = 15 * 60;
  var PERSONAS_GRUPO = {
    leyendas: ["Jobs", "Wozniak", "Lucas", "Disney"],
    actuales: ["Musk", "Huang", "Murati", "Lasseter"],
  };
  function grupoDe(persona) {
    var p = norm(persona);
    if (/^(jobs|wozniak|lucas|disney)$/.test(p)) return "leyendas";
    if (/^(musk|huang|murati|lasseter)$/.test(p)) return "actuales";
    return null;
  }
  function encargoEnCurso(v, ahoraS) {
    var rec = (v && v.abiertosRecientes) || (v && v.abiertos && Array.isArray(v.abiertos.recientes) ? v.abiertos.recientes : []) || [];
    for (var i = 0; i < rec.length; i++) {
      var e = rec[i];
      if (!e || e.estado !== "en curso") continue;
      if (e.ts && ahoraS && ahoraS - e.ts <= FRESCO_S) return true;
    }
    return false;
  }
  /** Trabajando: tarea declarada hace < 30 min, o un encargo suyo en curso de ese mismo tramo. */
  function trabajando(v, ahoraS) {
    return !!(v && v.ahora) || encargoEnCurso(v, ahoraS);
  }
  /** Señal de vida real de un consejero en los últimos 30 min (latido, declaración, captura o encargo en curso). */
  function senalVida(v, ahoraS) {
    if (!v || !ahoraS) return false;
    if (trabajando(v, ahoraS)) return true;
    if (v.latido && v.latido.ts && ahoraS - v.latido.ts <= FRESCO_S) return true;
    if (v.ultimoLatido && ahoraS - v.ultimoLatido <= FRESCO_S) return true;
    if (v.captura && v.captura.ts && ahoraS - v.captura.ts <= FRESCO_S) return true;
    if (v.ultimo && v.ultimo.ts && ahoraS - v.ultimo.ts <= FRESCO_S) return true;
    return false;
  }
  function appGrokFresca(a) {
    if (!a || !a.maquina) return false;
    if (a.haceS == null || a.haceS === "") return false;
    var n = Number(a.haceS);
    return isFinite(n) && n >= 0 && n <= APP_FRESCA_S;
  }
  /**
   * Grok Bot abierto con ese grupo: pulso fresco de la cuenta del grupo (Leyendas / Coetáneos) o
   * appMaquinas / abiertoApp ya filtrados en las tarjetas de la flota. No se muestran correos.
   */
  function grokBotDelGrupo(flota, grupo) {
    var maq = [], vistos = {};
    function pon(m) {
      var k = norm(m);
      if (!k || vistos[k]) return;
      vistos[k] = true; maq.push(String(m));
    }
    var cuenta = grupo === "actuales" ? "csilvasantin@gmail.com" : "csilva@admira.com";
    ((flota && flota.appsGrokBot) || []).forEach(function (a) {
      if (a && a.cuenta === cuenta && appGrokFresca(a)) pon(a.maquina);
    });
    ((flota && flota.tarjetas) || []).forEach(function (t) {
      if (!t || grupoDe(t.agente) !== grupo) return;
      if (t.abiertoApp || (t.appMaquinas && t.appMaquinas.length)) {
        (t.appMaquinas || []).forEach(function (m) { if (m) pon(m.corta || m.maquina); });
      }
    });
    return maq;
  }
  /**
   * Estado del grupo. Cabecera: verde = en vivo (Grok Bot abierto o señal de vida < 30 min); rojo = apagado.
   * No se inventa un Grok Bot abierto si la flota no lo dice.
   */
  function estadoGrupo(vistas, flota, grupo, ahoraS) {
    var maq = grokBotDelGrupo(flota, grupo);
    var abierto = maq.length > 0;
    var vida = (vistas || []).some(function (v) { return senalVida(v, ahoraS); });
    var enVivo = abierto || vida;
    return {
      grupo: grupo === "actuales" ? "actuales" : "leyendas",
      nombre: grupo === "actuales" ? "Actuales" : "Leyendas",
      enVivo: enVivo,
      abierto: abierto,
      maquinas: maq,
      luz: enVivo ? "verde" : "rojo",
      rotulo: (grupo === "actuales" ? "Actuales" : "Leyendas") + (enVivo ? " · en vivo" : " · apagado"),
    };
  }
  /** Tarjeta: rojo si el grupo está apagado; amarillo si ese consejero trabaja; verde si el grupo está en vivo y él libre. */
  function luzTarjeta(est, v, ahoraS) {
    if (!est || !est.enVivo) return "rojo";
    return trabajando(v, ahoraS) ? "amarillo" : "verde";
  }

  function listaDelModo(hoy, modo) {
    if (!hoy) return [];
    if (modo === "x") return Array.isArray(hoy.finalizadas) ? hoy.finalizadas : [];
    if (modo === "y") return Array.isArray(hoy.encargadas) ? hoy.encargadas : [];
    return [];
  }
  function etiquetaModo(modo) {
    return modo === "x" ? "finalizadas" : modo === "y" ? "encargadas o recibidas" : "";
  }
  /** Estado de navegación del (x/y). Sin modo, la tarjeta se ve como siempre. */
  function estadoNav(hoy, modo, i) {
    var lista = listaDelModo(hoy, modo);
    if (!modo || !lista.length) return { modo: null, i: 0, item: null, pos: null, hayPrev: false, haySig: false, n: 0 };
    var n = lista.length;
    var j = Math.max(0, Math.min(n - 1, Number(i) || 0));
    return {
      modo: modo,
      i: j,
      item: lista[j],
      pos: (j + 1) + " de " + n + " · " + etiquetaModo(modo),
      hayPrev: j > 0,
      haySig: j < n - 1,
      n: n,
    };
  }
  /** Pulsar x, y, prev «(» o sig «)». Si x=0 o y=0, ese lado no entra. Pulsar el lado activo otra vez cancela. */
  function pulsarContador(hoy, modoActual, i, lado) {
    if (lado === "x" || lado === "y") {
      if (!listaDelModo(hoy, lado).length) return estadoNav(hoy, modoActual, i);
      if (modoActual === lado) return estadoNav(hoy, null, 0);
      return estadoNav(hoy, lado, 0);
    }
    if (!modoActual) return estadoNav(hoy, null, 0);
    if (lado === "prev") return estadoNav(hoy, modoActual, (Number(i) || 0) - 1);
    if (lado === "sig") return estadoNav(hoy, modoActual, (Number(i) || 0) + 1);
    return estadoNav(hoy, modoActual, i);
  }

  return { norm: norm, edad: edad, fecha: fecha, tarjetaDe: tarjetaDe, vista: vista, filtrar: filtrar,
    grupoDe: grupoDe, trabajando: trabajando, senalVida: senalVida, grokBotDelGrupo: grokBotDelGrupo,
    estadoGrupo: estadoGrupo, luzTarjeta: luzTarjeta, FRESCO_S: FRESCO_S,
    listaDelModo: listaDelModo, etiquetaModo: etiquetaModo, estadoNav: estadoNav, pulsarContador: pulsarContador };
});
