/** Text PDFs are parsed locally in the Worker, never sent to a relay or model. */
import { accionesPdf, validarAcciones } from "./win95-idea-howto-lib.mjs";
import { contieneSecretoIdea } from "./win95-ideas-lib.mjs";
export function accionesDeTexto(text) {
  if (contieneSecretoIdea(text)) throw new Error("PDF con datos privados");
  // Text plan interchange: Acción | Pata | Responsable | Inicio | Entrega | Criterio.
  const section = String(text).split(
    /(?=Steve Jobs:|Leyendas:|Legends:|Primer encargo:|First assignment:)/,
  )[0];
  const rows = section
    .split(/(?:^|\n)(?=\d+[.)]\s)/)
    .filter((s) => /^\d+[.)]\s/.test(s.trim()))
    .map((s) => s.replace(/\s*\n\s*/g, " ").trim());
  const acciones = rows.map((s) => {
    const c = s.replace(/^\d+[.)]\s*/, "").split(/\s*\|\s*/);
    if (c.length === 5 && /→|->/.test(c[3])) {
      const d = c[3].split(/→|->/);
      c.splice(3, 1, ...d.map((s) => s.trim()));
    }
    if (c.length !== 6)
      throw new Error(
        "Cada acción del PDF necesita: acción | pata | responsable | inicio | entrega | criterio",
      );
    const [accion, pata, responsable, inicio, entrega, criterio] = c;
    return {
      accion,
      pata: pata.replace(/^admira\./, "").toLowerCase(),
      responsable,
      inicio,
      entrega,
      criterio,
    };
  });
  return validarAcciones(acciones);
}
export async function leerAccionesPdf(bytes) {
  try {
    return accionesPdf(bytes);
  } catch (e) {
    if (!/manifiesto/.test(e.message)) throw e;
  }
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes.slice(), {
    isEvalSupported: false,
    useSystemFonts: false,
    maxImageSize: 1,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    if (pdf.numPages > 20) throw new Error("Máximo 20 páginas de plan");
    const { text } = await extractText(pdf, {
      mergePages: true,
      pages: Array.from({ length: pdf.numPages }, (_, i) => i + 1),
    });
    if (text.length > 100000) throw new Error("Plan demasiado largo");
    return accionesDeTexto(text);
  } finally {
    await pdf.loadingTask.destroy();
  }
}
