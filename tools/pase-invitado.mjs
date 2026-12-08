#!/usr/bin/env node
/*
 * Emite pases de invitado de www.admira.live (ver functions/_invitado.js).
 *
 *   node tools/pase-invitado.mjs --dias 90 [--clave ~/.config/admira/pase-invitado.jwk] [--skins next,pa-netflix,...]
 *   node tools/pase-invitado.mjs --nueva-clave ~/.config/admira/pase-invitado.jwk   (genera la pareja y imprime SOLO la pública)
 *
 * La clave PRIVADA vive en un fichero fuera del repo (permisos 600) y nunca se imprime. Imprime una línea por skin:
 * «skin<TAB>enlace». Cada pase lleva un id aleatorio (j) para poder revocarlo.
 */
import fs from 'node:fs';
import os from 'node:os';
import { webcrypto as c } from 'node:crypto';
import { SKINS_INVITADO, TOPE_PASE_S } from '../functions/_invitado.js';
import { b64u } from '../functions/_puerta.js';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const ruta = (arg('clave', os.homedir() + '/.config/admira/pase-invitado.jwk')).replace(/^~/, os.homedir());
const enc = new TextEncoder();

if (process.argv.includes('--nueva-clave')) {
  const f = arg('nueva-clave').replace(/^~/, os.homedir());
  if (fs.existsSync(f)) { console.error('Ya existe ' + f + ': no se sobrescribe.'); process.exit(1); }
  const k = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  fs.writeFileSync(f, JSON.stringify(await c.subtle.exportKey('jwk', k.privateKey)), { mode: 0o600 });
  const pub = await c.subtle.exportKey('jwk', k.publicKey);
  console.log(JSON.stringify({ kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }));
  process.exit(0);
}

const dias = Number(arg('dias', '90'));
if (!(dias > 0) || dias * 86400 > TOPE_PASE_S) { console.error('--dias entre 1 y ' + TOPE_PASE_S / 86400); process.exit(1); }
const skins = String(arg('skins', SKINS_INVITADO.join(','))).split(',').map((x) => x.trim()).filter(Boolean);
for (const s of skins) if (!SKINS_INVITADO.includes(s)) { console.error('Skin no permitida: ' + s); process.exit(1); }
const priv = await c.subtle.importKey('jwk', JSON.parse(fs.readFileSync(ruta, 'utf8')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
const base = arg('base', 'https://www.admira.live');
const ahora = Math.floor(Date.now() / 1000);
for (const k of skins) {
  const j = b64u(c.getRandomValues(new Uint8Array(9)));
  const cuerpo = b64u(enc.encode(JSON.stringify({ v: 1, j, k, i: ahora, x: ahora + Math.round(dias * 86400) })));
  const firma = await c.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, enc.encode('admira-pase-invitado-v1\0' + cuerpo));
  console.log(k + '\t' + base + '/puerta/invitado?p=' + cuerpo + '.' + b64u(firma));
}
