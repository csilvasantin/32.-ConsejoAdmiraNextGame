export const cssFold = `
*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#000;color:#fff;font:16px/1.45 Tahoma,Arial,sans-serif}
[hidden]{display:none!important}body{background:#c0c0c0;color:#000}main{max-width:1050px;margin:auto;padding:16px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}h1{font-size:24px;margin:0}h2{font-size:20px;margin:0 0 10px}h3{font-size:17px;margin:18px 0 8px}
button,select,a.boton{font:inherit;display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:8px 14px;border:2px solid;border-color:#fff #404040 #404040 #fff;background:#d4d4d4;color:#000;text-decoration:none;cursor:pointer;border-radius:2px}
button.primario{font-weight:bold;background:#f4f4f4}select{font:inherit;min-height:42px;padding:6px 10px;background:#fff;color:#000}
button:disabled{opacity:.55;cursor:default}a{color:#000080}
.panel{background:#e6e6e6;border:2px solid #808080;padding:16px;margin-bottom:16px}.rejilla{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.acciones{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;align-items:center}.qr{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.qr img{width:150px;height:150px;background:#fff}
ol{padding-left:23px;margin:8px 0}li{margin:6px 0}.luz{display:inline-block;width:12px;height:12px;border:1px solid #333;background:#fff;vertical-align:middle;flex:none}
[data-descarga=pendiente]>.luz,.luz[data-estado=pendiente]{background:#fff}[data-descarga=descargando]>.luz,.luz[data-estado=descargando]{background:#ff4d4d}[data-descarga=listo]>.luz,.luz[data-estado=listo]{background:#00ff00}
#lista{list-style:none;padding:0}#lista li{display:flex;gap:8px;align-items:center}.nota{font-size:14px;color:#333}.romperse{overflow-wrap:anywhere}
#pantalla{position:fixed;inset:0;background:#000;z-index:2147483646;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#fff}
#pantalla img,#pantalla video{width:100%;height:100%;object-fit:contain;background:#000}
#estado-pantalla{position:absolute;right:12px;top:12px;display:flex;align-items:center;gap:7px;padding:6px 9px;background:#000c;color:#fff;font-size:13px;border-radius:4px}
#estado-pantalla.ocultable{opacity:.0;transition:opacity .4s 2s}
#controles{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;opacity:0;transition:opacity .2s}#pantalla:hover #controles,#pantalla:focus-within #controles,#controles.ver{opacity:1}
#reproducir{position:absolute;z-index:2}
@media(max-width:700px){.rejilla{grid-template-columns:1fr}main{padding:10px}.panel{padding:13px}header{align-items:flex-start}}
`;
export function htmlFold(lang, configurar) {
  const en = lang === "en";
  const t = (es, inglés) => en ? inglés : es;
  const otro = configurar ? "/fold-mix/configurar?lang=" : "/fold-mix/?lang=";
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#000000">' +
    '<link rel="manifest" href="/fold-mix/manifest.webmanifest?lang=' + lang + '" crossorigin="use-credentials">' +
    '<link rel="stylesheet" href="/fold-mix/app.css"><title>admira.tv · Mix</title></head>' +
    '<body data-configurar="' + (configurar ? "1" : "0") + '"><main><header><h1>admira.tv · Mix</h1>' +
    '<a class="boton" id="idioma" href="' + otro + (en ? "es" : "en") + '">' + t("English", "Español") + '</a></header>' +
    '<p id="aviso" role="status" aria-live="polite">' + t("Cargando…", "Loading…") + '</p>' +
    '<section id="alta" class="panel" hidden></section>' +
    '<section id="equipos" class="rejilla" hidden></section>' +
    '<section id="contenido" class="panel" hidden><h2>' + t("Contenido", "Content") + '</h2><ul id="lista"></ul><div id="contenido-acciones" class="acciones"></div></section>' +
    '</main><section id="pantalla" hidden aria-label="admira.tv"><div id="estado-pantalla"><i id="luz-pantalla" class="luz" data-estado="pendiente"></i><span id="texto-pantalla"></span></div>' +
    '<button id="reproducir" hidden>' + t("Reproducir", "Play") + '</button><div id="controles">' +
    '<button id="completa">' + t("Pantalla completa", "Fullscreen") + '</button><button id="cerrar">' + t("Cerrar", "Close") + '</button></div></section>' +
    '<script type="module" src="/fold-mix/app.js"><\/script></body></html>';
}

