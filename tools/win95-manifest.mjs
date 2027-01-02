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

let version = '';
try { if (VERSION_JSON) version = JSON.parse(fs.readFileSync(VERSION_JSON, 'utf8')).version || ''; } catch (_) {}
const ordenado = {};
for (const k of Object.keys(files).sort()) ordenado[k] = files[k];
const build = crypto.createHash('sha256').update(JSON.stringify(ordenado)).digest('hex').slice(0, 16);
fs.writeFileSync(OUT, JSON.stringify({ v: 1, version, build, generado: new Date().toISOString(), files: ordenado }) + '\n');
console.log('win95-manifest.json: ' + Object.keys(ordenado).length + ' ficheros · build ' + build + (version ? ' · ' + version : ''));
