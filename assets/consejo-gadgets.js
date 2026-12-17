/* Gadgets de los consejeros (Carlos, 10-dic-2026): «siempre tienen que estar por defecto los gadgets de los
 * consejeros off (el Tesla de Elon, el Buzz de John, etc.) hasta que lo seleccionamos en el menú oculto que
 * activamos y desactivamos con la H».
 * - El arte de las dos mesas (assets/council-*.jpg) va SIN gadgets. Cada gadget es una capa encima:
 *   · «sprite»: pixel art suelto (lámpara de Pixar, manzana de Apple, Mickey), colocado por su base;
 *   · «parche»: el recorte exacto del arte original con el objeto (Tesla, Buzz…), en % del arte.
 * - Estado en localStorage (admira:consejo-gadgets = JSON con los id encendidos). Una carga limpia: todos OFF.
 * - esTeclaH(e): la H abre/cierra el menú; nunca mientras se escribe ni con Ctrl/⌘/Alt (igual que la H de
 *   Demo Ventiladores en windows95/index.html).
 * Sin DOM aquí salvo lo justo: lo pinta council-globo.js (capa #mesa-atrezo) y el menú assets/consejo-menu-h.js. */
(function (root, factory) {
  var lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  if (root) {
    root.ConsejoGadgets = lib;
    var st = null;
    try { st = root.localStorage || null; } catch (e) { st = null; }
    lib.estado = lib.crearEstado(st);
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var KEY = 'admira:consejo-gadgets';
  var V = '20261210-gadgets';
  var EVENTO = 'consejo-gadgets';
  // Posiciones en % del arte (leyendas 1360×768, coetáneos 1280×720).
  var GADGETS = [
    { id: 'lampara', gen: 'leyendas', persona: 'Steve Jobs', nombre: 'Lámpara de Pixar (Luxo Jr.)', tipo: 'sprite', src: 'assets/atrezo/lampara.png', cx: 19.5, base: 72, alto: 16 },
    { id: 'manzana', gen: 'leyendas', persona: 'Steve Wozniak', nombre: 'Manzana de Apple de colores', tipo: 'sprite', src: 'assets/atrezo/manzana.png', cx: 29.5, base: 60.5, alto: 7 },
    { id: 'mickey', gen: 'leyendas', persona: 'Walt Disney', nombre: 'Mickey Mouse', tipo: 'sprite', src: 'assets/atrezo/mickey.png', cx: 76.5, base: 66.5, alto: 12 },
    { id: 'radio', gen: 'leyendas', persona: 'Dieter Rams', nombre: 'Radio Braun', tipo: 'parche', src: 'assets/gadgets/leyendas-radio.png', x: 61.25, y: 43.88, w: 7.353, h: 10.156 },
    { id: 'sable', gen: 'leyendas', persona: 'George Lucas', nombre: 'Sable de luz', tipo: 'parche', src: 'assets/gadgets/leyendas-sable.png', x: 66.397, y: 69.401, w: 22.059, h: 10.677 },
    { id: 'tesla', gen: 'coetaneos', persona: 'Elon Musk', nombre: 'Tesla Model X', tipo: 'parche', src: 'assets/gadgets/coetaneos-tesla.png', x: 20.547, y: 78.472, w: 8.281, h: 10.833, sinPlacas: true },
    { id: 'dgx', gen: 'coetaneos', persona: 'Jensen Huang', nombre: 'NVIDIA DGX', tipo: 'parche', src: 'assets/gadgets/coetaneos-nvidia.png', x: 28.359, y: 68.194, w: 6.094, h: 7.5, sinPlacas: true },
    { id: 'portatil', gen: 'coetaneos', persona: 'Mira Murati', nombre: 'Portátil', tipo: 'parche', src: 'assets/gadgets/coetaneos-portatil.png', x: 37.422, y: 59.583, w: 6.562, h: 10.417, sinPlacas: true },
    { id: 'ipod', gen: 'coetaneos', persona: 'Jony Ive', nombre: 'iPod e iPhone', tipo: 'parche', src: 'assets/gadgets/coetaneos-ipod.png', x: 59.297, y: 52.222, w: 6.875, h: 11.667 },
    { id: 'buzz', gen: 'coetaneos', persona: 'John Lasseter', nombre: 'Buzz Lightyear', tipo: 'parche', src: 'assets/gadgets/coetaneos-buzz.png', x: 64.922, y: 50.694, w: 10.312, h: 25.278 },
    // Invitado de la cabecera (assets/consejo-cabecera.js): lo pinta la cabecera, aquí solo su interruptor.
    { id: 'ferrariland', gen: 'coetaneos', persona: 'Carlo Bonomi', nombre: 'Maqueta de Ferrari Land', tipo: 'cabecera', sinPlacas: true },
  ];
  var IDS = GADGETS.map(function (g) { return g.id; });

  function porId(id) { for (var i = 0; i < GADGETS.length; i++) if (GADGETS[i].id === id) return GADGETS[i]; return null; }
  function deMesa(gen) { return GADGETS.filter(function (g) { return !gen || g.gen === gen; }); }

  function leer(storage) {
    try {
      var crudo = storage && storage.getItem(KEY);
      if (!crudo) return {};
      var d = JSON.parse(crudo), out = {};
      (Array.isArray(d) ? d : []).forEach(function (id) { if (IDS.indexOf(id) >= 0) out[id] = true; });
      return out;
    } catch (e) { return {}; }
  }
  function crearEstado(storage) {
    var on = leer(storage);
    function guardar() {
      try { if (storage) storage.setItem(KEY, JSON.stringify(IDS.filter(function (id) { return on[id]; }))); } catch (e) {}
    }
    return {
      activo: function (id) { return !!on[id]; },
      set: function (id, v) { if (IDS.indexOf(id) < 0) return false; if (v) on[id] = true; else delete on[id]; guardar(); return !!on[id]; },
      alternar: function (id) { return this.set(id, !on[id]); },
      // todos(true|false[, gen]): enciende o apaga todos (de una mesa o de las dos).
      todos: function (v, gen) { deMesa(gen).forEach(function (g) { if (v) on[g.id] = true; else delete on[g.id]; }); guardar(); },
      algunoDe: function (gen) { return deMesa(gen).some(function (g) { return !!on[g.id]; }); },
      todosDe: function (gen) { var l = deMesa(gen); return l.length > 0 && l.every(function (g) { return !!on[g.id]; }); },
      encendidos: function () { return IDS.filter(function (id) { return on[id]; }); }
    };
  }
  /** Gadgets a pintar en la capa de la mesa (sprites y parches), según el estado y las placas de Coetáneos. */
  function visibles(gen, estado, opciones) {
    var placas = !!(opciones && opciones.placas);
    return deMesa(gen).filter(function (g) {
      if (g.tipo === 'cabecera') return false;
      if (placas && g.sinPlacas) return false;
      return !!(estado && estado.activo(g.id));
    });
  }
  /** La H del menú oculto: sin modificadores y nunca mientras se escribe. */
  function esTeclaH(e) {
    if (!e || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key !== 'h' && e.key !== 'H') return false;
    var t = e.target;
    if (t && t.closest && t.closest('input,textarea,select,[contenteditable],[contenteditable=""],[contenteditable="true"]')) return false;
    if (t && t.isContentEditable) return false;
    return true;
  }
  return { KEY: KEY, V: V, EVENTO: EVENTO, GADGETS: GADGETS, porId: porId, deMesa: deMesa, crearEstado: crearEstado, visibles: visibles, esTeclaH: esTeclaH };
});
