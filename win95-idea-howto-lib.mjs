/** Deterministic Creativito sheets. No network, model, DOM or fleet. */
import { contieneSecretoIdea } from "./win95-ideas-lib.mjs";
import { CONSEJEROS } from "./win95-idea-tag-lib.mjs";
export const CARPETA_IA = "Ideas IA (#ideaIA)";
export const MAX_PDF = 5_000_000;
export const CHIPS = {
  studio: "#e8a33d",
  store: "#3d8be8",
  tv: "#c8453d",
  app: "#3da35d",
  biz: "#8a4fc4",
  live: "#008080",
  "digitalavatar.ai": "#74439b",
};
const clean = (s, n = 500) =>
  String(s ?? "")
    .replace(/[\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
export const escSvg = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const pair = (es, en) => ({ es, en });
export const idioma = (l) => (l === "en" ? "en" : "es");
const local = (v, l) =>
  typeof v === "object" && v ? v[l] || v.es || v.en || "" : v || "";
export function validarAcciones(a) {
  if (!Array.isArray(a) || a.length < 4 || a.length > 8)
    throw new Error("El plan necesita de 4 a 8 acciones");
  return a.map((x) => {
    const o = {};
    for (const k of [
      "accion",
      "pata",
      "responsable",
      "inicio",
      "entrega",
      "criterio",
    ]) {
      if (!x || !x[k]) throw new Error("Falta " + k);
      o[k] =
        typeof x[k] === "object"
          ? { es: clean(x[k].es), en: clean(x[k].en || x[k].es) }
          : clean(x[k]);
      if (!local(o[k], "es")) throw new Error("Falta " + k);
    }
    if (!CHIPS[local(o.pata, "es")]) throw new Error("Pata desconocida");
    if (contieneSecretoIdea(JSON.stringify(o)))
      throw new Error("El plan contiene datos privados");
    return o;
  });
}
export function completarIdeaIA(p, item, anterior = null) {
  if (p.tipo !== "ideaIA") return p;
  if (contieneSecretoIdea(JSON.stringify(p)))
    throw new Error("La idea contiene datos privados");
  p.fuenteFirma = JSON.stringify([
    item.title,
    item.comment,
    item.tags,
    item.num,
  ]);
  p.numero = Number(item.num) || 0;
  p.idioma = "es";
  p.stockUrl =
    "https://www.admira.studio/stock.html?highlight=" +
    encodeURIComponent(p.stockId);
  p.resumen = p.resumen || clean(item.comment || item.title, 1000);
  const glasses = /glasses|gafas/i.test(p.titulo);
  const media = /media.machine|media machine/i.test(p.titulo);
  const texts = glasses
    ? [
        pair(
          "Definir un caso de uso de gafas con Claude Code",
          "Define a smart glasses use case with Claude Code",
        ),
        pair(
          "Dibujar el flujo de cámara y consentimiento",
          "Draw the camera and consent flow",
        ),
        pair(
          "Construir una demo con datos de prueba",
          "Build a demo with test data",
        ),
        pair(
          "Probar permisos y parada de la captura",
          "Test permissions and capture shutdown",
        ),
        pair(
          "Enseñar la demo a Carlos para revisión",
          "Show Carlos the demo for review",
        ),
      ]
    : media
      ? [
          pair(
            "Elegir un formato para la máquina de medios",
            "Choose a format for the media machine",
          ),
          pair(
            "Dibujar el flujo de creación y revisión humana",
            "Draw the creation and human review workflow",
          ),
          pair(
            "Crear una cápsula de prueba sin publicar",
            "Create a test capsule without publishing",
          ),
          pair(
            "Medir tiempo, coste y calidad de la cápsula",
            "Measure capsule time, cost and quality",
          ),
          pair(
            "Revisar el piloto con Carlos antes de distribuir",
            "Review the pilot with Carlos before distribution",
          ),
        ]
      : [
          pair("Definir la promesa de la idea", "Define the idea’s promise"),
          pair("Dibujar el flujo de la prueba", "Draw the test workflow"),
          pair("Construir una demo pequeña", "Build a small demo"),
          pair(
            "Comprobar el criterio de aceptación",
            "Check the acceptance criterion",
          ),
          pair(
            "Revisar con Carlos antes de publicar",
            "Review with Carlos before publishing",
          ),
        ];
  p.acciones =
    anterior?.accionesFuente === "pdf"
      ? anterior.acciones
      : validarAcciones(
          texts.map((accion, i) => ({
            accion,
            pata: i === 3 ? "biz" : glasses ? "app" : "studio",
            responsable:
              i === 0
                ? "Steve Jobs"
                : i === 1
                  ? "Creativito"
                  : i === 4
                    ? "Carlos"
                    : "Steve Wozniak",
            inicio: pair("Por acordar", "To agree"),
            entrega: pair("Por acordar", "To agree"),
            criterio: pair(
              [
                "Promesa escrita y revisable",
                "Boceto revisado",
                "Demo repetible con datos de prueba",
                "Resultados medidos y documentados",
                "Revisión explícita de Carlos",
              ][i],
              [
                "Written, reviewable promise",
                "Reviewed sketch",
                "Repeatable demo with test data",
                "Measured, documented results",
                "Explicit review by Carlos",
              ][i],
            ),
          })),
        );
  p.accionesFuente = anterior?.accionesFuente || "borrador-reglas";
  if (anterior?.pdf) p.pdf = anterior.pdf;
  p.leyendas = CONSEJEROS.filter((c) => c.gen === "leyendas").map((c) => ({
    persona: c.persona,
    respuesta:
      anterior?.leyendas?.find((x) => x.persona === c.persona)?.respuesta ||
      pair("sin respuesta", "no response"),
  }));
  p.primerEncargo =
    anterior?.primerEncargo ||
    pair(
      "Preparar el primer boceto y pedir revisión a Carlos; no enviar automáticamente.",
      "Prepare the first sketch and request Carlos’s review; do not send automatically.",
    );
  return p;
}
export function textoPlanIA(p, l = "es") {
  l = idioma(l);
  return [
    `#ideaIA · Stock #${p.numero} · ${p.titulo}`,
    p.stockUrl,
    p.resumen,
    ...p.acciones.map(
      (a, i) =>
        `${i + 1}. ${local(a.accion, l)} | ${local(a.pata, l)} | ${local(a.responsable, l)} | ${local(a.inicio, l)} → ${local(a.entrega, l)} | ${local(a.criterio, l)}`,
    ),
    ...p.leyendas.map((x) => `${x.persona}: ${local(x.respuesta, l)}`),
    `${l === "es" ? "Primer encargo" : "First assignment"}: ${local(p.primerEncargo, l)}`,
  ].join("\n");
}
/** Fixed geometry: 7 steps = 4 above, 3 full-width below. */
export function geometria(n) {
  if (n < 4 || n > 8) throw new Error("4–8 pasos");
  const filas = n <= 4 ? [n] : [4, n - 4];
  return filas.flatMap((count, row) =>
    Array.from({ length: count }, (_, col) => ({
      x: 68 + col * (1784 / count + 16 / count),
      y: 330 + row * 245,
      w: 1800 / count - 16,
      h: n <= 4 ? 440 : 225,
    })),
  );
}
function lineas(s, max, lim) {
  const words = clean(s, 3000).split(" "),
    out = [];
  let row = "";
  for (let word of words) {
    while (word.length > max) {
      if (row) {
        out.push(row);
        row = "";
      }
      out.push(word.slice(0, max));
      word = word.slice(max);
    }
    if ((row + " " + word).trim().length > max) {
      out.push(row);
      row = word;
    } else row = (row + " " + word).trim();
  }
  if (row) out.push(row);
  if (out.length > lim) {
    out.length = lim;
    out[lim - 1] = out[lim - 1].slice(0, -1) + "…";
  }
  return out;
}
function text(
  s,
  x,
  y,
  {
    size = 20,
    width = 400,
    lines = 1,
    color = "#222",
    mono = false,
    bold = false,
  } = {},
) {
  while (
    size > 4 &&
    lineas(
      s,
      Math.max(4, Math.floor(width / (size * 0.62))),
      Number.POSITIVE_INFINITY,
    ).length > lines
  )
    size -= 0.5;
  return `<text x="${x}" y="${y}" fill="${color}" font-family="${mono ? "Liberation Mono,monospace" : "Liberation Sans,sans-serif"}" font-size="${size}"${bold ? ' font-weight="bold"' : ""}>${lineas(
    s,
    Math.max(4, Math.floor(width / (size * 0.62))),
    lines,
  )
    .map(
      (v, i) =>
        `<tspan x="${x}" dy="${i ? size * 1.22 : 0}">${escSvg(v)}</tspan>`,
    )
    .join("")}</text>`;
}
const ICONS = {
  ojo: '<path d="M1 12 Q12 -3 23 12 Q12 27 1 12Z"/><circle cx="12" cy="12" r="4"/>',
  documento: '<path d="M5 1h10l5 5v17H5Z M15 1v6h5 M8 12h9 M8 17h9"/>',
  movil:
    '<rect x="6" y="1" width="13" height="22" rx="2"/><path d="M10 19h5"/>',
  escudo: '<path d="M12 1L22 5v8q-2 7-10 10Q2 20 2 13V5Z M7 12l4 4 7-8"/>',
  persona: '<circle cx="12" cy="6" r="5"/><path d="M2 23q0-13 10-13t10 13"/>',
  tienda: '<path d="M2 8l3-7h14l3 7 M3 8v15h18V8 M1 8h22 M9 23V13h6v10"/>',
  capsula:
    '<rect x="1" y="5" width="23" height="14" rx="7"/><path d="M12 5v14"/>',
  radar:
    '<circle cx="12" cy="12" r="11"/><circle cx="12" cy="12" r="6"/><path d="M12 12L21 3"/>',
  video: '<rect x="1" y="3" width="22" height="18"/><path d="M10 7l7 5-7 5Z"/>',
  check: '<path d="M2 12l7 8L23 3"/>',
  enviar: '<path d="M1 2l22 10L1 23l4-11Z M5 12h18"/>',
  chat: '<path d="M2 1h21v17H10l-8 6Z M6 6h13 M6 11h10"/>',
  sol: '<circle cx="12" cy="12" r="6"/><path d="M12 0v4 M12 20v4 M0 12h4 M20 12h4 M3 3l3 3 M18 18l3 3 M3 21l3-3 M18 6l3-3"/>',
};
export function icono(s) {
  const keys = [
    [/camara|camera|ver|eye|gafas|glasses/, "ojo"],
    [/document|escribir|write|promesa|promise/, "documento"],
    [/movil|mobile|phone/, "movil"],
    [/segur|priv|permis|consent|shield/, "escudo"],
    [/persona|human|quien|who/, "persona"],
    [/tienda|store|shop/, "tienda"],
    [/capsul/, "capsula"],
    [/radar|medir|measure/, "radar"],
    [/video|demo/, "video"],
    [/check|comprobar|probar|test/, "check"],
    [/enviar|send|distribu/, "enviar"],
    [/chat|review|revis/, "chat"],
  ];
  const id = keys.find(([r]) => r.test(String(s).toLowerCase()))?.[1] || "sol";
  return `<g fill="none" stroke="#74439b" stroke-width="2" stroke-linejoin="round">${ICONS[id]}</g>`;
}
export function howtoSvg(p, { lang = "es" } = {}) {
  const l = idioma(lang),
    en = l === "en";
  const acciones = validarAcciones(p.acciones);
  if (contieneSecretoIdea(JSON.stringify(p))) throw new Error("Datos privados");
  const t = (s, x, y, o) => text(s, x, y, o),
    title = `▓ ⊞ WIN95 · IDEAS · HOW TO DO IT · #ideaIA · STOCK #${p.numero || p.stockId}`;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" role="img"><title>${escSvg(p.titulo)} · HOW TO DO IT</title><desc>${escSvg(textoPlanIA(p, l))}</desc><defs><pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#ffffff" stroke-opacity=".15"/></pattern><linearGradient id="bar"><stop stop-color="#000080"/><stop offset="1" stop-color="#1084d0"/></linearGradient></defs><rect width="1920" height="1080" fill="#008080"/><rect width="1920" height="1080" fill="url(#grid)"/><rect x="36" y="28" width="1848" height="1000" fill="#c0c0c0" stroke="#fff" stroke-width="4"/><path d="M1882 28v1000H36" fill="none" stroke="#404040" stroke-width="5"/><rect x="46" y="38" width="1828" height="48" fill="url(#bar)"/>`;
  out +=
    t(title, 62, 69, {
      size: 23,
      width: 1540,
      mono: true,
      color: "#fff",
      bold: true,
    }) +
    t(en ? "ES · [EN]" : "[ES] · EN", 1680, 69, {
      mono: true,
      size: 22,
      color: "#fff",
      width: 180,
    });
  out +=
    t("HOW TO DO IT", 68, 136, {
      size: 30,
      bold: true,
      width: 1100,
      color: "#74439b",
    }) + t(p.titulo, 68, 184, { size: 32, bold: true, width: 1100, lines: 2 });
  out +=
    t(
      `${en ? "Source" : "Fuente"}: Stock #${p.numero} · ${p.stockId}`,
      68,
      262,
      { size: 18, mono: true, width: 1110 },
    ) +
    t("#ideaIA · Creativito", 68, 301, {
      size: 22,
      color: "#74439b",
      mono: true,
    });
  out +=
    '<rect x="1230" y="110" width="620" height="200" fill="#dec2fa" stroke="#74439b" stroke-width="2"/>';
  out +=
    t(en ? "The idea" : "La idea", 1252, 145, {
      size: 24,
      bold: true,
      width: 565,
      color: "#74439b",
    }) +
    t(p.resumen || p.titulo, 1252, 179, { size: 20, width: 565, lines: 5 });
  geometria(acciones.length).forEach((g, i) => {
    const a = acciones[i],
      x = g.x,
      y = g.y,
      w = g.w;
    out +=
      `<rect x="${x}" y="${y}" width="${w}" height="${g.h}" fill="#f8f4fc" stroke="#74439b" stroke-width="2"/><circle cx="${x + 29}" cy="${y + 28}" r="19" fill="#74439b"/>` +
      t(String(i + 1), x + 22, y + 35, { size: 22, color: "#fff", bold: true });
    out += `<g transform="translate(${x + w - 39},${y + 16})">${icono(local(a.accion, l))}</g>`;
    out += t(`${en ? "What" : "Qué"}: ${local(a.accion, l)}`, x + 56, y + 28, {
      size: 19,
      bold: true,
      width: w - 108,
      lines: 2,
    });
    const pata = local(a.pata, l);
    out +=
      `<rect x="${x + 12}" y="${y + 64}" width="${w - 24}" height="27" rx="5" fill="${CHIPS[pata]}"/>` +
      t(`${en ? "Branch" : "Pata"}: ${pata}`, x + 20, y + 84, {
        size: 17,
        bold: true,
        width: w - 40,
        color: pata === "studio" ? "#222" : "#fff",
      });
    out += t(
      `${en ? "Who" : "Quién"}: ${local(a.responsable, l)}`,
      x + 14,
      y + 116,
      { size: 18, width: w - 28 },
    );
    out += t(
      `${en ? "When" : "Cuándo"}: ${local(a.inicio, l)} → ${local(a.entrega, l)}`,
      x + 14,
      y + 144,
      { size: 16, mono: true, width: w - 28, lines: 2 },
    );
    out += t(
      `✓ ${en ? "Done when" : "Hecho cuando"}: ${local(a.criterio, l)}`,
      x + 14,
      y + 191,
      { size: 18, width: w - 28, lines: 2 },
    );
    if (i < acciones.length - 1 && geometria(acciones.length)[i + 1]?.y === y)
      out += t("▶", x + w + 1, y + 120, {
        size: 20,
        color: "#ffff00",
        width: 20,
      });
  });
  out +=
    '<rect x="68" y="837" width="800" height="88" fill="#ffffcc" stroke="#808080"/>';
  out +=
    t(en ? "First assignment" : "Primer encargo", 84, 864, {
      size: 20,
      bold: true,
      width: 760,
    }) +
    t(local(p.primerEncargo, l), 84, 893, { size: 18, width: 760, lines: 2 });
  out += t(en ? "Legends" : "Leyendas", 906, 850, {
    size: 20,
    bold: true,
    width: 930,
    color: "#74439b",
  });
  (p.leyendas || [])
    .slice(0, 8)
    .forEach(
      (a, i) =>
        (out += t(
          `${a.persona}: ${local(a.respuesta, l)}`,
          906 + (i % 2) * 470,
          875 + Math.floor(i / 2) * 25,
          { size: 16, width: 450 },
        )),
    );
  // Inline vector portrait: Creativito’s beret, glasses and smile; no remote image dependencies.
  out +=
    '<g transform="translate(77,944)"><circle cx="25" cy="24" r="23" fill="#dec2fa" stroke="#74439b" stroke-width="2"/><path d="M1 13Q5-12 44 3l6 13Z" fill="#74439b"/><path d="M10 23h12v8H10Z M28 23h12v8H28Z M22 26h6 M17 38q9 7 17-1" fill="none" stroke="#74439b" stroke-width="2"/></g>';
  out += t(
    en
      ? "Drawn by Creativito · Admira’s graphic designer"
      : "Dibujado por Creativito · diseñador gráfico de Admira",
    144,
    974,
    { size: 22, width: 1620, color: "#74439b" },
  );
  out +=
    '<rect x="0" y="1040" width="1920" height="40" fill="#c0c0c0" stroke="#fff" stroke-width="3"/>';
  out += t(
    en
      ? "Draft for Carlos’s review · unpublished"
      : "Borrador para revisión de Carlos · sin publicar",
    40,
    1068,
    { size: 20, mono: true, width: 1800 },
  );
  return out + "</svg>";
}
/** Portable PDF with readable pages and an embedded, versioned action manifest.
 * Manifest is the source for the sheet, never inferred from pixels or paid AI. */
export function planPdf(p) {
  if (contieneSecretoIdea(JSON.stringify(p))) throw new Error("Datos privados");
  const manifest = { v: 1, acciones: validarAcciones(p.acciones) };
  const plain = textoPlanIA(p)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/→/g, " -> ")
    .replace(/[^\x20-\xff\n]/g, " ");
  const rows = plain.split("\n").flatMap((x) => lineas(x, 95, 30));
  const pages = [];
  for (let i = 0; i < rows.length; i += 48) pages.push(rows.slice(i, i + 48));
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  const kids = [];
  for (const rows of pages) {
    const n = objs.length + 1;
    kids.push(n + " 0 R");
    const stream =
      "BT /F1 10 Tf 40 800 Td 14 TL " +
      rows
        .map(
          (r, i) =>
            (i ? "T* " : "") + "(" + r.replace(/[\\()]/g, "\\$&") + ") Tj",
        )
        .join("\n") +
      " ET";
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${n + 1} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }
  objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(" ")}] >>`;
  let doc = "%PDF-1.4\n",
    offsets = [0];
  objs.forEach((v, i) => {
    offsets.push(doc.length);
    doc += `${i + 1} 0 obj\n${v}\nendobj\n`;
  });
  const start = doc.length;
  doc +=
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((x) => String(x).padStart(10, "0") + " 00000 n \n")
      .join("") +
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return Uint8Array.from(doc + "%ADMIRA-IDEAIA-V1 " + btoa(bin) + "\n", (c) =>
    c.charCodeAt(0),
  );
}
export function accionesPdf(bytes) {
  const raw = new TextDecoder().decode(bytes);
  if (!raw.startsWith("%PDF-")) throw new Error("Solo PDF");
  if (
    /\/JavaScript|\/JS\b|\/Launch|\/EmbeddedFile|\/OpenAction|\/AA\b/i.test(raw)
  )
    throw new Error("PDF activo no admitido");
  if (contieneSecretoIdea(raw)) throw new Error("PDF con datos privados");
  const m = /%ADMIRA-IDEAIA-V1 ([A-Za-z0-9+/=]+)/.exec(raw);
  if (!m)
    throw new Error(
      "Adjunta un PDF del plan con manifiesto de acciones ADMIRA-IDEAIA-V1",
    );
  const d = JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)),
    ),
  );
  if (d.v !== 1) throw new Error("Versión del plan desconocida");
  return validarAcciones(d.acciones);
}
