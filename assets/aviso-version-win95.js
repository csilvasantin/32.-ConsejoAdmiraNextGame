/* Presentación Win95 del aviso de versión compartido (assets/aviso-version.js).
 *
 * El sondeo, el intervalo de 2 min y la comparación con /version.json viven
 * en aviso-version.js. Aquí solo se pinta un globo de la bandeja, junto al
 * reloj, con el sello nuevo, su hora y el botón Actualizar.
 * No recarga sola: puede haber Napster sonando u Outlook a medias.
 * Nunca se oculta el puntero.
 */
(function () {
  if (window.__admiraAvisoVersionPintar) return;

  var CSS =
    "#trayAvisoVersion{display:none;position:absolute;right:8px;bottom:32px;z-index:5200;" +
      "max-width:calc(100% - 16px);width:370px;box-sizing:border-box;padding:8px 22px 8px 8px;background:#ffffe1;color:#000;" +
      "font:11px/14px Tahoma,Arial,sans-serif;" +
      "box-shadow:1px 1px 0 #000,inset 1px 1px #fff;pointer-events:auto}" +
    "#trayAvisoVersion.on{display:block}" +
    "#trayAvisoVersion .av-tit{font-weight:bold;font-size:12px;margin:0 0 3px;cursor:default}" +
    "#trayAvisoVersion .av-sub{opacity:.95;margin:0 0 8px;cursor:default}" +
    "#trayAvisoVersion .av-act{display:inline-block;min-width:75px;cursor:pointer}" +
    "#trayAvisoVersion .av-x{position:absolute;top:2px;right:2px;width:16px;height:16px;" +
      "padding:0;border:0;background:none;font:bold 12px/16px Tahoma,Arial,sans-serif;" +
      "color:#000;cursor:pointer}" +
    "#trayAvisoVersion .av-stem{position:absolute;right:18px;bottom:-8px;width:0;height:0;" +
      "border-left:8px solid transparent;border-right:8px solid transparent;" +
      "border-top:8px solid #000;pointer-events:none}" +
    "#trayAvisoVersion .av-stem:after{content:'';position:absolute;left:-7px;top:-9px;" +
      "width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;" +
      "border-top:7px solid #ffffe1}";

  function ensureStyle() {
    if (document.getElementById("aviso-version-win95-css")) return;
    var s = document.createElement("style");
    s.id = "aviso-version-win95-css";
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function ensureBox() {
    var el = document.getElementById("trayAvisoVersion");
    if (el) return el;
    el = document.createElement("div");
    el.id = "trayAvisoVersion";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.hidden = true;
    var bar = document.getElementById("taskbar");
    if (bar && bar.parentNode) bar.parentNode.insertBefore(el, bar.nextSibling);
    else (document.body || document.documentElement).appendChild(el);
    return el;
  }

  function horaMadrid(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "";
    try {
      return new Date(t).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Europe/Madrid"
      });
    } catch (e) {
      return "";
    }
  }

  window.__admiraAvisoVersionPintar = function (d, ctx) {
    ensureStyle();
    var el = ensureBox();
    el.innerHTML = "";
    el.hidden = false;
    el.className = "on";

    var sello = (ctx && ctx.sello) || String((d && d.version) || "").trim();
    var tit = document.createElement("div");
    tit.className = "av-tit";
    var sub = document.createElement("div");
    sub.className = "av-sub";
    if (window.__admiraAvisoCambios) {
      tit.appendChild(window.__admiraAvisoCambios.enlaceVersion(d, {
        desde: (ctx && (ctx.base || ctx.pagina)) || "", hasta: sello
      }));
      sub.textContent = window.__admiraAvisoCambios.metadatos(d, ctx && ctx.hace);
    } else {
      tit.textContent = sello;
      var quien = (d && (d.signature || [d.deployer, d.machine].filter(Boolean).join(" · "))) || "";
      sub.textContent = [
        quien,
        horaMadrid(d && d.deployedAt),
        (ctx && ctx.hace) || ""
      ].filter(Boolean).join(" · ");
    }

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn av-act";
    btn.textContent = "Actualizar";
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ctx && typeof ctx.recargar === "function") ctx.recargar();
      else window.location.reload();
    });

    var x = document.createElement("button");
    x.type = "button";
    x.className = "av-x";
    x.setAttribute("aria-label", "Ocultar este aviso");
    x.textContent = "×";
    x.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      el.hidden = true;
      el.classList.remove("on");
    });

    var stem = document.createElement("span");
    stem.className = "av-stem";
    stem.setAttribute("aria-hidden", "true");

    el.appendChild(x);
    el.appendChild(tit);
    el.appendChild(sub);
    if (window.__admiraAvisoCambios) el.appendChild(window.__admiraAvisoCambios.novedadesAviso(d));
    el.appendChild(btn);
    el.appendChild(stem);
  };
})();
