#!/usr/bin/env node
// Catálogo de demos de Inicio › Documentos › Demos con su fecha real de creación (git).
// Uso: node tools/win95-demos-catalogo.mjs [salida.mjs]
// Conserva las fechas ya conocidas e ignora los límites de un clon superficial, que no son la creación real.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(raiz, 'functions', '_demos-catalogo.mjs');
const salida = process.argv[2] ? path.resolve(process.argv[2]) : base;

const git = (...args) => execFileSync('git', ['-C', raiz, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const iso = (s) => { if (!s) return ''; const t = Date.parse(String(s)); return Number.isFinite(t) ? new Date(t).toISOString() : ''; };

export function leerCatalogo(file) {
  if (!existsSync(file)) return { demos: [], archivos: {} };
  const t = readFileSync(file, 'utf8');
  const m = t.match(/export const CATALOGO_DEMOS = ([\s\S]*);\s*$/);
  return m ? JSON.parse(m[1]) : { demos: [], archivos: {} };
}

// Only explicit author/signature identities count. Shared accounts such as Carlos Silva or Grok Bot don't identify a councillor.
const IDENTIDADES = [
  [/^(elon|musk)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Elon'],
  [/^(steve jobs|jobs|john.?mouse)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Jobs'],
  [/^(lucas|george lucas)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Lucas'],
  [/^(jony|jony ive)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Jony'],
  [/^(trinity|neo|morfeo|oráculo|oraculo|smith)(?:$|[\s(._-]|grok|mac|admiranext)/i, null],
  [/^(jensen|huang|jensen huang)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Jensen'],
  [/^(mira|mira murati)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Mira'],
  [/^(woz|wozniak|steve wozniak)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Wozniak'],
  [/^(disney|walt disney)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Disney'],
  [/^(lasseter|john lasseter)(?:$|[\s(._-]|grok|mac|admiranext)/i, 'Lasseter'],
];
export function consejeroDeFirma(firma) {
  const s = String(firma || '').replace(/<[^>]*>/g, '').trim();
  for (const [rx, nombre] of IDENTIDADES) {
    const m = s.match(rx);
    if (m) {
      if (nombre) return nombre;
      const n = m[1].toLowerCase();
      return n === 'oraculo' || n === 'oráculo' ? 'Oráculo' : n[0].toUpperCase() + n.slice(1);
    }
  }
  return '';
}
function origenDemo(d, old) {
  const validos = ['video', 'imagen', 'texto'];
  if (validos.includes(d.origen)) return { origen: d.origen, fuenteOrigen: d.fuenteOrigen || 'origen guardado en Inicio › Documentos › Demos' };
  if (old && validos.includes(old.origen)) return { origen: old.origen, fuenteOrigen: old.fuenteOrigen || '' };
  return {};
}
function atribucion(d, old, fecha) {
  if (d.consejero) return { consejero: String(d.consejero), fuenteConsejero: 'consejero guardado en Inicio › Documentos › Demos' };
  if (old && old.consejero) return { consejero: old.consejero, fuenteConsejero: old.fuenteConsejero || '' };
  const h = fecha && fecha.commit;
  if (!h || shallowActual.has(h)) return {};
  try {
    const [autor, ...resto] = git('show', '-s', '--format=%an%n%B', h).split('\n');
    const cuerpo = resto.join('\n');
    const a = consejeroDeFirma(autor);
    if (a) return { consejero: a, fuenteConsejero: 'autor del commit ' + h + ': ' + autor.trim() };
    for (const m of cuerpo.matchAll(/^(?:Co-authored-by|Signed-off-by|Firmado(?: por)?|Autor|Consejero):\s*(.+)$/gim)) {
      const n = consejeroDeFirma(m[1]);
      if (n) return { consejero: n, fuenteConsejero: 'firma del commit ' + h + ': ' + m[1].replace(/<[^>]*>/g, '').trim() };
    }
  } catch (_) {}
  return {};
}
let shallowActual = new Set();

async function main() {
  const previo = leerCatalogo(base);
  const { DEMOS } = await import(pathToFileURL(path.join(raiz, 'win95-demos-lib.mjs')).href);
  const { DEMO_DE_IDEA } = await import(pathToFileURL(path.join(raiz, 'ideas-consejeros-lib.mjs')).href);
  let shallow = new Set();
  try { shallow = new Set(readFileSync(path.resolve(raiz, git('rev-parse', '--git-path', 'shallow').trim()), 'utf8').split(/\s+/).filter(Boolean)); } catch (_) {}
  shallowActual = shallow;

  function primero(args) {
    try {
      const lineas = git('log', '--no-merges', '--format=%H%x09%aI', ...args).trim().split('\n').filter(Boolean);
      const validos = lineas.map((l) => l.split('\t')).filter(([h, d]) => !shallow.has(h) && iso(d));
      validos.sort((a, b) => Date.parse(a[1]) - Date.parse(b[1]));
      return validos[0] || null;
    } catch (_) { return null; }
  }
  const archivo = (u) => {
    const p = String(u || '').split(/[?#]/)[0].replace(/^\//, '');
    return p && !/^https?:/.test(p) && !p.includes('..') && existsSync(path.join(raiz, p)) ? p : '';
  };
  const fechaArchivo = (u) => {
    const k = String(u || '').split(/[?#]/)[0];
    const previoA = (previo.archivos || {})[k];
    if (previoA && iso(previoA.creada)) return previoA;
    const p = archivo(k);
    if (!p) return null;
    const c = primero(['--diff-filter=A', '--', p]);
    return c ? { creada: iso(c[1]), commit: c[0].slice(0, 8), fuente: 'primer commit de ' + p } : null;
  };

  const archivos = { ...(previo.archivos || {}) };
  const rutas = new Set(Object.values(DEMO_DE_IDEA));
  try {
    for (const f of readdirSync(path.join(raiz, 'windows95'))) if (/^demo-.*\.html$/.test(f)) rutas.add('/windows95/' + f);
  } catch (_) {}
  for (const d of DEMOS) if (d.url && d.url.startsWith('/')) rutas.add(d.url);
  for (const u of rutas) {
    const f = fechaArchivo(u);
    if (f) {
      let titulo = '';
      try {
        const p = archivo(u);
        if (p.endsWith('.html')) titulo = ((readFileSync(path.join(raiz, p), 'utf8').match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim();
      } catch (_) {}
      archivos[u] = { ...f, ...(titulo ? { titulo } : {}) };
    }
  }

  const demos = DEMOS.map((d) => {
    const old = (previo.demos || []).find((x) => x.id === d.id);
    let fecha = null;
    if (iso(d.creada)) fecha = { creada: iso(d.creada), commit: '', fuente: 'fecha guardada en la demo' };
    else if (d.url && archivos[d.url] && iso(archivos[d.url].creada)) {
      const a = archivos[d.url]; fecha = { creada: a.creada, commit: a.commit, fuente: a.fuente };
    } else if (old && iso(old.creada)) fecha = { creada: old.creada, commit: old.commit || '', fuente: old.fuente || '' };
    else {
      const c = primero(['-S', "id: '" + d.id + "'", '--', 'win95-demos-lib.mjs']) ;
      if (c) fecha = { creada: iso(c[1]), commit: c[0].slice(0, 8), fuente: 'primera aparición en Inicio › Documentos › Demos' };
    }
    return { id: d.id, titulo: d.label, url: d.url || '', creada: fecha ? fecha.creada : '', commit: fecha ? fecha.commit : '', fuente: fecha ? fecha.fuente : '', ...atribucion(d, old, fecha), ...origenDemo(d, old) };
  });
  writeFileSync(salida, '// Generado por tools/win95-demos-catalogo.mjs a partir del historial de git. No inventa fechas.\nexport const CATALOGO_DEMOS = ' + JSON.stringify({ demos, archivos }, null, 2) + ';\n');
  console.log('Catálogo de demos: ' + demos.length + ' demos, ' + demos.filter((d) => d.creada).length + ' con fecha real.');
}
main().catch((e) => { console.error(e); process.exit(1); });
