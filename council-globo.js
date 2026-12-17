/* Globo de estado sobre cada consejero y flecha de color sobre la cabeza.
 * Sin brillo ni halo en los papeles (t1219u): basta la flecha.
 * Datos: GET /api/consejo/estado (latido de consejero_latido + últimos done públicos).
 * Flecha, caja de hoy y globo leen un único mapa / instantánea por pintado.
 * Encima de la flecha, una caja centrada en su eje: título del proyecto
 * principal arriba; debajo, el proyecto en el que está ahora (latido
 * vigente, o el último conocido atenuado, o «—» si no hay dato); debajo,
 * si está trabajando, la frase de su misión actual (la misma que en Grok Bot,
 * campo mision del latido); y bajo eso, el recuento de hoy flanqueado por
 * flechas ◀ ▶ (mismo
 * estilo que el carrusel de Carlos Silva) para la misión anterior/siguiente
 * de hoy del consejero (t1293u; antes pasaban de proyecto y casi siempre
 * estaban apagadas). Botón «Misiones» en la barra de Previos: muestra u
 * oculta todas las cajas (apagado por defecto desde t1341u, recordado en localStorage). El latido se refresca cada 2 s, sin recargar la página. Clicar las flechas no enciende el Mac 1984; el resto de la
 * caja sí. El puesto va dentro del triángulo, más pequeño para que quepa en
 * la punta, en negro. Sin «/6». La flecha no pisa la caja.
 * Flag `activo` (y `nuncaFlecha` en Carlos Silva / Y-3, centro): fácil de reactivar.
 * Disney está en la silla que era de Schultz y sí lleva flecha (tiene bot).
 * Hover / foco teclado en escritorio; toque en móvil (se cierra tocando fuera).
 * Carlos Silva (Y-3): sin flecha. El globo muestra sus proyectos activos de uno
 * en uno, con objetivos a/b/c leídos en vivo de GET /api/consejo/objetivos-abc.
 * t1224u: esa caja queda fija encima de su cabeza (tamaño fijo, scroll interno);
 * al pasar de proyecto con ◀ ▶ no se desplaza ni cambia de tamaño. Si el texto
 * lo escribió otro, la firma dice «provisional · autor real · hora».
 * t1285u: las cajas de dedicación de cada consejero se ensanchan hacia 280 px
 * (como la de Carlos), con texto envuelto y recorte de líneas; no se pisan
 * entre sí ni pisan las flechas o el número del puesto, y la de Carlos no
 * se mueve de su sitio inicial. t1286u: todas llevan un × arriba a la
 * derecha para cerrarlas y un asa de redimensionado abajo a la derecha
 * (estilo píxel). El cierre y el tamaño se recuerdan en localStorage; se
 * reabren al clicar el personaje, al pasar de nuevo por su máscara o con
 * un + en la flecha. El redimensionado no mueve la caja de Carlos.
 * t1294u: la caja enseña por defecto el resumen en vivo (sin flechas, sin
 * hover, sin clic). Solo un clic deliberado sobre el consejero abre su
 * detalle (Misión i de n con ◀ ▶ y botón Mac); otro clic o el × vuelven al
 * resumen. El clic sigue llegando a Preguntar/Examinar. Atrezo en la mesa:
 * Mickey (Disney), manzana Apple (Woz) y lámpara Pixar (Jobs).
 * prefers-reduced-motion: halo y flecha sin animación. */
(function (root) {
  'use strict';

  const ENDPOINT = (root && root.ADMIRA_GLOBO_URL) || '/api/consejo/estado';
  const OBJETIVOS_URL = (root && root.ADMIRA_OBJETIVOS_ABC_URL) || '/api/consejo/objetivos-abc';
  const REUSE_MS = 20000;
  const LATIDO_URL = (root && root.ADMIRA_LATIDO_URL) || 'https://mcp.admira.live/consejeros/latido';
  const LATIDO_MS = 2000;
  const COLORES = { trabajando: '#e23d3d', libre: '#3ddc84', desconocido: '#ffd60a' };
  /* Estado de la última misión (Carlos, 13-dic-2026 12:23): verde acabada, rojo sin acabar, amarillo en ello; sin dato, caja neutra. */
  const CIERRES = { 'en-curso': { color: '#ffd60a', texto: 'EN CURSO' }, hecha: { color: '#3ddc84', texto: 'ACABADA' }, abierta: { color: '#e23d3d', texto: 'SIN ACABAR' } };
  const PAPEL = {
    leyendas: {
      'Steve Jobs': { activo: true, sobre: 'papel', puntos: [[18.162, 75.391], [21.397, 76.432], [25.588, 76.302], [27.5, 72.396], [29.559, 72.005], [30.147, 69.141], [25.662, 68.49], [25.588, 67.708], [24.338, 67.708], [23.971, 68.49], [21.324, 72.005], [20.074, 71.615]], flecha: { x: 10.368, y: 39.583 }, x: 24.154, y: 72.07, w: 11.985, h: 8.724 },
      'Steve Wozniak': { activo: true, sobre: 'papel', puntos: [[26.912, 61.458], [28.309, 62.5], [31.25, 62.5], [32.941, 60.156], [33.824, 59.115], [32.868, 58.594], [31.176, 58.724], [29.412, 58.464], [28.309, 58.333]], flecha: { x: 21.471, y: 31.51 }, x: 30.368, y: 60.416, w: 6.912, h: 4.167 },
      'Warren Buffett': { activo: false, sobre: 'papel', puntos: [[30, 51.823], [30.294, 52.734], [31.618, 52.344], [33.676, 52.344], [35.147, 53.125], [39.118, 54.427], [40.441, 53.125], [41.176, 51.823], [40.882, 50.651], [40.294, 50.391], [38.088, 50.391], [36.765, 51.042], [33.824, 50], [31.471, 50.521]], flecha: { x: 33.088, y: 24.479 }, x: 35.588, y: 52.213, w: 11.176, h: 4.427 },
      'Carlos Silva': { activo: true, nuncaFlecha: true, sobre: 'ninguno', puntos: [], flecha: { x: 50, y: 23.958 }, x: 0, y: 0, w: 0, h: 0 },
      'Walt Disney': { activo: true, sobre: 'papel', puntos: [[73.382, 63.932], [73.382, 64.714], [75.882, 64.714], [75.882, 65.234], [78.529, 65.234], [78.529, 64.062], [78.088, 63.021], [77.059, 62.24], [73.676, 63.411]], flecha: { x: 80, y: 32.292 }, x: 75.956, y: 63.737, w: 5.147, h: 2.994 },
      'Dieter Rams': { activo: false, sobre: 'papel', puntos: [[66.618, 59.375], [66.912, 58.854], [68.971, 58.594], [69.706, 58.464], [71.176, 58.203], [72.5, 58.203], [72.721, 61.849], [68.382, 62.37], [68.088, 61.458], [66.765, 60.547]], flecha: { x: 70.074, y: 23.958 }, x: 69.669, y: 60.287, w: 6.103, h: 4.167 },
      'Howard Schultz': { activo: false, sobre: 'ninguno', puntos: [], flecha: null, x: 0, y: 0, w: 0, h: 0 },
      'George Lucas': { activo: true, sobre: 'papel', puntos: [[72.279, 70.443], [75.588, 69.922], [77.059, 69.661], [78.235, 69.661], [79.265, 71.094], [81.25, 71.224], [82.5, 72.526], [79.118, 73.698], [73.529, 73.568], [72.279, 72.656]], flecha: { x: 90.735, y: 39.583 }, x: 77.389, y: 71.679, w: 10.221, h: 4.037 }
    },
    coetaneos: {
      'Elon Musk': { activo: true, sobre: 'placa', puntos: [[18.984, 81.25], [30.703, 81.25], [30.703, 87.639], [18.984, 87.639]], flecha: { x: 12.5, y: 44.722 }, x: 24.843, y: 84.445, w: 11.719, h: 6.389 },
      'Jensen Huang': { activo: true, sobre: 'placa', puntos: [[26.25, 69.722], [36.562, 69.722], [36.562, 75.278], [26.25, 75.278]], flecha: { x: 24.375, y: 43.333 }, x: 31.406, y: 72.5, w: 10.312, h: 5.556 },
      'Mira Murati': { activo: true, sobre: 'placa', puntos: [[36.094, 63.75], [45.469, 63.75], [45.469, 68.75], [36.094, 68.75]], flecha: { x: 37.3, y: 36.8 }, x: 40.782, y: 66.25, w: 9.375, h: 5.0 },
      'Jony Ive': { activo: true, sobre: 'placa', puntos: [[58.047, 62.5], [66.172, 62.5], [66.172, 67.222], [58.047, 67.222]], flecha: { x: 68.594, y: 39.444 }, x: 62.109, y: 64.861, w: 8.125, h: 4.722 },
      'John Lasseter': { activo: true, sobre: 'placa', puntos: [[69.531, 74.861], [80.156, 74.861], [80.156, 80.694], [69.531, 80.694]], flecha: { x: 77.188, y: 44.166 }, x: 74.844, y: 77.778, w: 10.625, h: 5.833 },
      'Ryan Reynolds': { activo: true, sobre: 'placa', puntos: [[75.781, 84.028], [87.656, 84.028], [87.656, 90.417], [75.781, 90.417]], flecha: { x: 89.531, y: 43.333 }, x: 81.719, y: 87.222, w: 11.875, h: 6.389 }
    }
  };
  const CSS = `
#mesa-atrezo{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:visible}
#mesa-atrezo .atrezo{position:absolute;width:auto;transform:translate(-50%,-100%);image-rendering:pixelated;pointer-events:none;user-select:none;filter:drop-shadow(2px 3px 0 rgba(0,0,0,.45))}
#mesa-atrezo .atrezo.atrezo-parche{transform:none;filter:none;image-rendering:auto}
#papel-halos{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:visible}
#papel-halos svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;display:block}
#papel-halos .consejero-marker{position:absolute;z-index:4;display:flex;flex-direction:column;align-items:center;gap:10px;transform:translate(-50%,-100%);pointer-events:none;color:inherit}
#papel-halos .consejero-flecha{width:clamp(40px,9.2%,72px);aspect-ratio:80/88;line-height:normal;position:relative;flex:0 0 auto}
#papel-halos .consejero-flecha svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 1px 1px rgba(0,0,0,.9)) drop-shadow(0 0 3px currentColor)}
#papel-halos .consejero-flecha .puesto{position:absolute;left:0;right:0;top:47%;height:36%;display:flex;align-items:center;justify-content:center;margin:0;padding:0;font:800 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:#140e06;-webkit-text-stroke:0.35px rgba(243,230,196,.45);text-shadow:none;pointer-events:none;z-index:2}
#papel-halos .consejero-ranking{margin:0;padding:16px 16px 14px;background:rgba(20,14,6,.92);border:1px solid currentColor;border-radius:0;color:inherit;font:700 12px/1.15 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.02em;text-align:center;display:flex;flex-direction:column;align-items:center;white-space:normal;box-sizing:border-box;position:relative;width:280px;min-width:140px;max-width:280px;overflow:hidden;text-shadow:0 1px 0 #140e06,-1px -1px 0 #140e06,1px -1px 0 #140e06,-1px 1px 0 #140e06,1px 1px 0 #140e06;pointer-events:auto;cursor:pointer;box-shadow:3px 3px 0 #000}
#papel-halos .consejero-ranking .ranking-proy{font-weight:700;font-size:11px;line-height:1.25;letter-spacing:.01em;max-width:100%;width:100%;overflow:hidden;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
#papel-halos .consejero-ranking .ranking-ahora{font-weight:600;font-size:10px;line-height:1.25;letter-spacing:.01em;max-width:100%;width:100%;margin-top:2px;overflow:hidden;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;opacity:.9}
#papel-halos .consejero-ranking .ranking-ahora.is-ultimo{opacity:.55}
#papel-halos .consejero-ranking .ranking-mision{font-weight:600;font-size:9px;line-height:1.3;letter-spacing:.01em;max-width:100%;width:100%;margin-top:2px;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;opacity:.95}
#papel-halos .consejero-ranking[data-cierre=en-curso]{color:#ffd60a;border-color:#ffd60a}
#papel-halos .consejero-ranking[data-cierre=hecha]{color:#3ddc84;border-color:#3ddc84}
#papel-halos .consejero-ranking[data-cierre=abierta]{color:#e23d3d;border-color:#e23d3d}
#papel-halos .consejero-ranking .ranking-estado{display:inline-flex;align-items:center;gap:4px;margin-top:3px;font:800 8px/1.2 "Press Start 2P",ui-monospace,monospace;letter-spacing:.04em;flex:0 0 auto}
#papel-halos .consejero-ranking .ranking-estado::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 4px currentColor;flex:0 0 auto}
#papel-halos .consejero-ranking{cursor:default}
#papel-halos .consejero-ranking.is-detalle{border-width:2px;box-shadow:3px 3px 0 #000,0 0 0 1px #ffd75e}
#papel-halos .consejero-ranking .ranking-mac{width:auto;padding:0 5px;font:700 9px/18px "Press Start 2P",ui-monospace,monospace;margin-left:4px}
#papel-halos .consejero-ranking .ranking-pos{font-weight:800;font-size:9px;line-height:1.2;letter-spacing:.04em;margin-top:3px;color:#ffd75e;text-transform:uppercase}
#papel-halos .consejero-ranking.is-mision-elegida .ranking-mision{opacity:1}
html.misiones-off #papel-halos .consejero-marker,html.misiones-off #papel-halos .consejero-marker *,html.misiones-off .consejo-globo.globo-proyectos,html.misiones-off .consejo-globo.globo-proyectos *{visibility:hidden!important;pointer-events:none!important}
#papel-halos .consejero-ranking .ranking-fila{display:flex;align-items:center;justify-content:center;gap:3px;margin-top:3px;white-space:nowrap;flex:0 0 auto}
#papel-halos .consejero-ranking .ranking-n{font-weight:800;font-size:13px;line-height:1.1;min-width:1.1em}
#papel-halos .consejero-ranking .ranking-nav{appearance:none;flex:0 0 auto;width:20px;height:20px;padding:0;background:#1a140a;color:#ffd75e;border:1px solid #c9a227;font:13px/1 sans-serif;cursor:pointer}
#papel-halos .consejero-ranking .ranking-nav:disabled{opacity:.4;cursor:default}
#papel-halos .consejero-ranking .ranking-nav:focus-visible{outline:2px dashed #ffd75e;outline-offset:1px}
#papel-halos .consejero-ranking:focus-visible{outline:2px dashed #ffd75e;outline-offset:2px}
@keyframes flecha-rebote{0%,100%{transform:translateY(0)}50%{transform:translateY(12%)}}
.consejero-flecha{animation:flecha-rebote 1.2s ease-in-out infinite;transform-origin:center bottom}
@media (max-width:500px){
  #papel-halos .consejero-marker{gap:8px}
  #papel-halos .consejero-flecha{width:clamp(34px,10%,56px)}
  #papel-halos .consejero-flecha .puesto{font-size:11px;top:48%;height:34%}
  #papel-halos .consejero-ranking{padding:14px 12px 12px}
  #papel-halos .consejero-ranking .ranking-n{font-size:12px}
  #papel-halos .consejero-ranking .ranking-proy{font-size:9px;max-width:100%}
  #papel-halos .consejero-ranking .ranking-ahora{font-size:8px;max-width:100%}
  #papel-halos .consejero-ranking .ranking-mision{font-size:7px;max-width:100%}
  #papel-halos .consejero-ranking .ranking-nav{width:18px;height:18px;font-size:11px}
}
@media (prefers-reduced-motion:reduce){.consejero-flecha{animation:none!important}}

#papel-halos .consejero-ranking.caja-compacta .ranking-proy,#papel-halos .consejero-ranking.caja-compacta .ranking-ahora{font-size:8px;-webkit-line-clamp:1}
#papel-halos .consejero-ranking.caja-compacta .ranking-mision{font-size:7px;-webkit-line-clamp:2}
.caja-cerrar{appearance:none;position:absolute;top:2px;right:2px;z-index:5;width:16px;height:16px;padding:0;margin:0;background:#1a140a;color:#ffd75e;border:1px solid #c9a227;box-shadow:1px 1px 0 #000;font:700 12px/14px "Press Start 2P",ui-monospace,monospace;cursor:pointer;pointer-events:auto}
.caja-cerrar:focus-visible{outline:2px dashed #ffd75e;outline-offset:1px}
.caja-resize{position:absolute;right:0;bottom:0;z-index:5;width:12px;height:12px;cursor:nwse-resize;pointer-events:auto;background:linear-gradient(135deg,transparent 0 46%,#c9a227 46% 54%,transparent 54% 68%,#c9a227 68% 76%,transparent 76% 90%,#c9a227 90% 100%)}
#papel-halos .consejero-flecha{position:relative}
#papel-halos .caja-reabrir{appearance:none;position:absolute;left:50%;top:-2px;transform:translate(-50%,-100%);z-index:6;width:16px;height:16px;padding:0;background:#1a140a;color:#ffd75e;border:1px solid #c9a227;box-shadow:1px 1px 0 #000;font:700 12px/14px "Press Start 2P",ui-monospace,monospace;cursor:pointer;pointer-events:auto}
#papel-halos .caja-reabrir:focus-visible{outline:2px dashed #ffd75e;outline-offset:1px}
.consejero-ancla-carlos{width:0;height:0;overflow:visible;pointer-events:none}

.consejo-globo{position:absolute;z-index:20;max-width:220px;min-width:120px;padding:16px 12px 10px;background:#140e06;color:#f3e6c4;border:2px solid #c9a227;box-shadow:3px 3px 0 #000;font:11px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;pointer-events:none;transform:translate(-50%,-100%);box-sizing:border-box}
.consejo-globo[hidden]{display:none!important}
.consejo-globo.globo-proyectos{width:280px;min-width:280px;max-width:280px;height:220px;min-height:220px;max-height:220px;box-sizing:border-box;padding:16px 12px 14px;pointer-events:auto;z-index:24;text-align:center;display:flex;flex-direction:column;overflow:hidden}
.consejo-globo b{display:block;margin:0 0 3px;font:bold 9px/1.2 "Press Start 2P",monospace;color:#ffd75e;letter-spacing:.3px}
.consejo-globo.globo-proyectos b{flex:0 0 auto;text-align:center;letter-spacing:0;white-space:nowrap;width:100%}
.consejo-globo.globo-proyectos .gp-nav{flex:0 0 auto}
.consejo-globo.globo-proyectos ol.gp-abc,.consejo-globo.globo-proyectos .gp-vacio{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;text-align:left}
.consejo-globo p{margin:0;word-break:break-word}
.consejo-globo .gp-nav{display:flex;align-items:center;gap:6px;margin:2px 0 7px}
.consejo-globo .gp-nav button{appearance:none;flex:0 0 auto;width:28px;height:28px;padding:0;background:#1a140a;color:#ffd75e;border:1px solid #c9a227;font:16px/1 sans-serif;cursor:pointer}
.consejo-globo .gp-nav button:focus-visible{outline:2px dashed #ffd75e;outline-offset:1px}
.consejo-globo .gp-nav .gp-nombre{flex:1;text-align:center;font:700 12px/1.25 system-ui,-apple-system,sans-serif;color:#fff3d0}
.consejo-globo .gp-nav .gp-pos{display:block;margin-top:2px;font:700 9px/1.2 system-ui,sans-serif;color:#c9a227}
.consejo-globo ol.gp-abc{margin:0;padding:0;list-style:none}
.consejo-globo ol.gp-abc li{margin:0 0 5px;padding:0;display:grid;grid-template-columns:1.3em 1fr;gap:4px;align-items:start}
.consejo-globo ol.gp-abc .letra{color:#ffd75e;font:bold 10px/1.35 "Press Start 2P",monospace}
.consejo-globo ol.gp-abc .txt{color:#f3e6c4;word-break:break-word}
.consejo-globo ol.gp-abc .txt.vacio{color:#9a8b6a;font-style:italic}
.consejo-globo.globo-proyectos .gp-firma{display:block;margin-top:2px;font:600 9px/1.2 system-ui,-apple-system,sans-serif;color:#9a8b6a;letter-spacing:.02em}
.consejo-globo.globo-proyectos .gp-elegida-marca{display:block;margin-top:2px;font:700 9px/1.2 system-ui,-apple-system,sans-serif;color:#2f7d32;letter-spacing:.02em}
.consejo-globo.globo-proyectos li.gp-elegida .letra{color:#2f7d32}
.consejo-globo .gp-vacio{margin:0;color:#9a8b6a}
.consejo-globo .consejero-ranking-globo{display:block;margin-top:4px;font:700 10px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;color:inherit;opacity:.95}
.consejo-globo .consejero-desglose-globo{display:block;margin-top:3px;font:600 9px/1.25 system-ui,-apple-system,sans-serif;color:#f3e6c4;opacity:.92}
.consejo-globo .gp-mision{margin:0;word-break:break-word}
.consejo-globo .gp-horas{margin:2px 0 0;color:#f3e6c4}
.consejo-globo .gp-misiones{display:block;margin-top:5px;font:700 10px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;color:inherit;opacity:.95}
.consejo-globo[data-estado=trabajando]{border-color:${COLORES.trabajando}}
.consejo-globo[data-estado=libre]{border-color:${COLORES.libre}}
.consejo-globo[data-estado=desconocido]{border-color:${COLORES.desconocido}}
.consejo-globo::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-7px;border:7px solid transparent;border-top-color:#c9a227}
.consejo-globo::before{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-top-color:#140e06;z-index:1}
#body-hotspots .body-hotspot:focus-visible{outline:2px dashed #ffd75e;outline-offset:3px;stroke:#ffd75e}

.mac-hoy-lista{position:absolute;inset:6% 8% 8%;z-index:8;display:flex;flex-direction:column;background:#0b0b08;color:#7cff6b;border:2px solid #3a3a2a;font:10px/1.35 "VT323","Press Start 2P",ui-monospace,Menlo,monospace;overflow:hidden;box-shadow:inset 0 0 12px rgba(0,0,0,.6)}
.mac-hoy-lista header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;background:#111;border-bottom:1px solid #3a3a2a;color:#c8ffb0;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
.mac-hoy-lista header b{font:inherit}
.mac-hoy-lista .desglose{padding:2px 6px 4px;color:#9fd88a;border-bottom:1px solid #3a3a2a}
.mac-hoy-lista .fuente{color:#7aa36c;margin-left:4px;font-size:9px;text-transform:uppercase;letter-spacing:.04em}
.mac-hoy-lista button.cerrar{appearance:none;background:#1a1a12;color:#7cff6b;border:1px solid #7cff6b;padding:2px 6px;font:inherit;cursor:pointer}
.mac-hoy-lista ol{margin:0;padding:4px 6px 6px 22px;overflow:auto;flex:1;list-style:decimal}
.mac-hoy-lista li{margin:0 0 4px}
.mac-hoy-lista a{color:#b8ff9a;text-decoration:underline}
.mac-hoy-lista .hora{color:#9fd88a;margin-right:4px}
.mac-hoy-lista .vacio{padding:10px 8px;opacity:.85}
.mac-hoy-prop.has-lista .mac-hoy-glass > :not(.mac-hoy-lista){visibility:hidden}
/* La lista frontal vive en #mac-hoy-lista-crt, el mismo plano 512×342
   proyectado y recortado al cristal. No se toca left/top/transform/clip-path. */
.mac-hoy-lista-crt{display:none;overflow:hidden;pointer-events:auto;background:#030806;z-index:8}
.mac-hoy-front.on.has-lista{position:fixed;inset:0;z-index:40}
.mac-hoy-front.on.has-lista .mac-hoy-lista-crt{display:block}
.mac-hoy-front.on.has-lista #mac-hoy-pantalla,
.mac-hoy-front.on.has-lista .mac-hoy-logo-front,
.mac-hoy-front.on.has-lista .mac-hoy-front-shade{visibility:hidden}
.mac-hoy-front.on.has-lista .mac-hoy-front-stage .mac-hoy-crt-front{visibility:hidden}
#mac-hoy-lista-crt .mac-hoy-lista{position:absolute;inset:22px 28px 20px 30px;z-index:1;display:flex;flex-direction:column;overflow:hidden;background:transparent;border:0;box-shadow:none;color:#7cff6b;font:26px/1.35 VT323,"Press Start 2P",ui-monospace,Menlo,monospace;text-shadow:0 0 6px rgba(126,255,166,.9),0 0 16px rgba(70,240,132,.45)}
#mac-hoy-lista-crt .mac-hoy-lista header{flex:0 0 auto;align-items:flex-start;font:24px/1.35 VT323,"Press Start 2P",ui-monospace,Menlo,monospace;background:transparent;border-bottom:1px solid #3a5a3a;color:#c8ffd0;padding:2px 4px 8px}
#mac-hoy-lista-crt .mac-hoy-lista header b{flex:1;min-width:0}
#mac-hoy-lista-crt .mac-hoy-lista .desglose{flex:0 0 auto;font-size:22px;padding:4px 4px 6px;border-bottom:1px solid #3a5a3a}
#mac-hoy-lista-crt .mac-hoy-lista ol{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;font-size:24px;padding:6px 8px 10px 36px;scrollbar-color:#7cff6b #111}
#mac-hoy-lista-crt .mac-hoy-lista li{margin:0 0 6px}
#mac-hoy-lista-crt .mac-hoy-lista .fuente{font-size:18px}
#mac-hoy-lista-crt .mac-hoy-lista button.cerrar{flex:0 0 auto;font-size:20px;padding:2px 8px}
@media (max-width:640px){
  .mac-hoy-front.on.has-lista .mac-hoy-front-stage{width:min(94vw,520px)}
}
`;

  let datos = null, datosAt = 0, enVuelo = null, globo = null, abierto = null, hideT = null, wired = false;
  let latidoPayload = null, latidoVuelo = null, latidoTimer = null;
  let objetivosAbc = null, objetivosAt = 0, carlosIdx = 0, carlosFijado = false, sobreGlobo = false, proyIdx = Object.create(null), misIdx = Object.create(null), detalle = Object.create(null);

  function doc() { return root.document; }
  function escena() { return doc() && doc().querySelector('.council-image'); }
  function genActual() {
    const el = escena();
    return (el && el.getAttribute('data-generation')) || 'leyendas';
  }
  function estilos() {
    const d = doc(); if (!d || d.getElementById('consejo-globo-css')) return;
    const st = d.createElement('style'); st.id = 'consejo-globo-css'; st.textContent = CSS; d.head.appendChild(st);
  }
  function key(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function sillaDe(persona) {
    if (!datos || !datos.mesa || !persona) return null;
    const k = key(persona);
    for (const gen of Object.keys(datos.mesa)) {
      const s = (datos.mesa[gen] || []).find((x) => key(x.persona) === k);
      if (s) return s;
    }
    return null;
  }
  function esCarlos(persona) { return key(persona) === 'carlossilva'; }
  function textoAbc(v) {
    const crudo = (v && typeof v === 'object') ? (v.texto ?? v.valor ?? '') : v;
    const t = String(crudo == null ? '' : crudo).replace(/\s+/g, ' ').trim();
    return t || '— sin definir —';
  }
  function horaFirma(ts) {
    if (!ts) return '';
    try {
      const d = new Date(Number(ts));
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }
  /* t1223u / t1224u: Woz rellenó los 4 paneles vacíos el 11-nov 23:09
   * firmando con el nombre del titular. Alsea se reescribió a las 00:12
   * (Woz, definitivo) y Día a día a las 00:26 (Jobs, rutina real).
   * PortAventuraNeXT y AdmiraNeXT siguen con ese relleno: no es una
   * aportación de Walt ni de Lucas. No reescribimos sus paneles; solo
   * etiquetamos la firma. Cuando ellos escriban de verdad, el ts cambia
   * y esta excepción deja de aplicar. */
  const FIRMAS_PROVISIONALES_WOZ = {
    'portaventura-next': 1794434955422,
    'admiranext': 1794434955817,
  };
  function esFirmaProvisional(proy, f) {
    if (f && (f.provisional === true || f.escrito_por || f.via)) return true;
    const id = proy && proy.id;
    const ts = f && Number(f.actualizado);
    return !!(id && FIRMAS_PROVISIONALES_WOZ[id] && ts === FIRMAS_PROVISIONALES_WOZ[id]);
  }
  function firmaAbc(proy, letra) {
    const f = proy && proy.firmas && proy.firmas[letra];
    const obj = proy && proy.objetivos && proy.objetivos[letra];
    const autor = (f && f.autor) || (obj && typeof obj === 'object' && (obj.autor || obj.quien)) || '';
    const ts = (f && f.actualizado) || (obj && typeof obj === 'object' && (obj.actualizado || obj.ts)) || 0;
    if (!autor && !ts) return '';
    const hora = horaFirma(ts);
    const via = (f && (f.escrito_por || f.via)) || (esFirmaProvisional(proy, f) ? 'Woz' : '');
    if (esFirmaProvisional(proy, f)) {
      const quien = via || 'Woz';
      if (hora) return 'provisional · ' + quien + ' · ' + hora;
      return 'provisional · ' + quien;
    }
    if (autor && hora) return autor + ' · ' + hora;
    return autor || hora;
  }
  function proyectosCarlos() {
    const lista = objetivosAbc && Array.isArray(objetivosAbc.proyectos) ? objetivosAbc.proyectos : [];
    return lista.filter((p) => p && p.nombre && p.activo !== false);
  }
  function cargarObjetivos(force) {
    if (!force && objetivosAbc && (Date.now() - objetivosAt) < REUSE_MS) return Promise.resolve(objetivosAbc);
    return fetch(OBJETIVOS_URL, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => { objetivosAbc = d && typeof d === 'object' ? d : { ok: false, proyectos: [] }; objetivosAt = Date.now(); return objetivosAbc; })
      .catch(() => {
        if (objetivosAbc) return objetivosAbc;
        objetivosAbc = { ok: false, proyectos: [], error: true };
        objetivosAt = Date.now();
        return objetivosAbc;
      });
  }

  /* Un solo mapa por pintado: flecha y papel/placa del mismo consejero no pueden divergir. */
  function mapaEstados() {
    const m = Object.create(null);
    if (!datos || !datos.mesa) return m;
    for (const gen of Object.keys(datos.mesa)) {
      for (const s of (datos.mesa[gen] || [])) {
        if (s && s.persona) m[key(s.persona)] = s.estado || 'desconocido';
      }
    }
    return m;
  }
  function estadoDe(persona, mapa) {
    return (mapa && mapa[key(persona)]) || 'desconocido';
  }

  function esActivo(p) { return !!(p && p.activo !== false); }
  function llevaFlecha(p) {
    if (!p || p.activo === false || p.nuncaFlecha) return false;
    const fl = p.flecha;
    return !!(fl && Number.isFinite(Number(fl.x)) && Number.isFinite(Number(fl.y)));
  }
  /* t1219u: reparto de Carlos, sustituye al de Jobs. Los coetáneos no tienen proyecto asignado. */
  const PROYECTO_PRINCIPAL = {
    'Steve Jobs': 'Día a día',
    'Steve Wozniak': 'Alsea',
    'Walt Disney': 'PortAventuraNeXT',
    'George Lucas': 'AdmiraNeXT',
  };
  function proyectoDe(persona) {
    return PROYECTO_PRINCIPAL[persona] || '';
  }
  function titularKey(v) {
    return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '');
  }
  const TITULAR_DE = { 'stevejobs': 'jobs', 'jobs': 'jobs', 'stevewozniak': 'woz', 'wozniak': 'woz', 'woz': 'woz', 'waltdisney': 'walt', 'disney': 'walt', 'walt': 'walt', 'georgelucas': 'lucas', 'lucas': 'lucas' };
  function proyectosDe(persona) {
    const out = [];
    const seen = Object.create(null);
    const add = (id, nombre) => {
      const nom = String(nombre || '').replace(/\s+/g, ' ').trim();
      if (!nom) return;
      const pid = String(id || nom).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || nom;
      /* t1293u: mismo proyecto con o sin guiones (portaventuranext / portaventura-next) es uno solo. */
      const sk = key(nom);
      if (seen[pid] || seen['n:' + sk]) return;
      seen[pid] = true; seen['n:' + sk] = true;
      out.push({ id: pid, nombre: nom });
    };
    const principal = proyectoDe(persona);
    if (principal) add('', principal);
    const yo = TITULAR_DE[titularKey(persona)] || titularKey(persona);
    const lista = objetivosAbc && Array.isArray(objetivosAbc.proyectos) ? objetivosAbc.proyectos : [];
    for (let i = 0; i < lista.length; i++) {
      const p = lista[i];
      if (!p || !p.nombre || p.activo === false) continue;
      const tit = TITULAR_DE[titularKey(p.titular)] || titularKey(p.titular);
      if (yo && tit && tit === yo) add(p.id, p.nombre);
    }
    return out;
  }
  function recuentoCaja(hoy, proyecto) {
    if (!hoy) return '—';
    const items = (Array.isArray(hoy.misiones) ? hoy.misiones : []).filter((m) => m && m.fuente !== 'latido');
    const id = proyecto && proyecto.id;
    const nombre = proyecto && proyecto.nombre;
    let conCampo = false;
    for (let i = 0; i < items.length; i++) {
      const m = items[i];
      if (m && (m.proyecto || m.project || m.proyecto_id || m.project_id)) { conCampo = true; break; }
    }
    if (conCampo && (id || nombre)) {
      const idK = String(id || '').toLowerCase();
      const nomK = String(nombre || '').toLowerCase();
      let n = 0;
      for (let i = 0; i < items.length; i++) {
        const raw = String((items[i] && (items[i].proyecto || items[i].project || items[i].proyecto_id || items[i].project_id)) || '').toLowerCase();
        if (raw && (raw === idK || raw === nomK)) n += 1;
      }
      return String(n);
    }
    if (hoy.etiqueta != null && hoy.etiqueta !== '') return String(hoy.etiqueta);
    if (hoy.n == null) return '—';
    return String(hoy.n);
  }
  function proyectoActualDe(silla) {
    const p = silla && silla.proyecto;
    const nombre = p && String(p.nombre || '').replace(/\s+/g, ' ').trim();
    return { texto: nombre || '—', vigente: !!(nombre && p.vigente) };
  }
  function fraseMisionDe(silla) {
    if (!silla || silla.estado !== 'trabajando') return '';
    const directa = silla.frase != null ? String(silla.frase).replace(/\s+/g, ' ').trim() : '';
    if (directa) return directa;
    const t = silla.en_curso && String(silla.en_curso.titulo || '').replace(/\s+/g, ' ').trim();
    return t || '';
  }
  function latidoVigenteDe(entrada, ahoraS) {
    if (!entrada || entrada.modo !== 'trabajando' || entrada.caducado === true) return false;
    const hasta = Number(entrada.hasta);
    if (Number.isFinite(hasta) && hasta > 0 && hasta <= ahoraS) return false;
    const at = Number(entrada.at || entrada.desde);
    if (!Number.isFinite(at) || at <= 0) return false;
    if ((ahoraS - at) > 30 * 60) return false;
    return true;
  }
  function aplicarLatido(payload) {
    latidoPayload = payload && typeof payload === 'object' ? payload : null;
    if (!datos || !datos.mesa || !latidoPayload) return;
    const mapa = latidoPayload.consejeros || {};
    const ahoraS = Number(latidoPayload.now) || Math.floor(Date.now() / 1000);
    const gens = Object.keys(datos.mesa);
    for (let g = 0; g < gens.length; g++) {
      const filas = datos.mesa[gens[g]] || [];
      for (let i = 0; i < filas.length; i++) {
        const s = filas[i];
        if (!s || !s.bot) continue;
        const entrada = mapa[s.bot] || null;
        const nombre = entrada && String(entrada.proyecto || '').replace(/\s+/g, ' ').trim();
        const vivo = latidoVigenteDe(entrada, ahoraS);
        s.proyecto = nombre ? { nombre: nombre.length > 60 ? (nombre.slice(0, 59).replace(/[\s·,;:.\-–—]+$/u, '') + '…') : nombre, vigente: vivo } : { nombre: null, vigente: false };
        s.estado = vivo ? 'trabajando' : 'libre';
        const textoLatido = entrada ? String(entrada.mision || '').replace(/\s+/g, ' ').trim() : '';
        const tieneMision = !!(textoLatido || (entrada && entrada.encargo));
        s.cierre = vivo ? 'en-curso' : (tieneMision ? (entrada.modo === 'trabajando' ? 'abierta' : 'hecha') : ((s.ultimo && Number(s.ultimo.fin) > 0) ? 'hecha' : ''));
        s.ultimaMision = !vivo && textoLatido ? textoLatido : '';
        const frase = vivo ? String((entrada && entrada.mision) || '').replace(/\s+/g, ' ').trim() : '';
        s.frase = frase || null;
        if (vivo) {
          const numero = entrada && entrada.encargo ? Number(entrada.encargo) : null;
          const inicio = (entrada && (Number(entrada.desde) || Number(entrada.at))) || 0;
          s.en_curso = (frase || numero) ? { numero: numero || null, titulo: frase || (numero ? 'encargo' : null), inicio, fin: 0 } : null;
          if (!s.globo) s.globo = {};
          s.globo.mision = frase ? ('Misión actual: ' + frase) : (s.globo.mision || '');
        } else {
          s.en_curso = null;
          s.frase = null;
        }
      }
    }
  }
  function cargarLatido() {
    if (latidoVuelo) return latidoVuelo;
    const f = root.fetch && root.fetch.bind(root);
    if (!f) return Promise.reject(new Error('sin fetch'));
    latidoVuelo = f(LATIDO_URL, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d) => { if (!d || !d.ok || !d.consejeros) throw new Error('sin latido'); aplicarLatido(d); pintarHalos(); if (abierto) pintarGlobo(abierto.persona, abierto.anchor); return d; })
      .finally(() => { latidoVuelo = null; });
    return latidoVuelo;
  }
  function tickVivo() {
    const d = doc();
    if (d && d.hidden) return;
    cargar(false);
    cargarLatido();
  }
  function pasoProyecto(persona, dir, e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const lista = proyectosDe(persona);
    if (lista.length < 2) return;
    const n = lista.length;
    const cur = ((Number(proyIdx[persona]) || 0) % n + n) % n;
    proyIdx[persona] = (cur + dir + n) % n;
    pintarHalos();
  }
  /* t1293u: las flechas ◀ ▶ de la caja pasan por las misiones de hoy del
   * consejero (las mismas que cuenta el número), no por proyectos: casi todos
   * tienen un solo proyecto y las flechas salían muertas. Posición 0 = «ahora»
   * (latido en vivo); 1..n = misión n de hoy, de la más reciente a la más
   * antigua. El repintado del latido (cada 2 s) respeta la posición elegida. */
  function misionesDe(silla) {
    const hoy = silla && silla.hoy;
    const items = (hoy && Array.isArray(hoy.misiones) ? hoy.misiones : []).filter((m) => m && m.fuente !== 'latido' && (m.titulo || m.ref));
    return items.slice().sort((a, b) => (Number(b.cuando) || 0) - (Number(a.cuando) || 0));
  }
  /* t1294u: el detalle (Misión i de n) solo se abre con un clic deliberado
   * sobre el consejero. Fuera del detalle la caja es el resumen en vivo, sin
   * flechas y sin clic. Dentro, ◀ ▶ recorren las misiones 1..n. */
  function enDetalle(persona) { return !!detalle[persona]; }
  function posMision(persona, n) {
    if (!enDetalle(persona) || n < 1) return 0;
    const v = Number(misIdx[persona]) || 1;
    return ((((v - 1) % n) + n) % n) + 1;
  }
  function alternarDetalle(persona, on) {
    if (!persona || esCarlos(persona)) return;
    const nuevo = (on == null) ? !enDetalle(persona) : !!on;
    if (nuevo) { detalle[persona] = true; misIdx[persona] = 1; }
    else { delete detalle[persona]; delete misIdx[persona]; }
    pintarHalos();
  }
  function pasoMision(persona, dir, e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (!enDetalle(persona)) return;
    const n = misionesDe(sillaDe(persona)).length;
    if (n < 1) return;
    misIdx[persona] = ((posMision(persona, n) - 1 + dir + n) % n) + 1;
    pintarHalos();
    const d = doc();
    const b = d && d.querySelector('#papel-halos .consejero-marker[data-persona="' + persona + '"] .ranking-nav[data-dir="' + (dir < 0 ? 'prev' : 'next') + '"]');
    if (b && b.focus) { try { b.focus({ preventScroll: true }); } catch (err) {} }
  }
  function textoMision(m) {
    const t = String((m && m.titulo) || '').replace(/\s+/g, ' ').trim();
    const ref = String((m && m.ref) || '').trim();
    const corto = ref && /#\d+/.test(ref) ? ref.match(/#\d+/)[0] : ref;
    return (corto && t) ? (corto + ' · ' + t) : (t || corto);
  }
  /* Estado de la última misión: lo calcula el servidor (cierreMision) y el latido en vivo lo renueva en aplicarLatido. */
  function cierreDe(silla) {
    if (!silla) return '';
    if (silla.cierre === 'en-curso' || silla.cierre === 'hecha' || silla.cierre === 'abierta') return silla.cierre;
    if (silla.estado === 'trabajando') return 'en-curso';
    return silla.ultimo && Number(silla.ultimo.fin) > 0 ? 'hecha' : '';
  }
  function llevaHalo() { return false; }
  function flechaSvg(puesto) {
    const n = (puesto && Number(puesto) >= 1) ? String(puesto) : '';
    /* Flecha más ancha. El puesto va en un <span> HTML sobre el triángulo
     * (negro sobre el color), no en SVG: el texto SVG se perdía en la punta. */
    const svg = '<svg viewBox="0 0 80 88" focusable="false" aria-hidden="true"><path d="M40 84 L6 40 L24 40 L24 4 L56 4 L56 40 L74 40 Z" fill="currentColor" stroke="#140e06" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    const num = n ? '<span class="puesto">' + n + '</span>' : '';
    return svg + num;
  }

  function cargar(force) {
    if (!force && datos && Date.now() - datosAt < REUSE_MS) return Promise.resolve(datos);
    if (enVuelo) return enVuelo;
    const f = root.fetch && root.fetch.bind(root);
    if (!f) return Promise.reject(new Error('sin fetch'));
    enVuelo = f(ENDPOINT, { cache: 'no-store', headers: { accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d) => { if (!d || !d.ok || !d.mesa) throw new Error('sin mesa'); datos = d; datosAt = Date.now(); if (latidoPayload) aplicarLatido(latidoPayload); pintarHalos(); if (abierto) pintarGlobo(abierto.persona, abierto.anchor); return d; })
      .finally(() => { enVuelo = null; });
    return enVuelo;
  }

  function capaHalos() {
    const stage = escena(); if (!stage) return null;
    let c = doc().getElementById('papel-halos');
    if (!c) { c = doc().createElement('div'); c.id = 'papel-halos'; c.setAttribute('aria-hidden', 'true'); stage.appendChild(c); }
    return c;
  }
  /* Caja pintada del JPG, relativa a .council-image, teniendo en cuenta object-fit. */
  function cajaArte(stage) {
    if (!stage) return null;
    const img = stage.querySelector('#council-img, img');
    const sw = stage.clientWidth || 0, sh = stage.clientHeight || 0;
    if (!img) return { x: 0, y: 0, w: sw, h: sh };
    const sr = stage.getBoundingClientRect();
    const ir = img.getBoundingClientRect();
    let x = ir.left - sr.left, y = ir.top - sr.top, w = ir.width, h = ir.height;
    const nw = img.naturalWidth || 0, nh = img.naturalHeight || 0;
    const cs = root.getComputedStyle ? root.getComputedStyle(img) : null;
    const fit = ((cs && cs.objectFit) || 'fill').toLowerCase();
    if (nw && nh && w && h && fit && fit !== 'fill' && fit !== 'none') {
      let sx, sy;
      if (fit === 'cover') { const s = Math.max(w / nw, h / nh); sx = s; sy = s; }
      else if (fit === 'scale-down') { const s = Math.min(1, w / nw, h / nh); sx = s; sy = s; }
      else { const s = Math.min(w / nw, h / nh); sx = s; sy = s; } /* contain */
      const cw = nw * sx, ch = nh * sy;
      x = ir.left - sr.left + (w - cw) / 2;
      y = ir.top - sr.top + (h - ch) / 2;
      w = cw; h = ch;
    }
    return { x, y, w, h };
  }
  function ajustarCapa(c) {
    const stage = escena(); if (!c || !stage) return;
    const box = cajaArte(stage);
    if (!box || !box.w || !box.h) {
      c.style.inset = '0';
      c.style.left = c.style.top = c.style.width = c.style.height = '';
      return;
    }
    c.style.inset = 'auto';
    c.style.left = box.x + 'px';
    c.style.top = box.y + 'px';
    c.style.width = box.w + 'px';
    c.style.height = box.h + 'px';
  }
  /* t1294u: atrezo sobre la mesa de Leyendas, como el Buzz Lightyear de
   * Lasseter en Coetáneos: Mickey junto a Disney, la manzana de Apple de
   * colores junto a Woz y la lámpara de Pixar (Luxo Jr.) junto a Jobs.
   * Sprites pixel art en assets/atrezo/, colocados en % del arte (como las
   * flechas), debajo de las cajas y sin capturar clics. t1296u: manzana y
   * Mickey suben hasta los apuntes de Woz y de Disney (antes parecían de
   * Jobs y de Lucas). */
  /* t1294u + Carlos 10-dic-2026: el atrezo de las mesas son los GADGETS de cada consejero (lámpara, manzana,
   * Mickey, radio Braun, sable de luz; Tesla, DGX, portátil, iPod, Buzz Lightyear). El arte va sin ellos y
   * cada uno sale SOLO si está encendido en el menú oculto de la H (assets/consejo-gadgets.js): por defecto OFF.
   * Sprites por su base (como las flechas) y parches del arte original en % del arte; sin capturar clics. */
  function gadgetsLib() { return root.ConsejoGadgets || null; }
  function placasVisibles() {
    try { return !!(root.CouncilCabecera && root.CouncilCabecera.placasVisibles && root.CouncilCabecera.placasVisibles()); } catch (e) { return false; }
  }
  function pintarAtrezo() {
    const d = doc(); const stage = escena(); if (!d || !stage) return;
    let c = d.getElementById('mesa-atrezo');
    if (!c) {
      c = d.createElement('div'); c.id = 'mesa-atrezo'; c.setAttribute('aria-hidden', 'true');
      const halos = d.getElementById('papel-halos');
      stage.insertBefore(c, halos || null);
    }
    ajustarCapa(c);
    const gen = genActual();
    const G = gadgetsLib();
    const lista = G ? G.visibles(gen, G.estado, { placas: gen === 'coetaneos' && placasVisibles() }) : [];
    const firma = gen + ':' + lista.map((a) => a.id).join(',');
    if (c.getAttribute('data-firma') === firma) return;
    c.setAttribute('data-firma', firma);
    c.setAttribute('data-gen', gen);
    c.replaceChildren();
    lista.forEach((a) => {
      const img = d.createElement('img');
      img.className = 'atrezo atrezo-' + a.id + (a.tipo === 'parche' ? ' atrezo-parche' : '');
      img.src = a.src + '?v=' + (G.V || '1');
      img.alt = a.nombre;
      img.setAttribute('data-persona', a.persona);
      img.setAttribute('data-gadget', a.id);
      img.draggable = false;
      if (a.tipo === 'parche') {
        img.style.left = a.x + '%'; img.style.top = a.y + '%';
        img.style.width = a.w + '%'; img.style.height = a.h + '%';
      } else {
        img.style.left = a.cx + '%';
        img.style.top = a.base + '%';
        img.style.height = a.alto + '%';
      }
      c.appendChild(img);
    });
  }
  try { root.addEventListener && root.addEventListener('consejo-gadgets', () => { try { pintarAtrezo(); } catch (e) {} }); } catch (e) {}
  function puntosDe(p) {
    return (p && Array.isArray(p.puntos) && p.puntos.length >= 3) ? p.puntos : [];
  }
  function pintarHalos() {
    if (redimensionando) return;
    const d = doc(); if (!d) return;
    estilos();
    const c = capaHalos(); if (!c) return;
    ajustarCapa(c);
    try { pintarAtrezo(); } catch (e) {}
    const gen = genActual();
    const pos = PAPEL[gen] || {};
    c.replaceChildren();
    /* t518u: sin datos de /api/consejo/estado no hay flechas (antes salían amarillas). */
    if (!datos || !datos.mesa) return;
    const estados = mapaEstados();
    Object.keys(pos).forEach((persona) => {
      const p = pos[persona];
      if (!llevaFlecha(p)) return;
      const fl = p.flecha;
      const estado = estadoDe(persona, estados);
      const silla = sillaDe(persona);
      const wrap = d.createElement('span');
      wrap.className = 'consejero-marker';
      wrap.setAttribute('data-persona', persona);
      wrap.setAttribute('data-estado', estado);
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.left = fl.x + '%';
      wrap.style.top = fl.y + '%';
      wrap.style.color = COLORES[estado] || COLORES.desconocido;
      const hoy = silla && silla.hoy;
      if (hoy && (hoy.etiqueta || hoy.n != null)) {
        const lab = d.createElement('span');
        lab.className = 'consejero-ranking';
        const listaProy = proyectosDe(persona);
        const nProy = listaProy.length;
        const idx = nProy ? (((Number(proyIdx[persona]) || 0) % nProy) + nProy) % nProy : 0;
        const proy = nProy ? listaProy[idx] : null;
        if (proy && proy.nombre) {
          const nom = d.createElement('span');
          nom.className = 'ranking-proy';
          nom.textContent = proy.nombre;
          lab.appendChild(nom);
        }
        /* Carlos 00:01: sin agente vinculado (Mira, Ryan) se dice tal cual, sin un 0 inventado; con agente y sin
         * proyecto en el latido, la última misión real que da /api/consejo/estado (igual en las dos mesas). */
        const sinAgente = !!(silla && !silla.bot);
        let actual = proyectoActualDe(silla);
        if (sinAgente) actual = { texto: 'Sin agente vinculado', vigente: false };
        else if (actual.texto === '—' && silla && silla.ultimo && silla.ultimo.titulo) {
          const t = String(silla.ultimo.titulo).replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').trim();
          if (t) actual = { texto: 'Última: ' + t, vigente: false };
        }
        const ahora = d.createElement('span');
        ahora.className = 'ranking-ahora';
        ahora.textContent = actual.texto;
        if (!actual.vigente) ahora.classList.add('is-ultimo');
        lab.appendChild(ahora);
        const misiones = misionesDe(silla);
        const nMis = misiones.length;
        const pos = posMision(persona, nMis);
        const elegida = pos > 0 ? misiones[pos - 1] : null;
        const det = enDetalle(persona);
        if (det) lab.classList.add('is-detalle');
        let frase = elegida ? textoMision(elegida) : (det ? 'Sin misiones hoy' : fraseMisionDe(silla));
        /* Última misión a la vista aunque no esté en curso: «Última: …» (si la línea de arriba ya la dice, no se repite). */
        const cierre = sinAgente ? '' : cierreDe(silla);
        if (!frase && !det && !sinAgente && !/^Última:/.test(actual.texto)) {
          const u = String((silla && (silla.ultimaMision || (silla.ultimo && silla.ultimo.titulo))) || '').replace(/\s+/g, ' ').trim();
          if (u) frase = 'Última: ' + u;
        }
        if (cierre && CIERRES[cierre]) {
          lab.setAttribute('data-cierre', cierre);
          lab.classList.add('cierre-' + cierre);
        } else { lab.setAttribute('data-cierre', 'neutro'); }
        if (elegida) {
          lab.classList.add('is-mision-elegida');
          lab.setAttribute('data-mision-pos', String(pos));
          const posEl = d.createElement('span');
          posEl.className = 'ranking-pos';
          posEl.textContent = 'Misión ' + pos + ' de ' + nMis;
          lab.appendChild(posEl);
        }
        if (frase) {
          const mis = d.createElement('span');
          mis.className = 'ranking-mision';
          mis.textContent = frase;
          mis.title = frase;
          lab.appendChild(mis);
        }
        if (cierre && CIERRES[cierre]) {
          const est = d.createElement('span');
          est.className = 'ranking-estado';
          est.textContent = CIERRES[cierre].texto;
          lab.appendChild(est);
        }
        const fila = d.createElement('span');
        fila.className = 'ranking-fila';
        const prev = d.createElement('button');
        prev.type = 'button';
        prev.className = 'ranking-nav';
        prev.setAttribute('aria-label', 'Misión anterior');
        prev.setAttribute('data-dir', 'prev');
        prev.textContent = '◀';
        const cifra = d.createElement('span');
        cifra.className = 'ranking-n';
        cifra.textContent = sinAgente ? '—' : recuentoCaja(hoy, proy);
        const next = d.createElement('button');
        next.type = 'button';
        next.className = 'ranking-nav';
        next.setAttribute('aria-label', 'Misión siguiente');
        next.setAttribute('data-dir', 'next');
        next.textContent = '▶';
        if (nMis < 1) {
          prev.disabled = true;
          next.disabled = true;
          prev.title = next.title = 'Sin misiones hoy';
        } else {
          prev.title = 'Misión anterior';
          next.title = 'Misión siguiente';
          prev.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          next.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          prev.addEventListener('click', (e) => pasoMision(persona, -1, e));
          next.addEventListener('click', (e) => pasoMision(persona, 1, e));
          prev.addEventListener('keydown', (e) => { e.stopPropagation(); });
          next.addEventListener('keydown', (e) => { e.stopPropagation(); });
        }
        if (det) {
          fila.append(prev, cifra, next);
          const mac = d.createElement('button');
          mac.type = 'button';
          mac.className = 'ranking-nav ranking-mac';
          mac.textContent = 'Mac';
          mac.title = 'Ver las misiones de hoy de ' + persona + ' en el Mac 1984';
          mac.setAttribute('aria-label', mac.title);
          mac.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          mac.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); mostrarListaMac(persona); });
          fila.append(mac);
        } else {
          fila.append(cifra);
        }
        lab.appendChild(fila);
        lab.setAttribute('data-persona', persona);
        const nomTit = proy && proy.nombre ? (proy.nombre + ' · ') : '';
        const ahoraTit = (elegida ? ('Misión ' + pos + ' de ' + nMis) : actual.texto) + ' · ';
        const fraseTit = frase ? (frase + ' · ') : '';
        lab.title = det ? (nomTit + ahoraTit + fraseTit + 'Clic en ' + persona + ' o × para volver al resumen') : (nomTit + ahoraTit + fraseTit + 'Clic en ' + persona + ' para ver el detalle de sus misiones');
        lab.setAttribute('aria-label', nomTit + ahoraTit + fraseTit + (cierre && CIERRES[cierre] ? 'Estado: ' + CIERRES[cierre].texto.toLowerCase() + ' · ' : '') + (cifra.textContent) + ' misiones de hoy de ' + persona);
        /* t1294u: la caja no reacciona al clic (ni abre el Mac): solo sus botones. */
        lab.addEventListener('click', (e) => { e.stopPropagation(); });
        cromarCaja(lab, persona);
        if (estaCerrada(persona)) lab.hidden = true;
        wrap.appendChild(lab);
      }
      const el = d.createElement('span');
      el.className = 'consejero-flecha';
      el.innerHTML = flechaSvg(hoy && hoy.puesto);
      if (estaCerrada(persona)) {
        const btn = d.createElement('button');
        btn.type = 'button';
        btn.className = 'caja-reabrir';
        btn.setAttribute('aria-label', 'Mostrar caja de ' + persona);
        btn.textContent = '+';
        btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirCaja(persona); });
        el.appendChild(btn);
      }
      wrap.appendChild(el);
      c.appendChild(wrap);
    });
    mostrarCarlosPersistente();
    repartirCajas(c);
  }

  function textoEtiqueta(et) {
    const t = String(et || '');
    const d = doc();
    const compacto = !!(d && d.documentElement && d.documentElement.clientWidth <= 500);
    return compacto ? t.replace(/\s*hoy\s*·\s*/, '·') : t;
  }

  let prefsCajas = null, redimensionando = false;
  const noHoverHastaSalir = Object.create(null);
  const Caja = root.ConsejoCajaPrefs || null;

  function leerPrefsCajas() {
    if (prefsCajas) return prefsCajas;
    if (!Caja) { prefsCajas = {}; return prefsCajas; }
    try {
      prefsCajas = Caja.parsePrefs(root.localStorage && root.localStorage.getItem(Caja.CAJA_STORAGE_KEY));
    } catch (e) { prefsCajas = {}; }
    return prefsCajas;
  }
  function prefDeCaja(persona) {
    return Caja ? Caja.prefDe(leerPrefsCajas(), persona) : {};
  }
  function estaCerrada(persona) {
    return !!prefDeCaja(persona).closed;
  }
  function guardarPrefCaja(persona, patch) {
    if (!Caja || !persona) return;
    prefsCajas = Caja.fusionarPref(leerPrefsCajas(), persona, patch);
    try { root.localStorage && root.localStorage.setItem(Caja.CAJA_STORAGE_KEY, Caja.serializarPrefs(prefsCajas)); } catch (e) {}
  }
  function aplicarTamanoCaja(el, persona) {
    if (!el || !persona) return;
    const pref = prefDeCaja(persona);
    const ancho = pref.w || (Caja ? Caja.CAJA_ANCHO_PREF : 280);
    el.style.width = ancho + 'px';
    if (!el.classList.contains('globo-proyectos')) {
      el.style.minWidth = ancho + 'px';
      el.style.maxWidth = ancho + 'px';
    }
    if (pref.h) {
      el.style.height = pref.h + 'px';
      if (el.classList.contains('globo-proyectos')) {
        el.style.minHeight = pref.h + 'px';
        el.style.maxHeight = pref.h + 'px';
      }
    }
  }
  function wireResize(handle, caja, persona) {
    if (!handle || !caja) return;
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (handle.setPointerCapture) try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      redimensionando = true;
      const startX = e.clientX, startY = e.clientY;
      const startW = caja.offsetWidth, startH = caja.offsetHeight;
      const minW = (Caja && Caja.CAJA_ANCHO_MIN) || 140;
      const minH = (Caja && Caja.CAJA_ALTO_MIN) || 72;
      const move = (ev) => {
        const nw = Math.max(minW, Math.min(800, Math.round(startW + (ev.clientX - startX) * 2)));
        const nh = Math.max(minH, Math.min(800, Math.round(startH - (ev.clientY - startY))));
        caja.style.width = nw + 'px';
        caja.style.minWidth = nw + 'px';
        caja.style.maxWidth = nw + 'px';
        caja.style.height = nh + 'px';
        caja.style.minHeight = nh + 'px';
        caja.style.maxHeight = nh + 'px';
        /* Solo cambia ancho/alto: la de Carlos sigue anclada encima de la cabeza. */
        if (caja.classList.contains('globo-proyectos') && abierto) colocarGlobo(abierto.anchor);
      };
      const up = (ev) => {
        if (handle.releasePointerCapture) try { handle.releasePointerCapture(ev.pointerId); } catch (err) {}
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        redimensionando = false;
        guardarPrefCaja(persona, { w: caja.offsetWidth, h: caja.offsetHeight });
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }
  function cromarCaja(el, persona) {
    const d = doc(); if (!d || !el || !persona) return;
    el.setAttribute('data-caja', persona);
    if (!el.querySelector(':scope > .caja-cerrar')) {
      const x = d.createElement('button');
      x.type = 'button';
      x.className = 'caja-cerrar';
      x.setAttribute('aria-label', 'Cerrar caja de ' + persona);
      x.textContent = '×';
      x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (enDetalle(persona)) { alternarDetalle(persona, false); return; } cerrarCaja(persona); });
      el.appendChild(x);
    }
    if (!el.querySelector(':scope > .caja-resize')) {
      const h = d.createElement('span');
      h.className = 'caja-resize';
      h.setAttribute('aria-hidden', 'true');
      h.title = 'Redimensionar';
      wireResize(h, el, persona);
      el.appendChild(h);
    }
    aplicarTamanoCaja(el, persona);
  }
  function cerrarCaja(persona) {
    if (!persona) return;
    guardarPrefCaja(persona, { closed: true });
    noHoverHastaSalir[key(persona)] = true;
    if (esCarlos(persona)) {
      carlosFijado = false;
      sobreGlobo = false;
      if (globo) globo.hidden = true;
      abierto = null;
      return;
    }
    const d = doc();
    if (d) d.querySelectorAll('.consejero-ranking').forEach((lab) => {
      if (lab.getAttribute('data-caja') === persona) lab.hidden = true;
    });
    pintarHalos();
  }
  function abrirCaja(persona) {
    if (!persona) return;
    guardarPrefCaja(persona, { closed: false });
    delete noHoverHastaSalir[key(persona)];
    if (esCarlos(persona)) { mostrarCarlosPersistente(); return; }
    pintarHalos();
  }
  function anclaCarlos() {
    const d = doc(); if (!d) return null;
    const c = capaHalos(); if (!c) return null;
    if (genActual() !== 'leyendas') return null;
    const pos = (PAPEL.leyendas || {})['Carlos Silva'];
    const fl = pos && pos.flecha; if (!fl) return null;
    let el = c.querySelector('.consejero-ancla-carlos');
    if (!el) {
      el = d.createElement('span');
      el.className = 'consejero-marker consejero-ancla-carlos';
      el.setAttribute('data-persona', 'Carlos Silva');
      el.setAttribute('aria-hidden', 'true');
      c.appendChild(el);
    }
    el.style.left = fl.x + '%';
    el.style.top = fl.y + '%';
    return el;
  }
  function mostrarCarlosPersistente() {
    if (genActual() !== 'leyendas') {
      if (globo && globo.classList.contains('globo-proyectos')) globo.hidden = true;
      if (abierto && esCarlos(abierto.persona)) { abierto = null; carlosFijado = false; }
      return;
    }
    if (estaCerrada('Carlos Silva')) {
      if (globo && globo.classList.contains('globo-proyectos')) globo.hidden = true;
      if (abierto && esCarlos(abierto.persona)) { abierto = null; carlosFijado = false; }
      return;
    }
    const ancla = anclaCarlos();
    if (!ancla) return;
    carlosFijado = true;
    pintarGlobo('Carlos Silva', ancla);
  }
  function evitatSolapeFlechas(c) {
    if (!c || !Caja) return;
    const rectsFlecha = [...c.querySelectorAll('.consejero-flecha, .consejero-flecha .puesto')].map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, el };
    });
    const carlos = (globo && !globo.hidden && globo.classList.contains('globo-proyectos')) ? globo.getBoundingClientRect() : null;
    c.querySelectorAll('.consejero-ranking:not([hidden])').forEach((lab) => {
      const r = lab.getBoundingClientRect();
      const box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      const propia = lab.closest && lab.closest('.consejero-marker');
      let pisa = rectsFlecha.some((f) => {
        if (propia && propia.contains(f.el)) return false;
        return Caja.solapan(box, f, 1);
      });
      if (carlos && Caja.solapan(box, carlos, 1)) pisa = true;
      lab.classList.toggle('caja-compacta', pisa);
    });
  }
  function repartirCajas(c) {
    if (!c || !Caja) return;
    const stageW = c.getBoundingClientRect().width || 0;
    if (!stageW) return;
    const markers = [...c.querySelectorAll('.consejero-marker')].filter((el) => {
      const lab = el.querySelector('.consejero-ranking');
      return lab && !lab.hidden;
    });
    const items = markers.map((el) => {
      const persona = el.getAttribute('data-persona');
      const pref = prefDeCaja(persona);
      return { id: persona, xPct: parseFloat(el.style.left), preferred: pref.w || Caja.CAJA_ANCHO_PREF, el };
    });
    if (globo && !globo.hidden && globo.classList.contains('globo-proyectos')) {
      const ancla = c.querySelector('.consejero-ancla-carlos');
      const xPct = ancla ? parseFloat(ancla.style.left) : 50;
      const pref = prefDeCaja('Carlos Silva');
      items.push({ id: 'Carlos Silva', xPct, preferred: pref.w || Caja.CAJA_ANCHO_PREF, fixed: true });
    }
    const laid = Caja.repartirAnchos(items, { stageW });
    const by = Object.create(null);
    laid.forEach((x) => { by[x.id] = x; });
    markers.forEach((el) => {
      const persona = el.getAttribute('data-persona');
      const spec = by[persona];
      const lab = el.querySelector('.consejero-ranking');
      if (!spec || !lab) return;
      lab.style.width = spec.width + 'px';
      lab.style.minWidth = spec.width + 'px';
      lab.style.maxWidth = spec.width + 'px';
      lab.style.transform = spec.shift ? ('translateX(' + spec.shift + 'px)') : '';
      const pref = prefDeCaja(persona);
      if (pref.h) {
        lab.style.height = pref.h + 'px';
        lab.style.minHeight = pref.h + 'px';
        lab.style.maxHeight = pref.h + 'px';
      }
    });
    evitatSolapeCajas(c);
    evitatSolapeFlechas(c);
  }

  function centroFlechaDe(lab) {
    const m = lab && lab.closest && lab.closest('.consejero-marker');
    if (!m) return null;
    const r = m.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.bottom };
  }
  function aplicarAnchoCaja(lab, width, shift) {
    lab.style.width = width + 'px';
    lab.style.minWidth = width + 'px';
    lab.style.maxWidth = width + 'px';
    lab.style.transform = shift ? ('translateX(' + Math.round(shift) + 'px)') : '';
  }
  /* Paso final con medidas reales: si dos cajas se pisan, se encogen o se
   * desplazan; la de Carlos no se mueve. */
  function evitatSolapeCajas(c) {
    if (!c || !Caja) return;
    const gap = Caja.CAJA_HUECO || 8;
    const min = Caja.CAJA_ANCHO_MIN || 140;
    const list = [...c.querySelectorAll('.consejero-ranking:not([hidden])')];
    for (let pass = 0; pass < 16; pass++) {
      let changed = false;
      const recs = list.map((el) => {
        const r = el.getBoundingClientRect();
        let shift = 0;
        const tm = (el.style.transform || '').match(/translateX\(([\-\d.]+)px\)/);
        if (tm) shift = parseFloat(tm[1]) || 0;
        return { el, r, shift, fl: centroFlechaDe(el) };
      });
      const muros = recs.map((x) => x);
      if (globo && !globo.hidden && globo.classList.contains('globo-proyectos')) {
        muros.push({ el: globo, r: globo.getBoundingClientRect(), shift: 0, fl: null, fijo: true });
      }
      for (let i = 0; i < recs.length; i++) {
        const a = recs[i];
        for (let j = 0; j < muros.length; j++) {
          const b = muros[j];
          if (a.el === b.el) continue;
          if (!Caja.solapan(a.r, b.r, gap)) continue;
          const overlapX = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          const need = Math.ceil(overlapX + gap);
          const split = b.fijo ? 1 : 2;
          const curW = a.el.offsetWidth;
          const nw = Math.max(min, curW - Math.ceil(need / split));
          let nextShift = a.shift;
          if (nw === curW) {
            const dir = ((a.r.left + a.r.right) / 2 <= (b.r.left + b.r.right) / 2) ? -1 : 1;
            nextShift = a.shift + dir * Math.ceil(need / split);
            if (a.fl) {
              const cx = (a.r.left + a.r.right) / 2 + (nextShift - a.shift);
              const left = cx - nw / 2, right = cx + nw / 2;
              if (a.fl.x < left + 8 || a.fl.x > right - 8) nextShift = a.shift;
            }
          }
          if (nw < curW || nextShift !== a.shift) {
            aplicarAnchoCaja(a.el, nw, nextShift);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
  }
  function intentarReabrir(persona) {
    if (!persona || !estaCerrada(persona)) return false;
    if (noHoverHastaSalir[key(persona)]) return false;
    abrirCaja(persona);
    return true;
  }

  function colocarGlobo(anchor) {
    if (!globo || !anchor) return;
    const stage = escena(); if (!stage) return;
    const sr = stage.getBoundingClientRect();
    const r = anchor.getBoundingClientRect();
    /* t1224u: la caja de Carlos no se mueve al cambiar de proyecto.
     * Tamaño fijo (ancho 280, alto según el hueco sobre la cabeza, igual
     * en los 4 paneles) y siempre encima de la cabeza: no se vuelca abajo
     * aunque el texto de a/b/c sea largo (el listado hace scroll). */
    if (globo.classList.contains('globo-proyectos')) {
      const ANCHO = 280, ALTO_MIN = 180, ALTO_MAX = 280;
      const pref = prefDeCaja('Carlos Silva');
      const ancho = (pref.w && pref.w >= 140) ? pref.w : ANCHO;
      const alto = pref.h || Math.min(ALTO_MAX, Math.max(ALTO_MIN, Math.floor(r.top - 12)));
      globo.style.width = ancho + 'px';
      globo.style.height = alto + 'px';
      let left = r.left + r.width / 2 - sr.left;
      left = Math.max(ancho / 2 + 6, Math.min(sr.width - ancho / 2 - 6, left));
      const top = r.top - sr.top - 10;
      globo.style.left = left + 'px';
      globo.style.top = top + 'px';
      return;
    }
    const w = globo.offsetWidth || 160;
    const h = globo.offsetHeight || 48;
    let left = r.left + r.width / 2 - sr.left;
    let top = r.top - sr.top - 10;
    left = Math.max(w / 2 + 6, Math.min(sr.width - w / 2 - 6, left));
    if (top - h < 4) top = (r.bottom - sr.top) + h + 14;
    globo.style.left = left + 'px';
    globo.style.top = top + 'px';
  }
  function pintarGlobo(persona, anchor) {
    const d = doc(); if (!d || !persona) return;
    estilos();
    if (!globo) {
      globo = d.createElement('div');
      globo.className = 'consejo-globo';
      globo.id = 'consejo-globo';
      globo.setAttribute('role', 'tooltip');
      escena() && escena().appendChild(globo);
    }
    const s = sillaDe(persona);
    let estado, texto;
    const carlos = esCarlos(persona);
    if (s) {
      estado = s.estado || 'desconocido';
      texto = s.texto;
    } else if (carlos) {
      estado = 'libre';
      texto = '';
    } else {
      estado = 'desconocido';
      texto = enVuelo ? 'mirando…' : 'desconocido';
    }
    globo.hidden = false;
    globo.dataset.estado = estado;
    globo.dataset.persona = persona;
    globo.classList.toggle('globo-proyectos', carlos);
    globo.innerHTML = '';
    const b = d.createElement('b'); b.textContent = persona;
    globo.appendChild(b);
    if (carlos) {
      pintarProyectosCarlos(globo);
    } else {
      const G = (s && s.globo) || null;
      if (G && (G.mision || G.horas || G.misiones)) {
        if (G.mision) {
          const p = d.createElement('p');
          p.className = 'gp-mision';
          p.textContent = G.mision;
          globo.appendChild(p);
        }
        if (G.horas) {
          const h = d.createElement('p');
          h.className = 'gp-horas';
          h.textContent = G.horas;
          globo.appendChild(h);
        }
        if (G.misiones) {
          const m = d.createElement('span');
          m.className = 'gp-misiones';
          m.textContent = G.misiones;
          globo.appendChild(m);
        }
        const aria = [persona, G.mision, G.horas, G.misiones].filter(Boolean).join(' · ');
        globo.setAttribute('aria-label', aria);
      } else {
        const p = d.createElement('p'); p.textContent = texto;
        globo.appendChild(p);
        globo.setAttribute('aria-label', persona + ': ' + texto);
      }
    }
    if (carlos) {
      cromarCaja(globo, persona);
      if (estaCerrada(persona)) {
        globo.hidden = true;
        return;
      }
    }
    colocarGlobo(anchor);
    abierto = { persona, anchor };
    const hot = d.getElementById('body-hotspots');
    if (hot) {
      hot.querySelectorAll('[data-persona]').forEach((el) => {
        if (el.getAttribute('data-persona') === persona) el.setAttribute('aria-describedby', 'consejo-globo');
        else el.removeAttribute('aria-describedby');
      });
    }
  }
  function pintarProyectosCarlos(host) {
    const d = doc(); if (!d || !host) return;
    const lista = proyectosCarlos();
    const n = lista.length;
    if (objetivosAbc && objetivosAbc.error && !n) {
      const p = d.createElement('p');
      p.className = 'gp-vacio';
      p.textContent = 'No hay datos de proyectos.';
      host.appendChild(p);
      host.setAttribute('aria-label', 'Carlos Silva: no hay datos de proyectos');
      return;
    }
    if (!n) {
      const p = d.createElement('p');
      p.className = 'gp-vacio';
      p.textContent = 'Sin proyectos activos.';
      host.appendChild(p);
      host.setAttribute('aria-label', 'Carlos Silva: sin proyectos activos');
      return;
    }
    carlosIdx = ((carlosIdx % n) + n) % n;
    const proy = lista[carlosIdx];
    const nav = d.createElement('div');
    nav.className = 'gp-nav';
    const prev = d.createElement('button');
    prev.type = 'button';
    prev.setAttribute('aria-label', 'Proyecto anterior');
    prev.textContent = '◀';
    const next = d.createElement('button');
    next.type = 'button';
    next.setAttribute('aria-label', 'Proyecto siguiente');
    next.textContent = '▶';
    const nombre = d.createElement('div');
    nombre.className = 'gp-nombre';
    const tit = d.createElement('span');
    tit.textContent = proy.nombre;
    const pos = d.createElement('span');
    pos.className = 'gp-pos';
    pos.textContent = (carlosIdx + 1) + ' / ' + n + (proy.titular ? ' · ' + proy.titular : '');
    nombre.append(tit, pos);
    const paso = (dir) => (e) => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      carlosIdx = ((carlosIdx + dir) % n + n) % n;
      if (abierto) pintarGlobo(abierto.persona, abierto.anchor);
    };
    prev.addEventListener('click', paso(-1));
    next.addEventListener('click', paso(1));
    nav.append(prev, nombre, next);
    host.appendChild(nav);
    const ol = d.createElement('ol');
    ol.className = 'gp-abc';
    const objs = (proy.objetivos && typeof proy.objetivos === 'object') ? proy.objetivos : {};
    ['a', 'b', 'c'].forEach((letra) => {
      const li = d.createElement('li');
      const lab = d.createElement('span');
      lab.className = 'letra';
      lab.textContent = letra + '.';
      const txt = d.createElement('span');
      const valor = textoAbc(objs[letra]);
      txt.className = 'txt' + (valor === '— sin definir —' ? ' vacio' : '');
      txt.textContent = valor;
      const firma = firmaAbc(proy, letra);
      if (firma) {
        const f = d.createElement('span');
        f.className = 'gp-firma';
        f.textContent = firma;
        txt.appendChild(f);
      }
      /* Calendario de Win95 (pt1586u): la mejora que Carlos eligió lleva su marca, hasta que el titular reescriba ese hueco. */
      const eleg = proy.elegida;
      if (eleg && eleg.letra === letra && Number(eleg.actualizado) >= Number((proy.firmas && proy.firmas[letra] && proy.firmas[letra].actualizado) || 0)) {
        li.classList.add('gp-elegida');
        const m = d.createElement('span');
        m.className = 'gp-elegida-marca';
        m.textContent = '✓ elegida por Carlos' + (eleg.actualizado ? ' · ' + horaFirma(eleg.actualizado) : '');
        txt.appendChild(m);
      }
      li.append(lab, txt);
      ol.appendChild(li);
    });
    host.appendChild(ol);
    const titular = proy.titular ? (' · ' + proy.titular) : '';
    host.setAttribute('aria-label', 'Carlos Silva: ' + proy.nombre + titular + ' (' + (carlosIdx + 1) + ' de ' + n + ')');
  }
  function mostrar(el) {
    if (!el) return;
    const persona = el.getAttribute('data-persona'); if (!persona) return;
    clearTimeout(hideT);
    if (esCarlos(persona) && esTactil()) carlosFijado = true;
    pintarGlobo(persona, el);
    const after = () => { if (abierto && abierto.persona === persona) pintarGlobo(persona, el); };
    cargar(false).then(after, after);
    if (esCarlos(persona)) cargarObjetivos(false).then(after, after);
  }
  function ocultar(forzar) {
    if (!forzar && (sobreGlobo || carlosFijado)) return;
    clearTimeout(hideT);
    hideT = setTimeout(() => {
      if (!forzar && (sobreGlobo || carlosFijado)) return;
      if (globo) globo.hidden = true;
      abierto = null;
      carlosFijado = false;
      sobreGlobo = false;
      const d = doc();
      if (d) d.querySelectorAll('#body-hotspots [aria-describedby="consejo-globo"]').forEach((el) => el.removeAttribute('aria-describedby'));
    }, 160);
  }
  function esTactil() {
    return !!(root.matchMedia && root.matchMedia('(hover: none), (pointer: coarse)').matches);
  }
  function prepararHotspots() {
    const d = doc(); if (!d) return;
    const c = d.getElementById('body-hotspots'); if (!c) return;
    c.querySelectorAll('[data-persona]').forEach((el) => {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.getAttribute('role')) el.setAttribute('role', 'button');
      const p = el.getAttribute('data-persona');
      if (p && !el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Estado de ' + p);
    });
  }

  function horaLista(unixS) {
    if (!unixS) return '--:--';
    try {
      return new Date(Number(unixS) * 1000).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '--:--'; }
  }
  function pintarListaEn(host, persona, silla) {
    if (!host) return null;
    let box = host.querySelector('.mac-hoy-lista');
    if (!box) {
      box = doc().createElement('div');
      box.className = 'mac-hoy-lista';
      host.appendChild(box);
    }
    const hoy = (silla && silla.hoy) || {};
    const items = (Array.isArray(hoy.misiones) ? hoy.misiones : []).filter((m) => m && m.fuente !== 'latido');
    const puesto = hoy.puesto ? (' · puesto ' + hoy.puesto) : '';
    const nFiltrado = items.length;
    const n = hoy.n == null ? '—' : String(nFiltrado);
    box.innerHTML = '';
    const head = doc().createElement('header');
    const b = doc().createElement('b');
    b.textContent = persona + ' · ' + n + ' hoy' + puesto;
    const btn = doc().createElement('button');
    btn.type = 'button';
    btn.className = 'cerrar';
    btn.textContent = 'Cerrar';
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); cerrarListaMac(); });
    head.append(b, btn);
    box.appendChild(head);
    if (hoy.desglose) {
      const dg = doc().createElement('div');
      dg.className = 'desglose';
      dg.textContent = hoy.desglose;
      box.appendChild(dg);
    }
    if (!items.length) {
      const p = doc().createElement('p');
      p.className = 'vacio';
      p.textContent = hoy.n == null ? 'No hay datos atribuibles de hoy.' : 'Ninguna misión cerrada hoy.';
      box.appendChild(p);
    } else {
      const ol = doc().createElement('ol');
      items.forEach((m) => {
        const li = doc().createElement('li');
        const hora = doc().createElement('span');
        hora.className = 'hora';
        hora.textContent = horaLista(m.cuando);
        li.appendChild(hora);
        if (m.url) {
          const a = doc().createElement('a');
          a.href = m.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = (m.titulo || 'misión') + (m.ref ? '  ' + m.ref : '');
          li.appendChild(a);
        } else {
          const span = doc().createElement('span');
          span.textContent = (m.titulo || 'misión') + (m.ref ? '  ' + m.ref : '');
          li.appendChild(span);
        }
        if (m.fuente) {
          const fu = doc().createElement('span');
          fu.className = 'fuente';
          fu.textContent = ({ inbox: 'encargo', latido: 'misión', yokup: 'Yokup', pr: 'PR' }[m.fuente] || m.fuente);
          li.appendChild(fu);
        }
        ol.appendChild(li);
      });
      box.appendChild(ol);
    }
    host.classList && host.closest && (host.closest('.mac-hoy-prop, .mac-hoy-front-stage, #mac-hoy-front') || host).classList.add('has-lista');
    const wrap = host.closest && (host.closest('.mac-hoy-prop') || host.closest('.mac-hoy-front-stage') || host.closest('#mac-hoy-front'));
    if (wrap) wrap.classList.add('has-lista');
    return box;
  }
  let listaAbierta = null;
  function hostListaCrt() {
    const d = doc(); if (!d) return null;
    let el = d.getElementById('mac-hoy-lista-crt');
    if (el) return el;
    const stage = d.querySelector('#mac-hoy-front .mac-hoy-front-stage');
    if (!stage) return null;
    el = d.createElement('div');
    el.id = 'mac-hoy-lista-crt';
    el.className = 'mac-hoy-lista-crt';
    const shade = stage.querySelector('.mac-hoy-front-shade');
    stage.insertBefore(el, shade || null);
    return el;
  }
  function pantallasMac() {
    const d = doc(); if (!d) return [];
    return [
      d.querySelector('#mac-hoy-glass'),
      hostListaCrt(),
    ].filter(Boolean);
  }
  function pintarListas(persona) {
    const silla = sillaDe(persona);
    pantallasMac().forEach((h) => pintarListaEn(h, persona, silla));
    const front = doc().getElementById('mac-hoy-front');
    if (front) front.classList.add('has-lista');
    const stage = doc().querySelector('#mac-hoy-front .mac-hoy-front-stage');
    if (stage) stage.classList.add('has-lista');
    const mac = root.MacHoy;
    if (mac && typeof mac.fitScreen === 'function') {
      try { mac.fitScreen(); } catch (e) {}
    }
  }
  function mostrarListaMac(persona) {
    const pantallas = pantallasMac();
    if (!pantallas.length) return;
    listaAbierta = persona;
    const mac = root.MacHoy;
    if (mac) {
      try { if (typeof mac.setVisible === 'function') mac.setVisible(true); } catch (e) {}
      try { if (typeof mac.openFront === 'function') mac.openFront(); } catch (e) {}
    }
    /* openFront pinta el mosaico en #mac-hoy-pantalla; la lista va al cristal, en otra capa. */
    pintarListas(persona);
  }
  function cerrarListaMac() {
    const d = doc(); if (!d) return;
    d.querySelectorAll('.mac-hoy-lista').forEach((el) => el.remove());
    d.querySelectorAll('.has-lista').forEach((el) => el.classList.remove('has-lista'));
    listaAbierta = null;
    const mac = root.MacHoy;
    if (mac) {
      try { if (typeof mac.closeFront === 'function') mac.closeFront(); } catch (e) {}
    }
  }

  function wire() {
    const d = doc(); if (!d || wired) return;
    wired = true;
    estilos();
    const frontClose = d.getElementById('mac-hoy-front-close');
    if (frontClose) {
      frontClose.addEventListener('click', () => { cerrarListaMac(); });
    }
    const front = d.getElementById('mac-hoy-front');
    if (front) {
      front.addEventListener('click', (e) => { if (e.target === front) cerrarListaMac(); });
    }
    const c = d.getElementById('body-hotspots');
    if (c) {
      /* t1294u: pasar el ratón por encima ya no enseña nada (ni globo ni
       * reapertura de cajas): la información solo sale con un clic. */
      c.addEventListener('mouseout', (e) => {
        if (esTactil()) return;
        const el = e.target.closest && e.target.closest('[data-persona]');
        if (!el) return;
        if (e.relatedTarget && el.contains(e.relatedTarget)) return;
        const persona = el.getAttribute('data-persona');
        if (persona) delete noHoverHastaSalir[key(persona)];
        if (esCarlos(persona) && carlosFijado) return;
        ocultar();
      });
      c.addEventListener('click', (e) => {
        const el = e.target.closest && e.target.closest('[data-persona]');
        if (!el) return;
        const persona = el.getAttribute('data-persona');
        /* t1294u: clic en el consejero = abrir/cerrar el detalle de su caja.
         * No se para el evento: Preguntar / Examinar / ficha siguen igual. */
        if (estaCerrada(persona)) {
          delete noHoverHastaSalir[key(persona)];
          guardarPrefCaja(persona, { closed: false });
          if (esCarlos(persona)) { mostrarCarlosPersistente(); return; }
          alternarDetalle(persona, true);
          return;
        }
        if (esCarlos(persona)) {
          if (!esTactil()) return;
          if (abierto && abierto.persona === persona && globo && !globo.hidden) {
            if (carlosFijado) return;
            ocultar(true); return;
          }
          mostrar(el);
          return;
        }
        if (abierto && !esCarlos(abierto.persona)) ocultar(true);
        alternarDetalle(persona);
      });
      c.addEventListener('focusout', (e) => {
        const el = e.target.closest && e.target.closest('[data-persona]');
        if (!el) return;
        if (e.relatedTarget && el.contains(e.relatedTarget)) return;
        ocultar();
      });
      c.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { ocultar(); return; }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const el = e.target.closest && e.target.closest('[data-persona]');
        if (!el) return;
        e.preventDefault();
        const persona = el.getAttribute('data-persona');
        if (!esCarlos(persona)) { alternarDetalle(persona); return; }
        if (abierto && abierto.persona === persona && globo && !globo.hidden) ocultar();
        else mostrar(el);
      });
    }
    d.addEventListener('click', (e) => {
      if (!esTactil()) return;
      if (e.target.closest && e.target.closest('#body-hotspots [data-persona]')) return;
      if (e.target.closest && e.target.closest('#consejo-globo')) return;
      if (abierto) { carlosFijado = false; ocultar(true); }
    }, true);
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (listaAbierta) { cerrarListaMac(); return; } if (abierto && esCarlos(abierto.persona) && carlosFijado) { cerrarCaja('Carlos Silva'); return; } if (abierto) { carlosFijado = false; ocultar(true); } } });
    d.addEventListener('mouseover', (e) => {
      if (e.target.closest && e.target.closest('#consejo-globo.globo-proyectos')) {
        sobreGlobo = true; clearTimeout(hideT);
      }
    });
    d.addEventListener('mouseout', (e) => {
      const g = e.target.closest && e.target.closest('#consejo-globo.globo-proyectos');
      if (!g) return;
      if (e.relatedTarget && g.contains(e.relatedTarget)) return;
      sobreGlobo = false;
      if (!carlosFijado) ocultar();
    });
    const stage = escena();
    if (stage && root.MutationObserver) {
      new root.MutationObserver(() => { prepararHotspots(); pintarHalos(); if (abierto) colocarGlobo(abierto.anchor); })
        .observe(stage, { attributes: true, attributeFilter: ['data-generation'] });
    }
    const hot = d.getElementById('body-hotspots');
    if (hot && root.MutationObserver) {
      new root.MutationObserver(() => { prepararHotspots(); pintarHalos(); })
        .observe(hot, { childList: true, subtree: true });
    }
    if (root.addEventListener) {
      root.addEventListener('resize', () => {
        const at = doc().getElementById('mesa-atrezo'); if (at) ajustarCapa(at);
        const c = doc().getElementById('papel-halos');
        if (c) { ajustarCapa(c); repartirCajas(c); }
        if (abierto) colocarGlobo(abierto.anchor);
      });
    }
    const img = escena() && escena().querySelector('#council-img, img');
    if (img && img.addEventListener) img.addEventListener('load', pintarHalos);
    if (root.ResizeObserver && escena()) {
      new root.ResizeObserver(() => {
        const at = doc().getElementById('mesa-atrezo'); if (at) ajustarCapa(at);
        const c = doc().getElementById('papel-halos');
        if (c) { ajustarCapa(c); repartirCajas(c); }
        if (abierto) colocarGlobo(abierto.anchor);
      }).observe(escena());
    }
  }

  /* t1293u: botón «Misiones» (a la izquierda de Conversación, en la barra de
   * Previos). t1341u (Carlos, 14-11): APAGADO por defecto: sin cajas,
   * flechas ni popup de Carlos sobre las cabezas. Al pulsarlo aparecen todas;
   * al volver a pulsarlo se ocultan. Solo CSS (html.misiones-off): no se
   * repinta nada ni se mueve la caja de Carlos. Se recuerda en localStorage
   * con clave nueva (v2): el «encendido» guardado con la clave antigua (que
   * era el defecto) no cuenta; solo vale un «1» puesto pulsando el botón. */
  const MISIONES_KEY = 'admira.live.misiones.visibles.v2';
  function misionesVisibles() {
    try { return !!(root.localStorage && root.localStorage.getItem(MISIONES_KEY) === '1'); } catch (e) { return false; }
  }
  function sincronizarBotonMisiones(on) {
    const d = doc(); if (!d) return;
    if (on == null) on = !d.documentElement.classList.contains('misiones-off');
    d.querySelectorAll('[data-misiones-toggle]').forEach((b) => {
      b.setAttribute('aria-pressed', String(!!on));
      b.title = on ? 'Misiones: ocultar las cajas de misiones de encima de las cabezas' : 'Misiones: mostrar las cajas de misiones encima de las cabezas';
    });
  }
  function ponerMisiones(on, guardar) {
    const d = doc(); if (!d) return;
    d.documentElement.classList.toggle('misiones-off', !on);
    if (guardar) { try { root.localStorage && root.localStorage.setItem(MISIONES_KEY, on ? '1' : '0'); } catch (e) {} }
    sincronizarBotonMisiones(on);
    if (on) { const c = d.getElementById('papel-halos'); if (c) { ajustarCapa(c); repartirCajas(c); } }
  }
  function alternarMisiones() { ponerMisiones(doc().documentElement.classList.contains('misiones-off'), true); }
  function asegurarBotonMisiones() {
    const d = doc(); if (!d) return;
    d.querySelectorAll('.council-preview__views').forEach((v) => {
      if (v.querySelector('[data-misiones-toggle]')) return;
      const b = d.createElement('button');
      b.type = 'button';
      b.setAttribute('data-misiones-toggle', '');
      b.textContent = 'Misiones';
      const conv = v.querySelector('[data-view="conversation"]');
      v.insertBefore(b, conv || v.firstChild);
    });
    sincronizarBotonMisiones();
  }
  function wireMisiones() {
    const d = doc(); if (!d || d.__misionesWired) return;
    d.__misionesWired = true;
    ponerMisiones(misionesVisibles(), false);
    d.addEventListener('click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('[data-misiones-toggle]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      alternarMisiones();
    });
    asegurarBotonMisiones();
    if (root.MutationObserver && d.body) {
      new root.MutationObserver(() => {
        if (!d.querySelector('[data-misiones-toggle]') && d.querySelector('.council-preview__views')) { asegurarBotonMisiones(); return; }
        const on = !d.documentElement.classList.contains('misiones-off');
        if (d.querySelector('[data-misiones-toggle][aria-pressed="' + String(!on) + '"]')) sincronizarBotonMisiones(on);
      })
        .observe(d.body, { childList: true, subtree: true });
    }
  }

  function arrancar() {
    estilos();
    wireMisiones();
    wire();
    prepararHotspots();
    cargar(true).then(pintarHalos, pintarHalos);
    cargarObjetivos(false).then(pintarHalos, pintarHalos);
    cargarLatido();
    if (root.setInterval && !latidoTimer) latidoTimer = root.setInterval(tickVivo, LATIDO_MS);
  }
  if (doc() && doc().readyState === 'loading') doc().addEventListener('DOMContentLoaded', arrancar);
  else arrancar();

  root.CouncilGlobo = { cierreDe, CIERRES, cargar, pintarHalos, mostrar, ocultar, sillaDe, mapaEstados, estadoDe, proyectosDe, proyectoDe, proyectoActualDe, fraseMisionDe, cargarLatido, aplicarLatido, pasoProyecto, pasoMision, alternarDetalle, misionesDe, ponerMisiones, alternarMisiones, abrirCaja, cerrarCaja, repartirCajas, mostrarCarlosPersistente };
})(typeof window !== 'undefined' ? window : globalThis);
