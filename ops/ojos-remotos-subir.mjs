#!/usr/bin/env node
/**
 * Puente local del AdmiraNeXT04: lee el frame de Ojos Remotos solo en
 * http://127.0.0.1:8360/snap.jpg y lo sube a admira.live (API con login de máquina).
 * No abre puertos al exterior. El token va en el entorno, nunca en el repo.
 *
 *   set OJOS_REMOTOS_TOKEN (o COUNCIL_MACHINE_TOKEN)
 *   node ops/ojos-remotos-subir.mjs
 *
 * Opciones: --once   --intervalo 2000   --url https://www.admira.live/api/win95/ojos-remotos
 */
const SNAP = 'http://127.0.0.1:8360/snap.jpg';
const DEST = process.env.OJOS_REMOTOS_URL || 'https://www.admira.live/api/win95/ojos-remotos';
const args = process.argv.slice(2);
const once = args.includes('--once');
const intervalo = Number((args.find((a, i) => a === '--intervalo' && args[i + 1]) && args[args.indexOf('--intervalo') + 1]) || 2000);
const dest = (args.find((a, i) => a === '--url' && args[i + 1]) && args[args.indexOf('--url') + 1]) || DEST;

function token() {
  return String(process.env.OJOS_REMOTOS_TOKEN || process.env.COUNCIL_MACHINE_TOKEN || '').trim();
}

async function ciclo() {
  const tok = token();
  if (!tok) {
    console.error('Falta OJOS_REMOTOS_TOKEN o COUNCIL_MACHINE_TOKEN en el entorno. No se lee ningún fichero de secretos.');
    process.exit(2);
  }
  const r = await fetch(SNAP, { headers: { accept: 'image/jpeg' } });
  if (!r.ok) throw new Error('visor local no disponible (' + r.status + ')');
  const tipo = (r.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
  if (tipo !== 'image/jpeg') throw new Error('el visor no devolvió JPEG');
  const buf = new Uint8Array(await r.arrayBuffer());
  const takenAt = new Date().toISOString();
  const up = await fetch(dest, {
    method: 'POST',
    headers: {
      'content-type': 'image/jpeg',
      'X-Council-Token': tok,
      'x-ojos-taken-at': takenAt,
    },
    body: buf,
  });
  if (!up.ok) throw new Error('subida ' + up.status + ' ' + (await up.text()).trim().slice(0, 120));
  const j = await up.json().catch(() => ({}));
  console.log('ok', j.bytes || buf.byteLength, 'bytes', takenAt);
  return buf.byteLength;
}

async function main() {
  if (once) {
    await ciclo();
    return;
  }
  for (;;) {
    try { await ciclo(); }
    catch (e) { console.error(String(e && e.message || e)); }
    await new Promise((res) => setTimeout(res, Math.max(800, intervalo)));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
