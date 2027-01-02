#!/usr/bin/env node
/**
 * Manifiesto de la interfaz de Win95 para la caché local (2-ene-2027, Carlos:
 * «igual que descargamos los contenidos… solo descargamos si hay cambios»).
 * Lista los ficheros estáticos de la interfaz con su huella SHA-256 y el sello publicado.
 * Lo genera ./deploy.sh dentro del paquete que se publica (con el sello real) y, en local,
 * `node tools/win95-manifest.mjs --root .` para las pruebas.
 * Solo interfaz: nunca /api, respuestas con sesión ni datos privados.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const ROOT = path.resolve(opt('--root', '.'));
const VERSION_JSON = opt('--version', '');
const OUT = path.resolve(opt('--out', path.join(ROOT, 'windows95', 'win95-manifest.json')));

const EXT = /\.(html|m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|ogg|wav|mp4|webm|json|txt|pdf)$/i;
const EXCLUIR = [
  /^\/windows95\/sw\.js$/,
  /^\/windows95\/win95-manifest\.json$/,
  /^\/windows95\/releases\.json$/,
  /\.zip$/i,
  /\.test\.(mjs|js)$/i,
  /\.md$/i,
  /^\/windows95\/extension\//,
];

function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 20);
}
function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
}

const files = {};
const lista = [];
walk(path.join(ROOT, 'windows95'), lista);
for (const f of lista) {
  const url = '/' + path.relative(ROOT, f).split(path.sep).join('/');
  if (!EXT.test(url) || EXCLUIR.some((r) => r.test(url))) continue;
  files[url] = hash(f);
}
// Bibliotecas de la raíz que carga el escritorio (win95-*.mjs, idioma, puerta, XpaceOS…).
const raiz = fs.readdirSync(ROOT).filter((n) => /^(win95-[\w.-]+\.(mjs|js)|admira-idioma\.js|auth-gate\.js)$/.test(n));
for (const n of raiz) { if (EXCLUIR.some((r) => r.test('/' + n))) continue; files['/' + n] = hash(path.join(ROOT, n)); }
const assets = [];
walk(path.join(ROOT, 'assets'), assets);
for (const f of assets) {
  const url = '/' + path.relative(ROOT, f).split(path.sep).join('/');
  if (!/^\/assets\/(win95|xpaceos|aviso-version)[\w./-]*\.(m?js|css|png|jpe?g|gif|svg|webp|avif|woff2?)$/i.test(url)) continue;
  if (EXCLUIR.some((r) => r.test(url))) continue;
  files[url] = hash(f);
}

// Dependencias estáticas fuera de /windows95: fondos, avatares, iconos, sonidos y módulos compartidos.
// Solo se siguen ficheros de código; no se entra en otras páginas, funciones del servidor ni datos privados.
const EXTRA_EXT = /\.(m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|aac|ogg|wav|mp4|webm|glb|gltf|wasm)$/i;
const BLOQUEADO = /^\/(api|auth|puerta|cdn-cgi|login|logout|callback|functions|ops|src|workers|backups|mcp|fleet-control|diario|data)(\/|$)|callback|\/login|\.test\.(m?js)$|\.fixture\.|(^|\/)(sw\.js|[^/]*-sw\.js)$/i;
function existe(url) {
  try { return fs.statSync(path.join(ROOT, decodeURIComponent(url))).isFile(); } catch (_) { return false; }
}
function referencias(url) {
  if (!/\.(html|m?js|css)$/i.test(url)) return [];
  let texto = '';
  try { texto = fs.readFileSync(path.join(ROOT, url), 'utf8'); } catch (_) { return []; }
  const salida = new Set();
  const re = /["'\x60(=]\s*((?:\.{1,2}\/|\/)?[A-Za-z0-9_@.~/-]+\.(?:m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|aac|ogg|wav|mp4|webm|glb|gltf|wasm))(?:[?#][^"'\x60\s)]*)?["'\x60\s)]/g;
  for (const m of texto.matchAll(re)) {
    const v = m[1];
    const candidatos = v.startsWith('/') ? [path.posix.normalize(v)] : [
      path.posix.normalize(path.posix.join(path.posix.dirname(url), v)),
      path.posix.normalize(path.posix.join('/windows95', v)),
      path.posix.normalize('/' + v),
    ];
    for (const c of candidatos) {
      if (existe(c)) { salida.add(c); break; }
    }
  }
  return [...salida];
}
for (const dir of ['wallpapers', 'avatars']) {
  const lista = [];
  walk(path.join(ROOT, dir), lista);
  for (const f of lista) {
    const url = '/' + path.relative(ROOT, f).split(path.sep).join('/');
    if (/\.(png|jpe?g|gif|svg|webp|avif)$/i.test(url)) files[url] = hash(f);
  }
}
// Recursos estáticos construidos dinámicamente (iconos, animaciones, voces y vídeos).
// Solo se guardan cuando se usan, salvo los que ya forman parte de la precarga.
for (const dir of ['assets', 'img', 'media', 'tutoriales']) {
  const estaticos = [];
  walk(path.join(ROOT, dir), estaticos);
  for (const f of estaticos) {
    const url = '/' + path.relative(ROOT, f).split(path.sep).join('/');
    if (!files[url] && EXTRA_EXT.test(url) && !BLOQUEADO.test(url) && !EXCLUIR.some((x) => x.test(url))) files[url] = hash(f);
  }
}
// Icono de la pestaña del navegador.
if (existe('/favicon.ico')) files['/favicon.ico'] = hash(path.join(ROOT, 'favicon.ico'));
const colaDeps = Object.keys(files);
const vistasDeps = new Set(colaDeps);
while (colaDeps.length) {
  const actual = colaDeps.shift();
  if (BLOQUEADO.test(actual) && actual !== '/win95-interfaz-sw.js') continue;
  for (const dep of referencias(actual)) {
    if (vistasDeps.has(dep)) continue;
    vistasDeps.add(dep);
    if (!EXTRA_EXT.test(dep) || BLOQUEADO.test(dep) || EXCLUIR.some((r) => r.test(dep))) continue;
    files[dep] = hash(path.join(ROOT, dep));
    colaDeps.push(dep);
  }
}

// Lo que el escritorio carga al empezar se guarda también por adelantado, si es pequeño.
const precarga = new Set();
const inicial = referencias('/windows95/index.html');
while (inicial.length) {
  const dep = inicial.shift();
  if (precarga.has(dep) || !files[dep]) continue;
  if (BLOQUEADO.test(dep) || dep === '/app.js' || dep.startsWith('/control/')) continue;
  if (fs.statSync(path.join(ROOT, dep)).size > 600 * 1024) continue;
  precarga.add(dep);
  if (!EXTRA_EXT.test(dep)) continue;
  // Seguir únicamente módulos importados; las imágenes de las aplicaciones se guardan al usarlas.
  if (/\.mjs$/i.test(dep)) {
    for (const sub of referencias(dep)) if (/\.(m?js|css)$/i.test(sub)) inicial.push(sub);
  }
}

let version = '';
try { if (VERSION_JSON) version = JSON.parse(fs.readFileSync(VERSION_JSON, 'utf8')).version || ''; } catch (_) {}
const ordenado = {};
for (const k of Object.keys(files).sort()) ordenado[k] = files[k];
const build = crypto.createHash('sha256').update(JSON.stringify(ordenado)).digest('hex').slice(0, 16);
const sizes = {};
for (const k of Object.keys(ordenado)) sizes[k] = fs.statSync(path.join(ROOT, k)).size;
fs.writeFileSync(OUT, JSON.stringify({ v: 1, version, build, generado: new Date().toISOString(), files: ordenado, sizes, precarga: [...precarga].sort() }) + '\n');
console.log('win95-manifest.json: ' + Object.keys(ordenado).length + ' ficheros · build ' + build + (version ? ' · ' + version : ''));
