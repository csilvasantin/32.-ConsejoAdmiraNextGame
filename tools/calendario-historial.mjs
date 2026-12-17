#!/usr/bin/env node
// Historial de cambios del repositorio para el Calendario de Win95 (Carlos pt1588u, 13-dic-2026).
// Escribe calendario-historial.json con un elemento por cambio guardado (sin fusiones): fecha de Madrid,
// autor y título. Se quitan correos, direcciones de red, direcciones físicas y cadenas que parezcan claves,
// y las frases con cifras de consumo. No se inventa nada: sale del historial de git.
// Uso: node tools/calendario-historial.mjs <salida.json> [repo]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const salida = process.argv[2];
const repo = process.argv[3] || process.cwd();
if (!salida) { console.error('uso: node tools/calendario-historial.mjs <salida.json> [repo]'); process.exit(2); }

const limpiar = (t) => String(t || '')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo]')
  .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[dirección]')
  .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, '[dirección]')
  .replace(/\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{32,}\b/g, '[oculto]')
  .replace(/\s+/g, ' ').trim();
const consumo = (t) => /%|\bpor ?ciento\b/i.test(t) || (/\d/.test(t) && /\b(tokens?|consumos?|cuotas?|suscripci[oó]n|cr[eé]ditos?|uso)\b/i.test(t));

let raw = '';
try {
  raw = execFileSync('git', ['-C', repo, 'log', '--no-merges', '--format=%H%x09%cI%x09%an%x09%s'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) { raw = ''; }
const cambios = [];
for (const linea of raw.split('\n')) {
  if (!linea.trim()) continue;
  const [h, ci, an, ...resto] = linea.split('\t');
  const d = new Date(ci);
  if (Number.isNaN(d.getTime())) continue;
  const fecha = d.toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  let texto = limpiar(resto.join('\t'));
  if (consumo(texto)) texto = texto.split(/(?<=[.;!?])\s+/).filter((f) => !consumo(f)).join(' ').trim() || 'Cambio sin detalle publicable.';
  cambios.push({ fecha, ref: String(h).slice(0, 7), quien: limpiar(an).slice(0, 40), texto: texto.slice(0, 200) });
}
cambios.sort((a, b) => a.fecha.localeCompare(b.fecha));
writeFileSync(salida, JSON.stringify({ generado: new Date().toISOString(), fuente: 'historial de cambios del repositorio de admira.live (git)', total: cambios.length, cambios }));
console.log('calendario-historial.json: ' + cambios.length + ' cambios');
