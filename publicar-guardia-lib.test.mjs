import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parsePrUrl, selloValido, esTrabajoPublicable, esConversacion, camposCierre, decidirCierre,
  tocaArchivoProhibido, prListoParaAuto, itemAuditoria, resumenAuditoria,
  textoInformeRutina, ESTADO_SIN_PUBLICAR, sanearTexto, extraerPrs,
} from './publicar-guardia-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));

test('parsePrUrl y selloValido', () => {
  const p = parsePrUrl('mira https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639 por favor');
  assert.equal(p.number, 639);
  assert.equal(p.repo, '32.-ConsejoAdmiraNextGame');
  assert.equal(selloValido('v.30.11.2026.r385.11:25'), true);
  assert.equal(selloValido('r385'), false);
});

test('esTrabajoPublicable: código sí, operativa no, escape publica=false', () => {
  assert.equal(esTrabajoPublicable({ texto: 'Arrancar el player de AdmiraTV a pantalla completa' }), false);
  assert.equal(esTrabajoPublicable({ texto: 'Que se puedan arrastrar las carpetas de la bandeja Win95', project_id: 'admira-live' }), true);
  assert.equal(esTrabajoPublicable({ texto: 'Que se puedan arrastrar las carpetas de la bandeja Win95' }), true);
  assert.equal(esTrabajoPublicable({ texto: 'Arrancar el player', pr_url: 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/1' }), true);
  assert.equal(esTrabajoPublicable({ texto: 'Cambio en Win95', publica: false }), false);
});

test('decidirCierre: operativa cierra como done; código sin PR queda terminado sin publicar', () => {
  const a = decidirCierre({ texto: 'Deja el player a pantalla completa', nota: 'Ya lo estaba, lo confirmé.' });
  assert.equal(a.estado, 'done');
  assert.equal(a.ok, true);
  const b = decidirCierre({ texto: 'Win95: arrastrar carpetas de la bandeja', nota: 'Hecho en local.', project_id: 'admira-live' });
  assert.equal(b.estado, ESTADO_SIN_PUBLICAR);
  assert.equal(b.ok, false);
  assert.match(b.motivo, /terminado sin publicar|PR ya mergeado|sello vivo/i);
});


test('chats y conversación sin project_id se cierran como done, no como terminado sin publicar', () => {
  const chat = '[chat-coetaneos] Carlos Silva → Elon Musk · hilo compartido admira.live · ICQGram (Vuelta al 95)\nContexto: el 401 de Show Control';
  assert.equal(esConversacion({ texto: chat, project_id: '', materialize_mission: false }), true);
  assert.equal(esTrabajoPublicable({ texto: chat, nota: 'No tengo el procedimiento del 401.', materialize_mission: false }), false);
  assert.equal(decidirCierre({ texto: chat, nota: 'Respuesta de chat, sin código.', materialize_mission: false }).estado, 'done');
  assert.equal(decidirCierre({ texto: 'El 401 del puente, sin procedimiento y sin código.', via: 'telegram_responder' }).estado, 'done');
  const arq = '[win95-arquitecto] (auto · 1 h sin elegir) Siguiente mejora de WinAmp (en admira.live/windows95)';
  assert.equal(esConversacion({ texto: arq, materialize_mission: false }), false);
  assert.equal(esTrabajoPublicable({ texto: arq, materialize_mission: false }), true);
  assert.equal(decidirCierre({ texto: arq, nota: 'Hecho en local.', materialize_mission: false }).estado, ESTADO_SIN_PUBLICAR);
  assert.equal(esTrabajoPublicable({ texto: 'Win95: arrastrar carpetas', project_id: 'admira-live' }), true);
  assert.equal(decidirCierre({ texto: 'Win95: arrastrar carpetas', nota: 'Hecho en local.', project_id: 'admira-live' }).estado, ESTADO_SIN_PUBLICAR);
});

test('decidirCierre: sello que no es el vivo, o PR sin mergear, o commit no en vivo', () => {
  const live = { version: 'v.30.11.2026.r385.11:25', git: '861bd4d' };
  const pr = 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639';
  const c = decidirCierre({ texto: 'Win95', url: pr, sello: 'v.29.11.2026.r379.20:29', live });
  assert.equal(c.estado, ESTADO_SIN_PUBLICAR);
  assert.match(c.motivo, /no es el de la versión en vivo/);
  const d = decidirCierre({ texto: 'Win95', url: pr, sello: live.version, live, prInfo: { merged: false } });
  assert.equal(d.estado, ESTADO_SIN_PUBLICAR);
  assert.match(d.motivo, /no está mergeado/);
  const e = decidirCierre({ texto: 'Win95', url: pr, sello: live.version, live, prInfo: { merged: true, mergeCommitSha: 'abc' }, commitEnVivo: false });
  assert.equal(e.estado, ESTADO_SIN_PUBLICAR);
  assert.match(e.motivo, /no está en la versión en vivo/);
  const f = decidirCierre({ texto: 'Win95', url: pr, sello: live.version, live, prInfo: { merged: true, mergeCommitSha: '861bd4d' }, commitEnVivo: true });
  assert.equal(f.ok, true);
  assert.equal(f.estado, 'done');
});

test('decidirCierre: con PR y sello pero sin poder verificar, no se da por hecho', () => {
  const live = { version: 'v.30.11.2026.r385.11:25', git: '861bd4d' };
  const r = decidirCierre({
    texto: 'Win95',
    url: 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639',
    sello: live.version,
    live,
  });
  assert.equal(r.estado, ESTADO_SIN_PUBLICAR);
  assert.equal(r.pendienteVerificacion, true);
});

test('tocaArchivoProhibido y prListoParaAuto', () => {
  assert.equal(tocaArchivoProhibido('windows95/index.html'), false);
  assert.equal(tocaArchivoProhibido('player.html'), true);
  assert.equal(tocaArchivoProhibido('foo/estado.json'), true);
  const now = Date.parse('2026-11-30T10:35:00Z');
  const base = { isDraft: false, mergeable: 'MERGEABLE', ciOk: true, title: 'Win95 · WinAmp: tooltip', files: ['win95-winamp-time.mjs'], now };
  assert.equal(prListoParaAuto({ ...base, updatedAt: '2026-11-30T09:00:00Z', horas: 3 }).ok, false);
  assert.equal(prListoParaAuto({ ...base, updatedAt: '2026-11-30T06:00:00Z', horas: 3 }).ok, true);
  assert.equal(prListoParaAuto({ ...base, updatedAt: '2026-10-01T06:00:00Z', horas: 3 }).ok, false);
  assert.equal(prListoParaAuto({ ...base, isDraft: true, updatedAt: '2026-11-30T06:00:00Z' }).ok, false);
  assert.equal(prListoParaAuto({ ...base, title: 'WIP no mergear', updatedAt: '2026-11-30T06:00:00Z' }).ok, false);
  assert.equal(prListoParaAuto({ ...base, files: ['kiosk/player.html'], updatedAt: '2026-11-30T06:00:00Z' }).ok, false);
});

test('sanearTexto oculta tokens e IPs; el informe no los cuela', () => {
  const t = sanearTexto('token ghp_abcdefghijk y host 10.0.0.5 listo');
  assert.doesNotMatch(t, /ghp_/);
  assert.doesNotMatch(t, /10\.0\.0\.5/);
  const inf = textoInformeRutina(resumenAuditoria({
    sello: 'v.30.11.2026.r385.11:25',
    items: [itemAuditoria({ tipo: 'pr', repo: 'admira.live', titulo: 'PR #638 WinAmp: parar al acabar la canción', detalle: 'Mergeable', url: 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/638', estado: 'listo para publicar', horas: 4, auto: true })],
  }));
  assert.match(inf, /Sin publicar/);
  assert.match(inf, /WinAmp: parar al acabar la canción/);
  assert.doesNotMatch(inf, /ghp_|Bearer /);
});

test('extraerPrs y camposCierre leen la nota', () => {
  const n = 'Hecho. PR https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639 sello v.30.11.2026.r385.11:25';
  assert.equal(extraerPrs(n)[0].number, 639);
  const c = camposCierre({ nota: n, sello: 'v.30.11.2026.r385.11:25' });
  assert.equal(c.pr.number, 639);
  assert.equal(c.sello, 'v.30.11.2026.r385.11:25');
});

test('el endpoint de auditoría y la ventana Win95 quedan detrás de la verja', () => {
  const api = readFileSync(join(raiz, 'functions/api/win95/sin-publicar.js'), 'utf8');
  const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');
  const puerta = readFileSync(join(raiz, 'functions/_puerta.js'), 'utf8');
  assert.match(api, /verificar/);
  assert.match(api, /emailGoogle/);
  assert.match(api, /GITHUB_TOKEN/);
  assert.doesNotMatch(api.replace(/gh[po]_/g, ''), /TOKEN\s*=\s*['\"]/);
  assert.match(html, /id="unpubw"/);
  assert.match(html, /data-folder="unpub"/);
  assert.match(html, /\/api\/win95\/sin-publicar/);
  assert.match(puerta, /PUERTA_FIRMA/);
});
