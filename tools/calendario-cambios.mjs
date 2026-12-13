#!/usr/bin/env node
// Cambios del repositorio CON HORA para el «Diario por horas» del Calendario de Win95 (Carlos pt1592u, 13-dic-2026).
// Escribe calendario-cambios.json: una fila por cambio que entró en main (primer padre): o una fusión de PR
// (hora de la fusión, número de PR, título y autor del último commit de la rama) o un commit directo.
// Nada se inventa: sale del historial de git. Se quitan correos, direcciones de red y cadenas que parezcan claves,
// y las frases con cifras de consumo. Uso: node tools/calendario-cambios.mjs <salida.json> [repo] [desde AAAA-MM-DD]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const salida = process.argv[2];
const repo = process.argv[3] || process.cwd();
const desde = process.argv[4] || '2026-11-15';
if (!salida) { console.error('uso: node tools/calendario-cambios.mjs <salida.json> [repo] [desde]'); process.exit(2); }

const limpiar = (t) => String(t || '')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo]')
  .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[dirección]')
  .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, '[dirección]')
  .replace(/\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{32,}\b/g, '[oculto]')
  .replace(/\s+/g, ' ').trim();
const consumo = (t) => /%|\bpor ?ciento\b/i.test(t) || (/\d/.test(t) && /\b(tokens?|consumos?|cuotas?|suscripci[oó]n|cr[eé]ditos?|uso)\b/i.test(t));
const publicable = (t) => {
  let s = limpiar(t);
  if (consumo(s)) s = s.split(/(?<=[.;!?])\s+/).filter((f) => !consumo(f)).join(' ').trim() || 'Cambio sin detalle publicable.';
  return s;
};
const git = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); } catch (e) { return ''; } };

const lineas = git('log', '--first-parent', '--since=' + desde, '--format=%H%x09%ct%x09%an%x09%P%x09%s').split('\n').filter((l) => l.trim());
const filas = lineas.map((l) => { const [h, ct, an, p, ...s] = l.split('\t'); return { h, ts: Number(ct) * 1000, an, padres: (p || '').split(' ').filter(Boolean), s: s.join('\t') }; });
// Último commit de cada rama fusionada (segundo padre): su título y su autor describen el trabajo.
const cabezas = filas.filter((f) => f.padres.length === 2).map((f) => f.padres[1]);
const info = new Map();
for (let i = 0; i < cabezas.length; i += 60) {
  const trozo = cabezas.slice(i, i + 60);
  for (const l of git('log', '--no-walk=unsorted', '--format=%H%x09%an%x09%s', ...trozo).split('\n')) {
    if (!l.trim()) continue;
    const [h, an, ...s] = l.split('\t'); info.set(h, { an, s: s.join('\t') });
  }
}
// Ficheros tocados (pt1595u): para saber en qué proyecto se trabajó. Se guardan los nombres de fichero
// (sin carpetas genéricas como functions/ o assets/) y la rama, como mucho 40 por cambio.
const ficherosDe = (f) => {
  const out = f.padres.length === 2 ? git('diff', '--name-only', f.padres[0], f.h) : git('show', '--name-only', '--format=', f.h);
  const nombres = [];
  for (const ruta of out.split('\n').map((x) => x.trim()).filter(Boolean)) {
    const partes = ruta.split('/');
    const n = partes[partes.length - 1];
    const et = /^(functions|assets)$/.test(partes[0]) && partes.length > 2 ? partes[0] + '/' + partes[1] : partes.length > 1 && !/^(functions|assets|docs|tools)$/.test(partes[0]) ? partes[0] + '/' + n : n;
    if (!nombres.includes(et)) nombres.push(et);
  }
  return nombres.slice(0, 40);
};
const cambios = [];
for (const f of filas) {
  if (!Number.isFinite(f.ts)) continue;
  const m = f.s.match(/^Merge pull request #(\d+) from (\S+)/);
  if (m && f.padres.length === 2) {
    const i = info.get(f.padres[1]) || { an: f.an, s: m[2] };
    cambios.push({ ts: f.ts, sha: f.h, tipo: 'pr', pr: Number(m[1]), titulo: publicable(i.s).slice(0, 240), quien: limpiar(i.an).slice(0, 40), rama: m[2].slice(0, 120), ficheros: ficherosDe(f) });
  } else if (/^Merge /.test(f.s) || f.padres.length > 1) {
    continue; // fusiones de ramas sin PR: ruido
  } else {
    const pr = f.s.match(/\(#(\d+)\)\s*$/);
    cambios.push({ ts: f.ts, sha: f.h, tipo: pr ? 'pr' : 'commit', ...(pr ? { pr: Number(pr[1]) } : {}), titulo: publicable(f.s).slice(0, 240), quien: limpiar(f.an).slice(0, 40), ficheros: ficherosDe(f) });
  }
}
cambios.sort((a, b) => a.ts - b.ts);
writeFileSync(salida, JSON.stringify({ generado: new Date().toISOString(), fuente: 'historial de cambios de main en GitHub (git, con hora de la fusión)', repo: 'csilvasantin/32.-ConsejoAdmiraNextGame', desde, total: cambios.length, cambios }));
console.log('calendario-cambios.json: ' + cambios.length + ' cambios con hora desde ' + desde);
