#!/usr/bin/env node
// Extiende releases.json en la copia de despliegue (TMP) con el sello nuevo,
// el historial ya publicado (si se puede leer) y la semilla del repo.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeReleases, normalizarRelease } from '../win95-ayuda-lib.mjs';

function arg(name, def = '') {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? String(process.argv[i + 1] || '') : def;
}

function leerJson(p, fallback) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; }
}

async function fetchJson(url, timeoutMs = 8000) {
  if (!url) return null;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const r = await fetch(url, { signal: ac.signal, headers: { accept: 'application/json', 'user-agent': 'AdmiraNeXT-deploy/releases' }, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

const tmp = arg('tmp');
const seedPath = arg('seed');
const versionPath = arg('version');
const liveVersionJson = arg('live-version-json'); // raw JSON string of current public version.json
const liveUrl = arg('live-url', 'https://www.admira.live/releases.json');

if (!tmp || !versionPath) {
  console.error('uso: node tools/win95-releases-append.mjs --tmp DIR --version TMP/version.json [--seed windows95/releases.json] [--live-url URL] [--live-version-json JSON]');
  process.exit(2);
}

const nuevo = leerJson(versionPath, null);
if (!nuevo || !nuevo.version) {
  console.error('✗ version.json no tiene sello');
  process.exit(1);
}

const seed = seedPath ? leerJson(seedPath, []) : [];
let livePublished = null;
if (liveVersionJson) {
  try { livePublished = JSON.parse(liveVersionJson); } catch { livePublished = null; }
}
const liveHist = await fetchJson(liveUrl);

const releases = mergeReleases([
  Array.isArray(seed) ? seed : (seed && seed.releases) || [],
  liveHist,
  livePublished ? [livePublished] : [],
  [nuevo],
]);

const doc = {
  actual: nuevo.version,
  actualizado: nuevo.deployedAt || new Date().toISOString(),
  releases,
};
const texto = JSON.stringify(doc, null, 1) + '\n';

mkdirSync(tmp, { recursive: true });
writeFileSync(join(tmp, 'releases.json'), texto, 'utf8');
const winDir = join(tmp, 'windows95');
mkdirSync(winDir, { recursive: true });
writeFileSync(join(winDir, 'releases.json'), texto, 'utf8');

const n = releases.length;
const quien = (normalizarRelease(nuevo) || {}).signature || nuevo.deployer || '?';
console.log('  ✓ releases.json: ' + n + ' publicaciones · actual ' + nuevo.version + ' · ' + quien);
