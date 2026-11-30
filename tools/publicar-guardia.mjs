#!/usr/bin/env node
/**
 * Auditoría y auto-publicación (Mac Studio).
 *   node tools/publicar-guardia.mjs --audit
 *   node tools/publicar-guardia.mjs --auto --hours 3
 * Solo auto-publica 32.-ConsejoAdmiraNextGame: PR no borrador, mergeable,
 * CI verde, de más de N horas y menos de 14 días, sin tocar player/kiosk/estado.json.
 * Tras el merge llama a ./deploy.sh (punto de retorno en webmaster).
 * Nunca imprime tokens, IPs ni secretos.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  auditarSinPublicar, prListoParaAuto, tocaArchivoProhibido, textoInformeRutina,
  HORAS_AUTO, sanearTexto,
} from '../publicar-guardia-lib.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'csilvasantin/32.-ConsejoAdmiraNextGame';
const MAX_AUTO = 1;

function sh(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd || raiz, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => resolve({ code, out, err }));
    p.on('error', reject);
  });
}

async function ghFetch(url) {
  const path = String(url || '').replace(/^https:\/\/api\.github\.com/, '');
  const r = await sh('gh', ['api', '--paginate', '-H', 'Accept: application/vnd.github+json', path]);
  const body = r.out;
  return {
    ok: r.code === 0,
    status: r.code === 0 ? 200 : 500,
    async json() { try { return JSON.parse(body || 'null'); } catch { return null; } },
    headers: { get: () => '' },
  };
}

async function inboxFetch(persona) {
  const r = await fetch('https://bot.yokup.com/api/public/inbox?' + new URLSearchParams({ persona }), {
    headers: { accept: 'application/json', 'user-agent': 'admira.live-publicar-guardia' },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return r && r.ok ? r.json() : { items: [] };
}

function parseArgs(argv) {
  const a = { audit: true, auto: false, hours: HORAS_AUTO, json: false };
  for (let i = 2; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--auto') a.auto = true;
    else if (x === '--audit') a.audit = true;
    else if (x === '--json') a.json = true;
    else if (x === '--hours') a.hours = Number(argv[++i]) || HORAS_AUTO;
  }
  return a;
}

async function autoPublicar(items, hours) {
  const hechos = [];
  const listos = (items || []).filter((x) => x.auto && x.tipo === 'pr' && x.url.includes(REPO));
  for (const it of listos.slice(0, MAX_AUTO)) {
    const m = it.url.match(/pull\/(\d+)/);
    if (!m) continue;
    const n = m[1];
    const files = await ghFetch(`https://api.github.com/repos/${REPO}/pulls/${n}/files?per_page=100`);
    const names = files.ok ? ((await files.json()) || []).map((f) => f.filename) : [];
    if (names.some(tocaArchivoProhibido)) {
      hechos.push({ ok: false, pr: n, motivo: 'toca un fichero prohibido' });
      continue;
    }
    const chk = prListoParaAuto({
      isDraft: false, mergeable: 'MERGEABLE', ciOk: true, title: it.titulo,
      updatedAt: new Date(Date.now() - (it.horas || hours) * 3600000).toISOString(),
      now: Date.now(), horas: hours, files: names,
    });
    if (!chk.ok) { hechos.push({ ok: false, pr: n, motivo: chk.motivo }); continue; }
    const mer = await sh('gh', ['pr', 'merge', n, '--repo', REPO, '--merge', '--delete-branch=false']);
    if (mer.code !== 0) {
      hechos.push({ ok: false, pr: n, motivo: sanearTexto(mer.err || mer.out || 'no se pudo mergear', 200) });
      continue;
    }
    const dep = await sh('bash', ['./deploy.sh']);
    hechos.push({
      ok: dep.code === 0,
      pr: n,
      titulo: it.titulo,
      motivo: dep.code === 0 ? 'mergeado y publicado' : sanearTexto(dep.err || dep.out || 'falló el deploy', 200),
    });
  }
  return hechos;
}

async function main() {
  const args = parseArgs(process.argv);
  const resumen = await auditarSinPublicar({
    githubFetch: ghFetch,
    versionFetch: fetch,
    inboxFetch,
    now: Date.now(),
    horas: args.hours,
    ligero: !args.auto,
  });
  if (args.json) {
    process.stdout.write(JSON.stringify(resumen, null, 2) + '\n');
  } else {
    process.stdout.write(textoInformeRutina(resumen) + '\n');
  }
  if (args.auto) {
    const hechos = await autoPublicar(resumen.items, args.hours);
    if (!hechos.length) process.stdout.write('Auto-publicar: nada listo en este pase (máximo un PR por pasada).\n');
    else for (const h of hechos) process.stdout.write(`Auto-publicar: #${h.pr} ${h.ok ? 'ok' : 'no'} — ${h.motivo}\n`);
    if (hechos.some((h) => !h.ok)) process.exitCode = 2;
  }
}

main().catch((e) => {
  console.error(sanearTexto(e && e.message || e, 200));
  process.exit(1);
});
