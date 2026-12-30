/* Identifica al consejero que habla en conversaciones mixtas; no añade datos. */
(function (root) {
  'use strict';
  var nombres = [
    'Steve Jobs','Steve Wozniak','Warren Buffett','Walt Disney','Dieter Rams','George Lucas',
    'Elon Musk','Jensen Huang','Mira Murati','Jony Ive','John Lasseter','Ryan Reynolds',
    'Jobs','Woz','Wozniak','Buffett','Disney','Rams','Lucas','Elon','Musk','Jensen','Huang',
    'Mira','Murati','Jony','Ive','Lasseter','Reynolds'
  ];
  function normal(v) {
    return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  }
  var conocidos = nombres.map(normal);
  function esConsejero(v) {
    var n = normal(v);
    if (conocidos.indexOf(n) >= 0) return true;
    return conocidos.some(function (c) {
      return n === c + ' bot' || n === c + ' admira' || n === c + ' · admira';
    });
  }
  root.AdmiraBocadillos = { esConsejero: esConsejero };
})(window);
