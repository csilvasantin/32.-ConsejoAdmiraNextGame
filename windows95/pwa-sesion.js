// Sesión de la app Win95 añadida a la pantalla de inicio (iPhone).
// En iOS la app de inicio tiene sus propias cookies: el login de Google puede terminar en Safari.
// Desde el navegador con sesión se genera un código de un solo uso (5 min) y se escribe en la app.
(function () {
  "use strict";
  var API_CODIGO = "/puerta/pwa-codigo";
  var API_CANJE = "/puerta/pwa-canje";

  function autonomo() {
    try {
      return navigator.standalone === true ||
        (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
    } catch (_) { return false; }
  }
  function en() {
    try { return /^en/i.test(document.documentElement.lang || localStorage.getItem("admira-idioma") || ""); } catch (_) { return false; }
  }
  function t(es, eng) { return en() ? eng : es; }

  async function generarCodigo() {
    var r = await fetch(API_CODIGO, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: "{}" });
    var d = await r.json().catch(function () { return null; });
    if (!r.ok || !d || !d.ok) throw new Error((d && d.error) || t("No se pudo generar el código.", "Could not create the code."));
    return d;
  }

  async function canjear(codigo) {
    var r = await fetch(API_CANJE, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: String(codigo || "") }) });
    var d = await r.json().catch(function () { return null; });
    if (!r.ok || !d || !d.ok) throw new Error((d && d.error) || t("Código no válido o caducado.", "Invalid or expired code."));
    return d;
  }

  function montarEnVerja() {
    if (!window.ADMIRA_PUERTA || !autonomo()) return;
    if (document.getElementById("win95-pwa-canje")) return;
    var caja = document.createElement("form");
    caja.id = "win95-pwa-canje";
    caja.setAttribute("data-no-traducir", "");
    caja.style.cssText = "position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483647;visibility:visible;" +
      "width:min(420px,calc(100vw - 24px));box-sizing:border-box;padding:10px 12px;background:#c0c0c0;color:#000;border:2px outset #fff;" +
      "font:13px/1.35 Tahoma,Arial,sans-serif;box-shadow:3px 3px 0 rgba(0,0,0,.5)";
    var titulo = document.createElement("div");
    titulo.style.cssText = "font-weight:700;margin-bottom:4px";
    titulo.textContent = t("Win95 · app de la pantalla de inicio", "Win95 · Home Screen app");
    var nota = document.createElement("p");
    nota.style.margin = "0 0 6px";
    nota.textContent = t(
      "Esta app tiene su propia sesión. En Safari, con la sesión ya iniciada, abre Win95 y pide el código en el aviso de pantalla completa («Código para la app»). También puedes entrar con Google aquí.",
      "This app has its own session. In Safari, already signed in, open Win95 and get the code from the fullscreen notice («Code for the app»). You can also sign in with Google here.");
    var fila = document.createElement("div");
    fila.style.cssText = "display:flex;gap:6px;align-items:center;flex-wrap:wrap";
    var input = document.createElement("input");
    input.type = "text";
    input.inputMode = "text";
    input.autocomplete = "one-time-code";
    input.autocapitalize = "characters";
    input.maxLength = 12;
    input.placeholder = "ABCD-2345";
    input.setAttribute("aria-label", t("Código de un solo uso", "One-time code"));
    input.style.cssText = "flex:1;min-width:120px;padding:5px 6px;border:2px inset #808080;font:700 16px/1.2 Menlo,monospace;letter-spacing:1px;text-transform:uppercase";
    var btn = document.createElement("button");
    btn.type = "submit";
    btn.textContent = t("Entrar con código", "Sign in with code");
    btn.style.cssText = "padding:5px 10px;background:#c0c0c0;border:2px outset #fff;font:13px Tahoma,Arial,sans-serif";
    var estado = document.createElement("div");
    estado.setAttribute("role", "status");
    estado.style.cssText = "margin-top:5px;min-height:16px";
    fila.append(input, btn);
    caja.append(titulo, nota, fila, estado);
    caja.addEventListener("submit", function (e) {
      e.preventDefault();
      btn.disabled = true;
      estado.textContent = t("Comprobando…", "Checking…");
      canjear(input.value).then(function () {
        estado.textContent = t("Sesión iniciada. Abriendo Win95…", "Signed in. Opening Win95…");
        location.replace("/windows95/");
      }).catch(function (err) {
        estado.textContent = err.message;
        btn.disabled = false;
      });
    });
    (document.body || document.documentElement).appendChild(caja);
  }

  window.Win95PwaSesion = { autonomo: autonomo, generarCodigo: generarCodigo, canjear: canjear, montarEnVerja: montarEnVerja };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montarEnVerja);
  else montarEnVerja();
  // La verja pinta su contenido después: reintenta un poco.
  setTimeout(montarEnVerja, 800);
  setTimeout(montarEnVerja, 2500);
})();
