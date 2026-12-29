/** Shared ES/EN links, no external scripts or services. */
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const base = (id) => "/api/win95/ideas-tag?howto=" + encodeURIComponent(id);
export function botonesHowto(id, lang = "es") {
  const en = lang === "en",
    u = base(id) + "&lang=" + (en ? "en" : "es");
  return `<span class="ideaia-howto"><a class="btn" href="${u}&ver=1" target="_blank" rel="noopener">🎨 How to do it · Creativito</a> · <a href="${base(id)}&ver=1&lang=es" target="_blank" rel="noopener">ES</a> / <a href="${base(id)}&ver=1&lang=en" target="_blank" rel="noopener">EN</a> · <a href="/api/win95/ideas-tag?ideaia=${encodeURIComponent(id)}&pdf=1" target="_blank" rel="noopener">${en ? "Open plan PDF" : "Abrir PDF del plan"}</a> · <a href="${u}&png=1&descargar=1">${en ? "Save PNG/SVG" : "Guardar PNG/SVG"}</a></span>`;
}
export function visorHowto(p, lang = "es") {
  const en = lang === "en";
  return `<!doctype html><html lang="${en ? "en" : "es"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>#ideaIA · ${esc(p.titulo)}</title><style>body{margin:0;background:#008080;color:#222;font:16px 'Liberation Sans',sans-serif}nav{background:#c0c0c0;padding:14px;line-height:2}a{color:#000080}img{display:block;width:100%;height:auto}.btn{border:2px outset #fff;padding:6px;background:#dec2fa}</style><nav>${botonesHowto(p.stockId, lang)}<br>${en ? "SVG export · no Browser Rendering configured" : "Exportación SVG · Browser Rendering no configurado"}</nav><img alt="HOW TO DO IT · ${esc(p.titulo)}" src="${base(p.stockId)}&lang=${en ? "en" : "es"}"></html>`;
}
export function botonHowto(id, lang = "es") {
  return `<a class="btn" href="${base(id)}&lang=${lang === "en" ? "en" : "es"}&ver=1" target="_blank" rel="noopener">🎨 How to do it · Creativito</a>`;
}
export function detalleIdeaIA(p, lang = "es") {
  const en = lang === "en",
    v = (x) =>
      typeof x === "object" && x
        ? x[en ? "en" : "es"] || x.es || x.en || ""
        : x;
  return `<h3>#ideaIA · Stock #${esc(p.numero)} · ${esc(p.titulo)}</h3><p>${botonesHowto(p.stockId, lang)}</p><p>${esc(p.resumen)}</p><p>${en ? "Status" : "Estado"}: ${esc(p.estado)} · ${en ? "Language" : "Idioma"}: ${esc(p.idioma)} · ${en ? "Draft for review" : "Borrador para revisión"}</p><ol>${p.acciones.map((a) => `<li><b>${esc(v(a.accion))}</b><br>${en ? "Branch" : "Pata"}: ${esc(v(a.pata))} · ${en ? "Who" : "Quién"}: ${esc(v(a.responsable))}<br>${esc(v(a.inicio))} → ${esc(v(a.entrega))}<br>✓ ${en ? "Done when" : "Hecho cuando"}: ${esc(v(a.criterio))}</li>`).join("")}</ol><h4>${en ? "Legends" : "Leyendas"}</h4><ul>${p.leyendas.map((a) => `<li>${esc(a.persona)}: ${esc(v(a.respuesta))}</li>`).join("")}</ul><h4>${en ? "First assignment" : "Primer encargo"}</h4><p>${esc(v(p.primerEncargo))}</p><a href="${esc(p.stockUrl)}" target="_blank" rel="noopener">Stock #${esc(p.numero)}</a>`;
}
