/**
 * Niveles de programación del hackeo (Carlos t1305u, 3-dic-2026): el mismo código real de cada proyecto se
 * puede ver como ORIGINAL, o como una REPRESENTACIÓN en Go (alto nivel/servicios), Rust (sistemas) o
 * Ensamblador x86-64 (bajo nivel). NO es código real ni compila: es una traducción heurística, línea a línea,
 * del código real que se está tecleando (mismas funciones, variables, condiciones y llamadas), y así se
 * rotula siempre en la interfaz. Pura y determinista (sin DOM, sin red, sin aleatoriedad).
 *
 * No toca ninguna cifra: el Σ de líneas y el desglose por lenguaje salen del corpus real (index.json).
 * La entrada ya viene filtrada (sin claves, IPs ni MACs); la salida se vuelve a filtrar con lineaSegura.
 */
import { lineaSegura, NIVELES, nivelValido, normalizarNivel } from "./win95-hackeo-lib.mjs?v=20261203-niveles";

export const NIVEL_ETIQUETA = Object.freeze({ original: "Original", go: "Go", rust: "Rust", asm: "ASM" });
export const NIVEL_DESCRIPCION = Object.freeze({
  original: "código real del proyecto",
  go: "representación en Go · alto nivel · no es código real",
  rust: "representación en Rust · sistemas · no es código real",
  asm: "representación en ensamblador x86-64 · bajo nivel · no es código real",
});
export { NIVELES, nivelValido, normalizarNivel };

const sentencias = (s) => { const out = []; let d = 0, q = "", cur = ""; for (const ch of s) { if (q) { cur += ch; if (ch === q) q = ""; continue; } if (ch === '"' || ch === "'" || ch === "`") { q = ch; cur += ch; continue; } if ("([{".includes(ch)) d++; if (")]}".includes(ch)) d--; if (ch === ";" && d === 0) { if (cur.trim()) out.push(cur.trim()); cur = ""; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
const PALABRAS = new Set(["if", "for", "while", "switch", "catch", "function", "return", "else", "do", "with", "super", "typeof"]);
const EXT_MODO = { js: "js", mjs: "js", cjs: "js", jsx: "js", ts: "js", tsx: "js", swift: "js", kt: "js", java: "js", go: "js", rs: "js", php: "js", rb: "js", vue: "js", svelte: "js",
  py: "py", sh: "sh", css: "css", scss: "css", html: "html", htm: "html", sql: "sql" };

// ───────────────────────── análisis: línea real → intención (IR) ─────────────────────────
const nombres = (ps) => String(ps || "").split(",").map((p) => (p.replace(/=.*$/, "").replace(/:.*$/, "").replace(/[.{}[\]?]/g, "").trim().match(/[\w$]+/) || [""])[0]).filter(Boolean).slice(0, 4);
const limpiaFin = (s) => s.replace(/;\s*$/, "").trim();

/** «if (cond) resto» → { cond, resto } con el paréntesis bien cerrado (o null si no es de una línea). */
function unaLinea(t, palabra) {
  const m = t.match(new RegExp("^" + palabra + "\\s*\\("));
  if (!m) return null;
  let d = 0, i = m[0].length - 1, q = "";
  for (; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === q) q = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { q = ch; continue; }
    if (ch === "(") d++; else if (ch === ")" && --d === 0) break;
  }
  if (d !== 0 || i >= t.length) return null;
  let resto = t.slice(i + 1).trim();
  const cond = t.slice(m[0].length, i);
  if (!resto || resto === "{") return null;
  if (/^\{.*\}$/.test(resto)) resto = resto.slice(1, -1).trim();
  else if (resto.startsWith("{")) return null;
  return resto ? { cond, resto: resto.replace(/;\s*$/, "") } : null;
}

function parsearJs(t, st) {
  if (/^\/\//.test(t)) return { k: "comment", t: t.replace(/^\/\/+\s?/, "") };
  if (/^\/\*+/.test(t)) return { k: "comment", t: t.replace(/^\/\*+\s?|\s*\*\/\s*$/g, "") };
  if (/^\*+\/?\s*/.test(t) && st.enBloqueComentario) return { k: "comment", t: t.replace(/^\*+\/?\s?/, "") };
  t = t.replace(/^export\s+(default\s+)?/, "").replace(/^(public|private|protected|static|override|final|open)\s+/g, "");
  let m;
  if ((m = t.match(/^import\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/)) || (m = t.match(/^(?:const|let|var)\s+[^=]+=\s*require\(\s*['"]([^'"]+)['"]\s*\)/))) return { k: "import", p: m[1] };
  if ((m = t.match(/^(?:async\s+)?function\*?\s*([\w$]*)\s*\(([^)]*)\)[^{]*\{?\s*$/)) && m[1]) return { k: "fn", name: m[1], params: nombres(m[2]) };
  if ((m = t.match(/^(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:function\s*)?\(([^)]*)\)\s*(?:=>)?\s*\{\s*$/))) return { k: "fn", name: m[1], params: nombres(m[2]) };
  if ((m = t.match(/^(?:func|fun|def|fn)\s+(?:\([^)]*\)\s*)?([\w$]+)\s*\(([^)]*)\)[^{]*\{?\s*$/))) return { k: "fn", name: m[1], params: nombres(m[2]) };
  if ((m = t.match(/^(?:async\s+)?([\w$]+)\s*\(([^)]*)\)\s*\{\s*$/)) && !PALABRAS.has(m[1])) return { k: "fn", name: m[1], params: nombres(m[2]) };
  if ((m = t.match(/^(?:class|struct|interface|enum|type)\s+([\w$]+)/))) return { k: "class", name: m[1] };
  let cierra = false;
  if (/^\}\s*(else|catch|finally|while)\b/.test(t)) { cierra = true; t = t.replace(/^\}\s*/, ""); }
  if ((m = t.match(/^else\s+if\s*\((.*)\)\s*\{?$/))) return { k: "if", tipo: "elif", cond: m[1], cierra };
  if ((m = t.match(/^else\s*\{?$/))) return { k: "if", tipo: "else", cond: "", cierra };
  if ((m = t.match(/^catch\s*(?:\(\s*([\w$]*)\s*\))?\s*\{?$/))) return { k: "catch", e: m[1] || "e", cierra };
  if (/^finally\s*\{?$/.test(t)) return { k: "finally", cierra };
  if ((m = t.match(/^if\s*\((.*)\)\s*\{\s*$/)) && unaLinea(t, "if") === null) return { k: "if", tipo: "if", cond: m[1] };
  if ((m = unaLinea(t, "if"))) return { k: "ifuna", cond: m.cond, resto: m.resto };
  if ((m = unaLinea(t, "for"))) {
    const f = m.cond.match(/^\s*(?:const|let|var)?\s*([\w$]+)\s+(of|in)\s+(.*)$/);
    return f ? { k: "for", forma: f[2], v: f[1], it: f[3], inline: m.resto } : { k: "forUna", cab: m.cond, resto: m.resto };
  }
  if ((m = t.match(/^for\s*(?:await\s*)?\(\s*(?:const|let|var)?\s*([\w$]+)\s+(of|in)\s+(.*)\)\s*\{?$/))) return { k: "for", forma: m[2], v: m[1], it: m[3] };
  if ((m = t.match(/^for\s*\(\s*(?:let|var|const)?\s*([\w$]+)\s*=\s*([^;]+);\s*\1\s*<=?\s*([^;]+);[^)]*\)\s*\{?$/))) return { k: "for", forma: "rango", v: m[1], desde: m[2], hasta: m[3] };
  if ((m = t.match(/^for\s*\((.*)\)\s*\{?$/))) return { k: "for", forma: "c", cabecera: m[1] };
  if ((m = t.match(/^while\s*\((.*)\)\s*\{?$/))) return { k: "while", cond: m[1] };
  if ((m = t.match(/^switch\s*\((.*)\)\s*\{?$/))) return { k: "switch", x: m[1] };
  if ((m = t.match(/^case\s+(.+?):\s*(.*)$/))) return { k: "case", v: m[1], resto: m[2] };
  if (/^default\s*:/.test(t)) return { k: "case", v: null, resto: "" };
  if (/^try\s*\{?$/.test(t)) return { k: "try" };
  if ((m = t.match(/^return\b\s*(.*)$/))) { const x = m[1]; return /[{[(]\s*$/.test(x) ? { k: "ret", x: x.replace(/\s*[{[(]\s*$/, ""), abre: x.trim().slice(-1) } : { k: "ret", x: limpiaFin(x) }; }
  if ((m = t.match(/^throw\s+(.*)$/))) return { k: "throw", x: limpiaFin(m[1]) };
  if (/^break;?$/.test(t)) return { k: "brk" };
  if (/^continue;?$/.test(t)) return { k: "cont" };
  if ((m = t.match(/^[}\])]\s*(.*)$/))) return { k: "close", resto: m[1] };
  if ((m = t.match(/^(?:const|let|var|val)\s+(\{[^}]*\}|\[[^\]]*\]|[\w$]+)\s*(?::[^=]+)?=\s*(.*)$/))) {
    const rhs = m[2]; const abre = /[{[(]\s*$/.test(rhs) && !/=>\s*\{\s*$/.test(rhs) ? rhs.trim().slice(-1) : "";
    if (/(=>|function\s*\([^)]*\))\s*\{\s*$/.test(rhs)) return { k: "var", nombres: [m[1]], rhs: rhs.replace(/\{\s*$/, "").trim(), abre: "{", cierre: true, reg: m[0] };
    return { k: "var", nombres: m[1].replace(/[{}[\]]/g, "").split(",").map((s) => s.trim()).filter(Boolean), rhs: abre ? rhs.replace(/\s*[{[(]\s*$/, "") : limpiaFin(rhs), abre, destruct: /^[{[]/.test(m[1]) };
  }
  if ((m = t.match(/^([\w$"']+)\s*:\s*(.+?),?$/)) && st.pila[st.pila.length - 1] === "lit" && !/^(case|default)\b/.test(t)) return { k: "field", key: m[1].replace(/["']/g, ""), val: m[2].replace(/\s*[{[]\s*$/, ""), abre: /[{[]\s*$/.test(m[2]) };
  if ((m = t.match(/^([\w$.[\]]+)\s*(=|\+=|-=|\*=|\/=|\|\|=|\?\?=)\s*(.*)$/)) && !/^[=>]/.test(m[3])) return { k: "assign", lhs: m[1], op: m[2], rhs: limpiaFin(m[3]) };
  if (/\(.*\)?\s*[;,]?$|^\.[\w$]+\(/.test(t) && /[\w$)\]]/.test(t)) return { k: "call", e: t, abreFn: /(=>|function\s*\([^)]*\))\s*\{\s*$/.test(t) };
  return { k: "other", t };
}

function parsearPy(t) {
  if (/^#/.test(t)) return { k: "comment", t: t.replace(/^#+!?\s?/, "") };
  if (/^("""|''')/.test(t) || /^["'][^"']*["']$/.test(t)) return { k: "comment", t: t.replace(/^("""|'''|"|')|("""|'''|"|')$/g, "") };
  let m;
  if (/^@/.test(t)) return { k: "comment", t: "decorador " + t.slice(1) };
  if ((m = t.match(/^(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/))) return { k: "import", p: (m[1] || m[2]).replace(/\./g, "/") };
  if ((m = t.match(/^(?:async\s+)?def\s+([\w]+)\s*\(([^)]*)\).*:\s*$/))) return { k: "fn", name: m[1], params: nombres(m[2]).filter((p) => p !== "self"), py: true };
  if ((m = t.match(/^class\s+(\w+)/))) return { k: "class", name: m[1], py: true };
  if ((m = t.match(/^elif\s+(.*):\s*$/))) return { k: "if", tipo: "elif", cond: m[1], py: true };
  if ((m = t.match(/^else\s*:\s*$/))) return { k: "if", tipo: "else", cond: "", py: true };
  if ((m = t.match(/^if\s+(.*):\s*$/))) return { k: "if", tipo: "if", cond: m[1], py: true };
  if ((m = t.match(/^for\s+([\w, ]+)\s+in\s+(.*):\s*$/))) return { k: "for", forma: "of", v: m[1].split(",")[m[1].includes(",") ? 1 : 0].trim(), it: m[2], py: true };
  if ((m = t.match(/^while\s+(.*):\s*$/))) return { k: "while", cond: m[1], py: true };
  if (/^try\s*:\s*$/.test(t)) return { k: "try", py: true };
  if ((m = t.match(/^except\s*(?:[\w.]+\s*)?(?:as\s+(\w+))?\s*:\s*$/))) return { k: "catch", e: m[1] || "e", py: true };
  if (/^finally\s*:\s*$/.test(t)) return { k: "finally", py: true };
  if ((m = t.match(/^with\s+(.*?)(?:\s+as\s+(\w+))?\s*:\s*$/))) return { k: "if", tipo: "if", cond: m[1], py: true, con: m[2] || "" };
  if ((m = t.match(/^return\b\s*(.*)$/))) return { k: "ret", x: m[1] };
  if ((m = t.match(/^raise\s*(.*)$/))) return { k: "throw", x: m[1] };
  if ((m = t.match(/^assert\s+(.*?)(?:\s*,\s*[^=<>!]*)?$/))) return { k: "call", e: "assert(" + (trozosArgs(m[1])[0] || m[1]) + ")" };
  if (/^pass$/.test(t)) return { k: "comment", t: "pass" };
  if (/^break$/.test(t)) return { k: "brk" };
  if (/^continue$/.test(t)) return { k: "cont" };
  if ((m = t.match(/^([\w]+(?:\s*,\s*[\w]+)+)\s*=\s*(.*)$/))) return { k: "var", nombres: m[1].split(",").map((s) => s.trim()), rhs: m[2], abre: "", destruct: true };
  if ((m = t.match(/^([\w.[\]"']+)\s*(=|\+=|-=)\s*(.*)$/)) && !/^=/.test(m[3])) return /^[\w]+$/.test(m[1]) ? { k: "var", nombres: [m[1]], rhs: m[3], abre: "" } : { k: "assign", lhs: m[1], op: m[2], rhs: m[3] };
  return { k: "call", e: t };
}

function parsearSh(t) {
  if (/^#/.test(t)) return { k: "comment", t: t.replace(/^#+!?\s?/, "") };
  let m;
  if ((m = t.match(/^(?:function\s+)?([\w-]+)\s*(?:\(\))?\s*\{\s*$/)) && !/^(if|then|do|else)$/.test(m[1])) return { k: "fn", name: m[1].replace(/-/g, "_"), params: [] };
  if ((m = t.match(/^(?:elif|else\s+if)\s+(.*?);?\s*then$/))) return { k: "if", tipo: "elif", cond: m[1], cierra: true };
  if (/^else$/.test(t)) return { k: "if", tipo: "else", cond: "", cierra: true };
  if ((m = t.match(/^if\s+(.*?);?\s*then$/))) return { k: "if", tipo: "if", cond: m[1] };
  if ((m = t.match(/^for\s+(\w+)\s+in\s+(.*?);?\s*do$/))) return { k: "for", forma: "of", v: m[1], it: m[2] };
  if ((m = t.match(/^while\s+(.*?);?\s*do$/))) return { k: "while", cond: m[1] };
  if (/^(fi|done|esac|\})$/.test(t)) return { k: "close", resto: "" };
  if (/^(then|do)$/.test(t)) return { k: "comment", t: t };
  if ((m = t.match(/^(?:export\s+|local\s+|readonly\s+)?([A-Za-z_]\w*)=(.*)$/))) return { k: "var", nombres: [m[1]], rhs: m[2], abre: "" };
  if ((m = t.match(/^return\s*(\d*)/))) return { k: "ret", x: m[1] };
  if (/^(set|shopt|trap)\b/.test(t)) return { k: "comment", t };
  return { k: "cmd", t };
}

function parsearCss(t) {
  if (/^\/\*/.test(t)) return { k: "comment", t: t.replace(/^\/\*+\s?|\s*\*\/\s*$/g, "") };
  let m;
  if ((m = t.match(/^(.*?)\{\s*$/)) && m[1].trim()) return { k: "rule", sel: m[1].trim().replace(/\s+/g, " ").slice(0, 60) };
  if (/^\}/.test(t)) return { k: "close", resto: "", css: true };
  if ((m = t.match(/^([-\w]+)\s*:\s*(.*?);?\s*$/))) return { k: "prop", name: m[1], val: m[2].replace(/!important/, "").trim().slice(0, 60) };
  return { k: "other", t };
}

function parsearHtml(t, st) {
  if (/^<!--/.test(t)) return { k: "comment", t: t.replace(/^<!--\s?|\s*-->\s*$/g, "") };
  if (/^<!doctype/i.test(t)) return { k: "comment", t: "doctype html" };
  let m;
  if ((m = t.match(/^<\/([\w-]+)\s*>/))) return { k: "tagfin", name: m[1] };
  if ((m = t.match(/^<([a-zA-Z][\w-]*)\b([^>]*)>(.*)$/))) {
    const at = {}; for (const a of m[2].matchAll(/\s([\w:-]+)\s*=\s*"([^"]*)"/g)) at[a[1]] = a[2];
    return { k: "tag", name: m[1].toLowerCase(), attrs: at, resto: m[3].replace(/<[^>]*>/g, "").trim(), cierra: /<\/[\w-]+>\s*$/.test(m[3]) || /\/>\s*$/.test(t) || /^(meta|link|br|hr|img|input)$/i.test(m[1]) };
  }
  if (/^[^<>]*$/.test(t)) return { k: "text", t };
  return { k: "other", t };
}

/** Líneas reales (con las cabeceras « // ─── ruta ─── » de lineasDeProyecto) → lista de { ind, ir }. */
export function analizar(lineas) {
  const out = [];
  const st = { modo: "js", base: "js", pila: [], pyIndent: [], enBloqueComentario: false };
  for (const crudo of lineas) {
    const linea = String(crudo == null ? "" : crudo);
    const h = linea.match(/^\/\/ ─── (.+) ───$/);
    if (h) {
      while (st.pyIndent.length) out.push({ ind: " ".repeat(st.pyIndent.pop()), ir: { k: "close", resto: "" } });
      const ext = (h[1].match(/\.([A-Za-z0-9]+)$/) || [, ""])[1].toLowerCase();
      st.modo = st.base = EXT_MODO[ext] || "js"; st.pila = []; st.pyIndent = []; st.enBloqueComentario = false;
      out.push({ ind: "", ir: { k: "header", path: h[1], modo: st.base } });
      continue;
    }
    const ind = (linea.match(/^\s*/) || [""])[0], t = linea.trim();
    if (!t) { out.push({ ind: "", ir: { k: "blank" } }); continue; }
    if (st.base === "html") {
      if (/^<script\b/i.test(t) && !/<\/script>/i.test(t) && !/\bsrc=/.test(t)) { st.modo = "js"; st.pila = []; out.push({ ind, ir: { k: "tag", name: "script", attrs: {}, resto: "", cierra: false } }); continue; }
      if (/^<style\b/i.test(t) && !/<\/style>/i.test(t)) { st.modo = "css"; out.push({ ind, ir: { k: "tag", name: "style", attrs: {}, resto: "", cierra: false } }); continue; }
      if (/^<\/(script|style)>/i.test(t)) { st.modo = "html"; out.push({ ind, ir: { k: "tagfin", name: t.match(/^<\/(\w+)/)[1].toLowerCase() } }); continue; }
    }
    const modo = st.modo;
    if (modo === "html" && !/^<!/.test(t)) {
      const toks = t.match(/<\/?[a-zA-Z][^>]*>|[^<]+/g) || [];
      if (toks.length > 1) {
        for (const tk of toks) { const ir = parsearHtml(tk.trim(), st); if (tk.trim()) out.push({ ind, ir }); }
        continue;
      }
    }
    if (modo === "py") {
      const n = ind.replace(/\t/g, "  ").length;
      const un = !/:\s*$/.test(t) && t.match(/^(if|for|while)\b(.*?):\s+(\S.*)$/);
      if (un && !/^(["'])/.test(un[3])) {
        const cab = parsearPy(un[1] + un[2] + ":");
        const cuerpo = sentencias(un[3]);
        const cierran0 = []; while (st.pyIndent.length && n <= st.pyIndent[st.pyIndent.length - 1]) cierran0.push(st.pyIndent.pop());
        for (const top of cierran0) out.push({ ind: " ".repeat(top), ir: { k: "close", resto: "" } });
        if (cab.k === "if") { out.push({ ind, ir: { k: "ifuna", cond: un[2].trim(), resto: cuerpo.join("; ") } }); continue; }
        out.push({ ind, ir: cab }); for (const s of cuerpo) out.push({ ind: ind + "  ", ir: parsearPy(s) }); out.push({ ind, ir: { k: "close", resto: "" } });
        continue;
      }
      if (!/:\s*$/.test(t) && sentencias(t).length > 1) {
        const cierran0 = []; while (st.pyIndent.length && n <= st.pyIndent[st.pyIndent.length - 1]) cierran0.push(st.pyIndent.pop());
        for (const top of cierran0) out.push({ ind: " ".repeat(top), ir: { k: "close", resto: "" } });
        for (const s of sentencias(t)) out.push({ ind, ir: parsearPy(s) });
        continue;
      }
      const ir = parsearPy(t);
      const continuacion = ir.k === "catch" || ir.k === "finally" || (ir.k === "if" && ir.tipo !== "if");
      const cierran = [];
      while (st.pyIndent.length && n <= st.pyIndent[st.pyIndent.length - 1]) cierran.push(st.pyIndent.pop());
      cierran.forEach((top, i) => {
        if (i === cierran.length - 1 && continuacion && top === n) ir.cierra = true;
        else out.push({ ind: " ".repeat(top), ir: { k: "close", resto: "" } });
      });
      out.push({ ind, ir });
      if (/:\s*$/.test(t) && ["fn", "class", "if", "for", "while", "try", "catch", "finally"].includes(ir.k)) st.pyIndent.push(n);
      continue;
    }
    let ir;
    if (modo === "sh") ir = parsearSh(t);
    else if (modo === "css") ir = parsearCss(t);
    else if (modo === "html") ir = parsearHtml(t, st);
    else if (modo === "sql") ir = { k: "sql", t };
    else {
      ir = parsearJs(t, st);
      if (/^\/\*/.test(t) && !/\*\//.test(t)) st.enBloqueComentario = true; else if (/\*\//.test(t)) st.enBloqueComentario = false;
      // pila de literales (para reconocer «clave: valor»)
      if (ir.cierra || ir.k === "close") st.pila.pop();
      if (ir.k !== "close") {
        if ((ir.k === "var" || ir.k === "ret" || ir.k === "field") && (ir.abre === "{" || ir.abre === "[")) st.pila.push("lit");
        else if (ir.k === "var" && ir.cierre) st.pila.push("blk");
        else if (["fn", "class", "if", "for", "while", "switch", "try", "catch", "finally"].includes(ir.k) && !ir.inline) st.pila.push("blk");
        else if (ir.k === "call" && /[{[(]\s*$/.test(t)) st.pila.push(/\{\s*$/.test(t) && !ir.abreFn ? "lit" : "blk");
      }
    }
    out.push({ ind, ir });
  }
  while (st.pyIndent.length) out.push({ ind: " ".repeat(st.pyIndent.pop()), ir: { k: "close", resto: "" } });
  return out;
}

// ───────────────────────── expresiones (JS/Python → Go/Rust) ─────────────────────────
const snake = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const hash6 = (s) => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, "0").slice(0, 6); };
const trunc = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + "…" : String(s));
const slug = (s) => String(s).replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "x";

function ex(s, N) {
  let x = String(s == null ? "" : s).trim().replace(/;\s*$/, "");
  const rust = N === "rust";
  // plantillas `a ${b} c`, f-strings
  x = x.replace(/`([^`]*)`/g, (_, c) => {
    const args = []; const fmt = c.replace(/\$\{([^}]*)\}/g, (_m, e) => { args.push(e); return rust ? "{}" : "%v"; });
    return args.length ? (rust ? 'format!("' : 'fmt.Sprintf("') + fmt.replace(/"/g, '\\"') + '", ' + args.join(", ") + ")" : '"' + fmt.replace(/"/g, '\\"') + '"';
  });
  x = x.replace(/\bf(["'])((?:(?!\1).)*)\1/g, (_, q, c) => {
    const args = []; const fmt = c.replace(/\{([^}]*)\}/g, (_m, e) => { args.push(e); return rust ? "{}" : "%v"; });
    return (rust ? 'format!("' : 'fmt.Sprintf("') + fmt.replace(/"/g, '\\"') + '"' + (args.length ? ", " + args.join(", ") : "") + ")";
  });
  const OPD = "(\"[^\"]*\"|'[^']*'|[\\w$.\\[\\]]+(?:\\([^()]*\\))?)";
  x = x.replace(new RegExp(OPD + "\\s+not\\s+in\\s+" + OPD, "g"), (m, a, b) => (rust ? `!${b}.contains(&${a})` : `!slices.Contains(${b}, ${a})`))
    .replace(new RegExp(OPD + "\\s+in\\s+" + OPD + "(?![\\w(])", "g"), (m, a, b) => (rust ? `${b}.contains(&${a})` : `slices.Contains(${b}, ${a})`));
  const trozos = x.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/);
  x = trozos.map((p, i) => {
    if (i % 2) { const q = p[0], inner = p.slice(1, -1); return q === "'" && !inner.includes('"') ? '"' + inner + '"' : p; }
    let c = p;
    c = c.replace(/\bis\s+not\s+(None|nil|null)\b/g, rust ? "!= None" : "!= nil").replace(/\bis\s+(None|nil|null)\b/g, rust ? "== None" : "== nil").replace(/===/g, "==").replace(/!==/g, "!=").replace(/\bnull\b|\bundefined\b|\bNone\b/g, rust ? "None" : "nil")
      .replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false").replace(/\band\b/g, "&&").replace(/\bor\b/g, "||").replace(/\bnot\s+/g, "!")
      .replace(/\bis\s+not\s+nil\b|\bis\s+not\s+None\b/g, "!= " + (rust ? "None" : "nil")).replace(/\bis\s+nil\b/g, "== nil")
      .replace(/\bawait\s+/g, "").replace(/\bnew\s+(\w+)\s*\(/g, rust ? "$1::new(" : "New$1(")
      .replace(/\bconsole\.(?:log|info|warn|error|debug)\(/g, rust ? "println!(" : "fmt.Println(").replace(/\bprint\(/g, rust ? "println!(" : "fmt.Println(")
      .replace(/\bJSON\.stringify\(/g, rust ? "serde_json::to_string(" : "json.Marshal(").replace(/\bJSON\.parse\(/g, rust ? "serde_json::from_str(" : "json.Unmarshal(")
      .replace(/\bMath\.(\w+)\(/g, rust ? "f64::$1(" : (m, f) => "math." + cap(f) + "(").replace(/\bDate\.now\(\)/g, rust ? "now_ms()" : "time.Now().UnixMilli()")
      .replace(/\bthis\./g, rust ? "self." : "s.").replace(/\bself\./g, rust ? "self." : "s.")
      .replace(/([A-Za-z_$][\w$.]*)\.length\b/g, rust ? "$1.len()" : "len($1)").replace(/\blen\(([\w$.]+)\)/g, rust ? "$1.len()" : "len($1)")
      .replace(/\bfunction\s*\(([^)]*)\)/g, (m, a) => (rust ? "|" + a + "|" : "func(" + (a.trim() ? a + " any" : "") + ")"))
      .replace(/\(([^()]*)\)\s*=>\s*/g, (m, a) => (rust ? "|" + a + "| " : "func(" + (a.trim() ? a + " any" : "") + ") any { return "))
      .replace(/\b([\w$]+)\s*=>\s*/g, (m, a) => (rust ? "|" + a + "| " : "func(" + a + " any) any { return "));
    if (rust) c = c.replace(/([a-z0-9])([A-Z])/g, (m, u, v) => u + "_" + v.toLowerCase());
    return c;
  }).join("");
  if (rust) x = x.replace(/println!\(format!\((.*)\)\)/, "println!($1)");
  // la función anónima de Go con expresión: cierra su « }» donde acaba la expresión (coma o paréntesis sin abrir)
  if (!rust) {
    const M = " any { return ";
    for (let i = x.indexOf(M); i >= 0; i = x.indexOf(M, i + M.length + 1)) {
      let d = 0, j = i + M.length;
      if (/\{\s*$/.test(x.slice(0, i + 1)) && false) continue;
      for (; j < x.length; j++) { const ch = x[j]; if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) { if (d === 0) break; d--; } else if (ch === "," && d === 0) break; }
      x = x.slice(0, j) + " }" + x.slice(j);
    }
  }
  return x;
}
const sinParen = (c) => { const s = String(c).trim(); return /^\((.*)\)$/.test(s) && (s.match(/\(/g) || []).length === (s.match(/\)/g) || []).length ? s.slice(1, -1) : s; };
const cx = (c, N) => ex(sinParen(c), N);

// ───────────────────────── Go y Rust ─────────────────────────
function renderGoRust(ir, ind, N) {
  const R = N === "rust", sc = R ? ";" : "";
  const L = (s) => [ind + s];
  const nom = (s) => (R ? snake(s) : s);
  const params = (ps) => (R ? ps.map((p) => snake(p) + ": &Valor").join(", ") : ps.length ? ps.join(", ") + " any" : "");
  switch (ir.k) {
    case "blank": return [""];
    case "header": { const stem = slug((ir.path.split("/").pop() || "").replace(/\.\w+$/, "")); return [`// ─── ${ir.path} → ${R ? "mod" : "package"} ${R ? snake(stem) : stem.toLowerCase()} ───`]; }
    case "comment": return L("// " + ir.t);
    case "import": return L(R ? "use " + (ir.p.replace(/\.\w+$/, "").replace(/^[./]+/, "").replace(/[^\w/]/g, "_").split("/").filter(Boolean).slice(-2).join("::") || "crate") + ";" : 'import "' + ir.p + '"');
    case "fn": return L(R ? `fn ${snake(ir.name)}(${params(ir.params)}) -> Valor {` : `func ${ir.name}(${params(ir.params)}) {`);
    case "class": return L(R ? `struct ${ir.name} {` : `type ${ir.name} struct {`);
    case "var": {
      if (ir.cierre) return L(R ? `let ${snake(ir.nombres[0])} = ${ex(ir.rhs, N)} {` : `${ir.nombres[0]} := ${ex(ir.rhs, N)} {`);
      const abre = ir.abre;
      if (ir.destruct) return L(R ? `let (${ir.nombres.map(snake).join(", ")}) = destructurar(${ex(ir.rhs, N)});` : `${ir.nombres.join(", ")} := destructurar(${ex(ir.rhs, N)})`);
      const nombre = nom(ir.nombres[0] || "_");
      if (abre) { const a = abre === "{" ? (R ? "Valor {" : "Valor{") : abre === "[" ? (R ? "vec![" : "[]Valor{") : "("; const r = ir.rhs && !/^\s*$/.test(ir.rhs) ? ex(ir.rhs, N) : ""; return L(R ? `let ${nombre} = ${r}${a}` : `${nombre} := ${r}${a}`); }
      const rhs = ex(ir.rhs, N);
      if (R) return L(`let ${nombre} = ${rhs};`);
      return L(ind === "" ? `var ${nombre} = ${rhs}` : `${nombre} := ${rhs}`);
    }
    case "if": {
      const c = cx(ir.cond, N), pre = ir.cierra ? "} " : "";
      if (ir.con !== undefined && ir.con !== "") return L(`${pre}{ // with ${c} as ${ir.con}`);
      if (ir.tipo === "else") return L(`${pre}else {`);
      return L(`${pre}${ir.tipo === "elif" ? "else if" : "if"} ${R && /^let\b/.test(c) ? c : c} {`);
    }
    case "ifuna": { const r = ir.resto.trim(); const rr = /^return\b/.test(r) ? (R ? "return " + ex(r.slice(6), N) + ";" : "return " + ex(r.slice(6), N)) : /^throw\b/.test(r) ? (R ? "return Err(" + ex(r.slice(5), N) + ".into());" : "panic(" + ex(r.slice(5), N) + ")") : ex(r, N) + sc; const tr = sentencias(r); const cuerpo = tr.length > 1 ? tr.map((s) => ex(s, N)).join("; ") + sc : rr.trim(); return L(`if ${cx(ir.cond, N)} { ${cuerpo} }`); }
    case "for": {
      const base = renderGoRust({ ...ir, k: "for_", inline: undefined }, ind, N);
      return ir.inline ? [base[0] + " " + ex(ir.inline, N) + sc + " }"] : base;
    }
    case "for_":
      if (ir.forma === "of") return L(R ? `for ${snake(ir.v)} in ${ex(ir.it, N)}.iter() {` : `for _, ${ir.v} := range ${ex(ir.it, N)} {`);
      if (ir.forma === "in") return L(R ? `for ${snake(ir.v)} in ${ex(ir.it, N)}.keys() {` : `for ${ir.v} := range ${ex(ir.it, N)} {`);
      if (ir.forma === "rango") return L(R ? `for ${snake(ir.v)} in ${ex(ir.desde, N)}..${ex(ir.hasta, N)} {` : `for ${ir.v} := ${ex(ir.desde, N)}; ${ir.v} < ${ex(ir.hasta, N)}; ${ir.v}++ {`);
      return L(R ? `loop { // ${ir.cabecera.replace(/\b(let|var|const)\s+/g, "")}` : `for ${ir.cabecera.replace(/\b(let|var|const)\s+/g, "")} {`);
    case "forUna": { const r = /^\s*(?:let|var|const)?\s*([\w$]+)\s*=\s*([^;]+);\s*\1\s*<=?\s*([^;]+);/.exec(ir.cab); const cab = r ? (R ? `${snake(r[1])} in ${ex(r[2], N)}..${ex(r[3], N)}` : ex(ir.cab.replace(/\b(let|var|const)\s+/g, ""), N)) : (R ? "x in iter" : ex(ir.cab.replace(/\b(let|var|const)\s+/g, ""), N)); return L(`for ${cab} { ${ex(ir.resto, N)}${sc} }`); }
    case "while": return L(R ? `while ${cx(ir.cond, N)} {` : `for ${cx(ir.cond, N)} {`);
    case "switch": return L(R ? `match ${ex(ir.x, N)} {` : `switch ${ex(ir.x, N)} {`);
    case "case": return ir.v === null ? L(R ? "_ => {" : "default:") : L(R ? `${ex(ir.v, N)} => {` : `case ${ex(ir.v, N)}:`);
    case "try": return L(R ? "let res = (|| -> Result<(), Error> {" : "err := run(func() error {");
    case "catch": return L(R ? `})(); if let Err(${snake(ir.e)}) = res {` : `}); if err != nil { // ${ir.e}`);
    case "finally": return L(R ? "}; { // finally" : "}; defer func() {");
    case "ret": {
      const abre = ir.abre ? (ir.abre === "{" ? (R ? " Valor {" : " Valor{") : ir.abre === "[" ? (R ? " vec![" : " []Valor{") : "(") : "";
      const x = ir.x ? " " + ex(ir.x, N) : "";
      return L("return" + x + abre + (R && !ir.abre ? ";" : ""));
    }
    case "throw": return L(R ? `return Err(${ex(ir.x, N)}.into());` : `panic(${ex(ir.x, N)})`);
    case "brk": return L("break" + sc);
    case "cont": return L("continue" + sc);
    case "close": return L(ir.css ? (R ? "estilos.push(estilo);" : "}") : "}" + (R ? ir.resto : ir.resto.replace(/;/g, "")));
    case "assign": {
      if (/\|\|=|\?\?=/.test(ir.op)) return L(`if ${nom(ir.lhs)} == ${R ? "None" : "nil"} { ${nom(ir.lhs)} = ${ex(ir.rhs, N)}${sc} }`);
      return L(`${nom(ir.lhs)} ${ir.op} ${ex(ir.rhs, N)}${sc}`);
    }
    case "field": return L(`${R ? snake(ir.key) : cap(ir.key)}: ${ex(ir.val, N)}${ir.abre ? (R ? " Valor {" : " Valor{") : ","}`);
    case "call": { const e = ex(ir.e, N); return L(/[{,(]\s*$|&&\s*$|\|\|\s*$/.test(e) || /^\s*\./.test(e) || !/;\s*$/.test(ir.e) ? e.replace(/;\s*$/, "") : e + sc); }
    case "rule": return L(R ? `let mut estilo = Estilo::new("${ir.sel}");` : `estilos["${ir.sel}"] = Estilo{`);
    case "prop": return L(R ? `estilo.prop("${ir.name}", "${ir.val.replace(/"/g, "'")}");` : `"${ir.name}": "${ir.val.replace(/"/g, "'")}",`);
    case "tag": {
      const at = Object.entries(ir.attrs).filter(([k]) => /^(class|id|href|src|type|name)$/.test(k)).slice(0, 2);
      const a = at.map(([k, v]) => (R ? `.attr("${k}", "${v.replace(/"/g, "'").slice(0, 40)}")` : `"${k}": "${v.replace(/"/g, "'").slice(0, 40)}"`));
      const base = R ? `let el = dom::elem("${ir.name}")${a.join("")};` : `el := dom.Elem("${ir.name}"${a.length ? ", dom.Attr{" + a.join(", ") + "}" : ""})`;
      const out = L(base);
      if (ir.resto) out.push(ind + (R ? `el.texto("${ir.resto.replace(/"/g, "'").slice(0, 60)}");` : `el.Texto("${ir.resto.replace(/"/g, "'").slice(0, 60)}")`));
      if (ir.cierra && ir.resto) out.push(ind + (R ? "el.cerrar();" : "el.Cerrar()"));
      return out;
    }
    case "tagfin": return L(R ? `el.cerrar(); // </${ir.name}>` : `el.Cerrar() // </${ir.name}>`);
    case "text": return L(R ? `el.texto("${ir.t.replace(/"/g, "'").slice(0, 70)}");` : `el.Texto("${ir.t.replace(/"/g, "'").slice(0, 70)}")`);
    case "cmd": {
      const pal = (ir.t.replace(/\s*(\|\||&&|;|\|).*$/, "").match(/"[^"]*"|'[^']*'|\S+/g) || []).slice(0, 6).map((w) => JSON.stringify(w.replace(/^["']|["']$/g, "")));
      if (/^echo\b/.test(ir.t)) return L(R ? `println!(${pal.slice(1).join(", ") || '""'});` : `fmt.Println(${pal.slice(1).join(", ") || '""'})`);
      return L(R ? `run(${pal[0] || '""'}, &[${pal.slice(1).join(", ")}])?;` : `run(${pal.join(", ")})`);
    }
    case "sql": return L(R ? `let filas = sqlx::query("${ir.t.replace(/"/g, "'").slice(0, 90)}");` : `rows, _ := db.Query("${ir.t.replace(/"/g, "'").slice(0, 90)}")`);
    default: return L(ex(ir.t || "", N));
  }
}

// ───────────────────────── Ensamblador x86-64 (NASM) ─────────────────────────
const REGS = ["rdi", "rsi", "rdx", "rcx", "r8", "r9"];
function trozosArgs(s) {
  const out = []; let d = 0, cur = "", q = "";
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { q = ch; cur += ch; continue; }
    if ("([{".includes(ch)) d++; if (")]}".includes(ch)) d--;
    if (ch === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** Parte `x` por el ÚLTIMO operador de nivel superior (fuera de paréntesis y cadenas) que case con `ops`. */
function partirTop(x, ops) {
  let d = 0, q = "", ult = null;
  for (let i = 0; i < x.length; i++) {
    const ch = x[i];
    if (q) { if (ch === q) q = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { q = ch; continue; }
    if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--;
    else if (d === 0) for (const op of ops) if (x.startsWith(op, i) && i > 0 && i + op.length < x.length) { ult = { i, op }; }
  }
  return ult ? [x.slice(0, ult.i).trim(), ult.op.trim(), x.slice(ult.i + ult.op.length).trim()] : null;
}

class Asm {
  constructor() { this.n = 0; this.pila = []; this.slots = new Map(); this.out = []; }
  e(s) { this.out.push("    " + s); }
  lab(s) { this.out.push(s + ":"); }
  nuevo(p = "L") { return `.${p}${++this.n}`; }
  slot(nombre) { const k = String(nombre).replace(/[^\w$]/g, ""); if (!this.slots.has(k)) this.slots.set(k, 8 * (this.slots.size + 1)); return `[rbp-${this.slots.get(k)}]`; }
  fn() { for (let i = this.pila.length - 1; i >= 0; i--) if (this.pila[i].t === "fn") return this.pila[i]; return null; }
  bucle() { for (let i = this.pila.length - 1; i >= 0; i--) if (this.pila[i].t === "loop" || this.pila[i].t === "sw") return this.pila[i]; return null; }
  cargar(reg, s, prof = 0) {
    const x = String(s == null ? "" : s).trim().replace(/;$/, "");
    let m;
    if (!x) return this.e(`xor ${reg}, ${reg}`);
    if (/^-?(0x[0-9a-f]+|\d+(\.\d+)?)$/i.test(x)) return this.e(`mov ${reg}, ${/\./.test(x) ? "__float__" + x.replace(".", "_") : x}`);
    if (/^(true|True)$/.test(x)) return this.e(`mov ${reg}, 1`);
    if (/^(false|False|null|undefined|None|nil)$/.test(x)) return this.e(`xor ${reg}, ${reg}          ; ${x}`);
    if ((m = x.match(/^(["'`])(.*)\1$/s))) return this.e(`lea ${reg}, [rel str_${hash6(m[2])}]  ; "${trunc(m[2].replace(/"/g, "'"), 32)}"`);
    if ((m = x.match(/^([\w$.]+)\s*\((.*)\)$/s)) && prof < 2 && !/=>/.test(x)) {
      const args = trozosArgs(m[2]).slice(0, 4);
      args.forEach((a, i) => this.cargar(REGS[i], a, prof + 1));
      this.e(`call ${slug(m[1])}`);
      if (reg !== "rax") this.e(`mov ${reg}, rax`);
      return;
    }
    let pt;
    if (prof < 2 && (pt = partirTop(x, [" || ", " ?? "]))) { const f = this.nuevo(); this.cargar("rax", pt[0], prof + 1); this.e("test rax, rax"); this.e("jnz " + f); this.cargar("rax", pt[2], prof + 1); this.lab(f); if (reg !== "rax") this.e(`mov ${reg}, rax`); return; }
    if (prof < 2 && ((pt = partirTop(x, [" + ", " - "])) || (pt = partirTop(x, [" * ", " / ", " % "])))) {
      this.cargar("rax", pt[0], prof + 1); this.e("push rax"); this.cargar("rax", pt[2], prof + 1); this.e("mov rbx, rax"); this.e("pop rax");
      this.e({ "+": "add rax, rbx", "-": "sub rax, rbx", "*": "imul rax, rbx", "/": "cqo ; idiv rbx", "%": "cqo ; idiv rbx ; mov rax, rdx" }[pt[1]]);
      if (reg !== "rax") this.e(`mov ${reg}, rax`); return;
    }
    if (prof < 2 && (m = x.match(/^([\w$.]+)\[(.+)\]$/))) { this.cargar("rsi", m[1], prof + 1); this.cargar("rcx", m[2], prof + 1); this.e(`mov ${reg}, [rsi+rcx*8]  ; ${trunc(x, 28)}`); return; }
    if (/^[\w$]+(\.[\w$]+)*$/.test(x)) {
      const partes = x.split(".");
      this.e(`mov ${reg}, ${this.slot(partes[0])}  ; ${partes[0]}`);
      for (const p of partes.slice(1, 3)) this.e(`mov ${reg}, [${reg}+${8 * (parseInt(hash6(p), 16) % 8)}]  ; .${p}`);
      return;
    }
    this.e(`call eval_${hash6(x)}  ; ${trunc(x, 36)}`);
    if (reg !== "rax") this.e(`mov ${reg}, rax`);
  }
  condicion(c, falso) {
    const x = sinParen(String(c)).trim();
    const partes = x.split(/\s*&&\s*|\s+and\s+/);
    for (const part of partes) {
      let m;
      if ((m = part.match(/^(.+?)\s*(===|!==|==|!=|<=|>=|<|>)\s*(.+)$/)) && !/\|\|/.test(part)) {
        this.cargar("rax", m[1]); this.cargar("rbx", m[3]); this.e("cmp rax, rbx");
        this.e({ "===": "jne", "==": "jne", "!==": "je", "!=": "je", "<": "jge", ">": "jle", "<=": "jg", ">=": "jl" }[m[2]] + " " + falso);
      } else if (/\|\||\bor\b/.test(part)) { this.e(`call cond_${hash6(part)}  ; ${trunc(part, 36)}`); this.e("test rax, rax"); this.e("jz " + falso); }
      else { const neg = /^(!|not\s+)/.test(part); this.cargar("rax", part.replace(/^(!|not\s+)/, "")); this.e("test rax, rax"); this.e((neg ? "jnz " : "jz ") + falso); }
    }
  }
  render(ir) {
    const k = ir.k;
    if (k === "blank") return this.out.push("");
    if (k === "header") { this.pila = []; this.slots = new Map(); return this.out.push(`section ${ir.modo === "css" || ir.modo === "html" ? ".rodata" : ".text"}      ; ${ir.path}`); }
    if (k === "comment") return this.out.push((this.pila.length ? "    " : "") + "; " + ir.t);
    if (k === "import") return this.out.push(`extern ${slug(ir.p.split("/").pop())}`);
    if (k === "fn") {
      const f = { t: "fn", ret: this.nuevo("ret"), slots: this.slots }; this.slots = new Map(); this.pila.push(f);
      this.lab(slug(ir.name)); this.e("push rbp"); this.e("mov rbp, rsp"); this.e("sub rsp, 64");
      ir.params.slice(0, 4).forEach((p, i) => this.e(`mov ${this.slot(p)}, ${REGS[i]}  ; ${p}`));
      return;
    }
    if (k === "class") { this.pila.push({ t: "cls" }); return this.out.push(`struc ${slug(ir.name)}`); }
    if (k === "var") {
      if (ir.cierre) { this.pila.push({ t: "fn", ret: this.nuevo("ret"), slots: this.slots }); this.slots = new Map(); this.lab(slug(ir.nombres[0])); this.e("push rbp"); this.e("mov rbp, rsp"); return; }
      if (ir.destruct) { this.cargar("rcx", ir.rhs); ir.nombres.slice(0, 4).forEach((n, i) => { this.e(`mov rax, [rcx+${8 * i}]  ; ${n}`); this.e(`mov ${this.slot(n)}, rax`); }); return; }
      const nombre = ir.nombres[0] || "_";
      if (ir.abre) { this.e(`lea rax, [rel lit_${this.nuevo("l").slice(2)}]  ; ${nombre} = ${ir.abre === "[" ? "[...]" : "{...}"}`); this.pila.push({ t: "lit", dest: nombre }); return; }
      this.cargar("rax", ir.rhs); this.e(`mov ${this.slot(nombre)}, rax  ; ${nombre}`); return;
    }
    if (k === "if") {
      if (ir.tipo === "if") { const sig = this.nuevo(); if (ir.con) this.e(`; with ${trunc(ir.cond, 30)}`); else this.condicion(ir.cond, sig); this.pila.push({ t: "if", sig, fin: null }); return; }
      const f = this.pila[this.pila.length - 1];
      if (f && f.t === "if") {
        if (!f.fin) f.fin = this.nuevo("end");
        this.e("jmp " + f.fin); this.lab(f.sig);
        if (ir.tipo === "elif") { f.sig = this.nuevo(); this.condicion(ir.cond, f.sig); } else { f.sig = null; this.out.push("    ; else"); }
      }
      return;
    }
    if (k === "ifuna") {
      const sig = this.nuevo(); this.condicion(ir.cond, sig);
      const r = ir.resto.trim(); let sub = { k: "call", e: r }, mm;
      if (/^return\b/.test(r)) sub = { k: "ret", x: r.slice(6).trim() }; else if (/^throw\b/.test(r)) sub = { k: "throw", x: r.slice(5).trim() }; else if (/^break/.test(r)) sub = { k: "brk" }; else if (/^continue/.test(r)) sub = { k: "cont" };
      else if ((mm = r.match(/^([\w$.]+)\s*(=|\+=|-=)\s*(.*)$/))) sub = { k: "assign", lhs: mm[1], op: mm[2], rhs: mm[3] };
      const trozos = sentencias(r);
      if (trozos.length > 1) { for (const s of trozos) { let u = { k: "call", e: s }, q2; if (/^return\b/.test(s)) u = { k: "ret", x: s.slice(6).trim() }; else if (/^break/.test(s)) u = { k: "brk" }; else if (/^continue/.test(s)) u = { k: "cont" }; else if ((q2 = s.match(/^([\w$.]+)\s*(=|\+=|-=)\s*(.*)$/))) u = { k: "assign", lhs: q2[1], op: q2[2], rhs: q2[3] }; this.render(u); } }
      else this.render(sub);
      this.lab(sig); return;
    }
    if (k === "for") {
      const ini = this.nuevo("for"), fin = this.nuevo("end");
      if (ir.forma === "of" || ir.forma === "in") { this.cargar("rsi", ir.it); this.e("xor rcx, rcx          ; i = 0"); this.lab(ini); this.e("cmp rcx, [rsi-8]        ; i < len"); this.e("jge " + fin); this.e(`mov rax, [rsi+rcx*8]    ; ${ir.v}`); this.e(`mov ${this.slot(ir.v)}, rax`); }
      else if (ir.forma === "rango") { this.cargar("rcx", ir.desde); this.lab(ini); this.cargar("rax", ir.hasta); this.e("cmp rcx, rax"); this.e("jge " + fin); this.e(`mov ${this.slot(ir.v)}, rcx  ; ${ir.v}`); }
      else { this.e(`; for ${trunc(ir.cabecera, 40)}`); this.lab(ini); this.e("test rcx, rcx"); this.e("jz " + fin); }
      this.pila.push({ t: "loop", ini, fin, inc: ir.forma !== "c" });
      if (ir.inline) { this.render({ k: "call", e: ir.inline }); this.render({ k: "close", resto: "" }); }
      return;
    }
    if (k === "forUna") { const ini = this.nuevo("for"), fin = this.nuevo("end"); this.e(`; for ${trunc(ir.cab, 36)}`); this.lab(ini); this.e("test rcx, rcx"); this.e("jz " + fin); this.render({ k: "call", e: ir.resto }); this.e("inc rcx"); this.e("jmp " + ini); this.lab(fin); return; }
    if (k === "while") { const ini = this.nuevo("while"), fin = this.nuevo("end"); this.lab(ini); this.condicion(ir.cond, fin); this.pila.push({ t: "loop", ini, fin, inc: false }); return; }
    if (k === "switch") { this.cargar("rax", ir.x); this.pila.push({ t: "sw", fin: this.nuevo("end"), sig: null }); return; }
    if (k === "case") {
      const f = this.pila[this.pila.length - 1]; if (!f || f.t !== "sw") return;
      if (f.sig) this.lab(f.sig);
      if (ir.v === null) { f.sig = null; this.out.push("    ; default"); } else { f.sig = this.nuevo("case"); this.cargar("rbx", ir.v); this.e("cmp rax, rbx"); this.e("jne " + f.sig); }
      return;
    }
    if (k === "try") { const c = this.nuevo("catch"); this.e(`lea rax, [rel ${c}]`); this.e("call guard_enter"); this.pila.push({ t: "try", c, fin: null }); return; }
    if (k === "catch") {
      const f = this.pila[this.pila.length - 1];
      if (f && f.t === "try") { f.fin = this.nuevo("end"); this.e("call guard_leave"); this.e("jmp " + f.fin); this.lab(f.c); f.c = null; this.e(`mov ${this.slot(ir.e)}, rax  ; ${ir.e}`); }
      return;
    }
    if (k === "finally") { this.out.push("    ; finally"); return; }
    if (k === "ret") {
      if (ir.abre) { this.e("lea rax, [rel lit_ret]"); this.pila.push({ t: "lit", dest: "", ret: true }); return; }
      this.cargar("rax", ir.x); const f = this.fn(); this.e("jmp " + (f ? f.ret : ".ret")); return;
    }
    if (k === "throw") { this.cargar("rdi", ir.x); this.e("call throw_error"); return; }
    if (k === "brk") { const b = this.bucle(); this.e("jmp " + (b ? b.fin : ".fin")); return; }
    if (k === "cont") { const b = this.bucle(); this.e("jmp " + (b && b.ini ? b.ini : ".sig")); return; }
    if (k === "close") {
      const f = this.pila.pop();
      if (!f) return this.out.push("    ; fin de bloque");
      if (f.t === "fn") { this.lab(f.ret); this.e("leave"); this.e("ret"); this.slots = f.slots; return; }
      if (f.t === "if") { if (f.sig) this.lab(f.sig); if (f.fin) this.lab(f.fin); return; }
      if (f.t === "loop") { if (f.inc) this.e("inc rcx"); this.e("jmp " + f.ini); this.lab(f.fin); return; }
      if (f.t === "sw") { if (f.sig) this.lab(f.sig); this.lab(f.fin); return; }
      if (f.t === "try") { if (f.c) this.lab(f.c); if (f.fin) this.lab(f.fin); return; }
      if (f.t === "lit") { if (f.ret) { const fn = this.fn(); this.e("jmp " + (fn ? fn.ret : ".ret")); } else if (f.dest) this.e(`mov ${this.slot(f.dest)}, rax  ; ${f.dest}`); return; }
      if (f.t === "cls") return this.out.push("endstruc");
      if (f.t === "rule") return this.e("db 0                ; fin de la regla");
      return;
    }
    if (k === "assign") {
      this.cargar("rax", ir.rhs);
      const partes = ir.lhs.replace(/\[.*$/, "").split(".");
      const op = ir.op === "+=" ? "add" : ir.op === "-=" ? "sub" : ir.op === "*=" ? "imul" : "mov";
      if (partes.length > 1) { this.e(`mov rcx, ${this.slot(partes[0])}  ; ${partes[0]}`); this.e(`${op === "mov" ? "mov" : op} [rcx+${8 * (parseInt(hash6(partes[1]), 16) % 8)}], rax  ; .${partes[1]}`); }
      else if (op === "imul") { this.e(`imul rax, ${this.slot(partes[0])}`); this.e(`mov ${this.slot(partes[0])}, rax`); }
      else this.e(`${op} ${this.slot(partes[0])}, rax  ; ${partes[0]}`);
      return;
    }
    if (k === "field") {
      this.cargar("rcx", ir.val); this.e(`mov [rax+${8 * (parseInt(hash6(ir.key), 16) % 8)}], rcx  ; ${ir.key}`);
      if (ir.abre) this.pila.push({ t: "lit", dest: "" });
      return;
    }
    if (k === "call") {
      const e = ir.e.replace(/;\s*$/, "").trim();
      const m = e.match(/^([\w$.]+)\s*\((.*?)\)?[,;)]*$/s);
      if (m) {
        const args = trozosArgs(m[2].replace(/\)$/, "")).filter((a) => !/=>|function/.test(a)).slice(0, 4);
        args.forEach((a, i) => this.cargar(REGS[i], a));
        if (ir.abreFn) { const cb = this.nuevo("cb"); this.e(`lea ${REGS[Math.min(args.length, 5)]}, [rel ${cb}]  ; callback`); this.e(`call ${slug(m[1])}`); this.pila.push({ t: "fn", ret: this.nuevo("ret"), slots: this.slots }); this.slots = new Map(); this.lab(cb); this.e("push rbp"); this.e("mov rbp, rsp"); return; }
        this.e(`call ${slug(m[1])}`); return;
      }
      this.e(`call ${slug(e.split("(")[0] || "run")}  ; ${trunc(e, 36)}`); return;
    }
    if (k === "rule") { this.pila.push({ t: "rule" }); return this.out.push(`estilo_${slug(ir.sel)}:`); }
    if (k === "prop") return this.e(`db "${ir.name}:${ir.val.replace(/"/g, "'")}", 0`);
    if (k === "tag") {
      this.e(`lea rdi, [rel tag_${slug(ir.name)}]`); this.e("call dom_elem");
      Object.entries(ir.attrs).filter(([a]) => /^(class|id|href|src|type|name)$/.test(a)).slice(0, 2).forEach(([a, v]) => { this.e(`lea rsi, [rel attr_${hash6(a + v)}]  ; ${a}="${trunc(v.replace(/"/g, "'"), 26)}"`); this.e("call dom_attr"); });
      if (ir.resto) { this.e(`lea rsi, [rel txt_${hash6(ir.resto)}]  ; "${trunc(ir.resto.replace(/"/g, "'"), 30)}"`); this.e("call dom_texto"); }
      if (ir.cierra) this.e("call dom_cerrar");
      return;
    }
    if (k === "tagfin") return this.e(`call dom_cerrar         ; </${ir.name}>`);
    if (k === "text") { this.e(`lea rsi, [rel txt_${hash6(ir.t)}]  ; "${trunc(ir.t.replace(/"/g, "'"), 30)}"`); this.e("call dom_texto"); return; }
    if (k === "cmd") { const w = (ir.t.match(/\S+/) || ["cmd"])[0]; this.e(`lea rdi, [rel cmd_${slug(w)}]`); this.e(`call ${/^echo$/.test(w) ? "sys_write" : "sys_exec"}   ; ${trunc(ir.t, 34)}`); return; }
    if (k === "sql") { this.e(`lea rsi, [rel sql_${hash6(ir.t)}]  ; ${trunc(ir.t, 34)}`); this.e("call db_query"); return; }
    if (/[\w]/.test(ir.t || "")) this.out.push("    ; " + trunc(ir.t, 56));
  }
}

/**
 * Traduce las líneas reales de un proyecto (las de lineasDeProyecto) al nivel pedido. «original» devuelve las
 * mismas líneas. Para go/rust/asm devuelve líneas SEGURAS (sin claves, IPs ni MACs) que son una
 * representación, no código real.
 */
export function traducirLineas(lineas, nivel) {
  const n = normalizarNivel(nivel);
  const L = Array.isArray(lineas) ? lineas : [];
  if (n === "original") return L;
  const salida = [];
  if (n === "asm") {
    const a = new Asm();
    for (const { ir } of analizar(L)) { try { a.render(ir); } catch (e) { a.out.push("    nop"); } }
    for (const l of a.out) salida.push(l);
  } else {
    for (const { ind, ir } of analizar(L)) {
      let r; try { r = renderGoRust(ir, (ind || "").replace(/\t/g, "  "), n); } catch (e) { r = [(ind || "") + "// …"]; }
      for (const l of r) salida.push(l);
    }
  }
  const out = [];
  for (const l of salida) {
    if (!String(l).trim()) { out.push(""); continue; }
    const s = lineaSegura(l.replace(/\s+$/, ""));
    if (s !== null) out.push(s);
  }
  return out.slice(0, Math.max(10, L.length * 4));
}
