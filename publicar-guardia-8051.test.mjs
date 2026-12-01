import {test} from 'node:test';
import assert from 'node:assert/strict';
import {versionUrlParaEncargo, decidirCierre, compararSellos} from './publicar-guardia-lib.mjs';

const PR = 'https://github.com/csilvasantin/admira-next-web/pull/571';
const VIVO_ANW = {version: 'v.30.11.2026.r2.21:49', git: 'ec4f6bb8cb55f7fd14d1b6547fc32ef278ff6e22'};

test('#8051: el project_id del encargo elige su version.json cuando no hay PR', () => {
  assert.equal(versionUrlParaEncargo({project_id: 'admiranext', texto: 'algo de admira.live'}), 'https://www.admiranext.com/version.json');
  assert.equal(versionUrlParaEncargo({project_id: 'admira-live'}), 'https://www.admira.live/version.json');
  assert.equal(versionUrlParaEncargo({project_id: 'ainimation'}), 'https://www.ainimation.studio/version.json');
  // El PR sigue mandando sobre el project_id.
  assert.equal(versionUrlParaEncargo({pr: {owner: 'csilvasantin', repo: '32.-ConsejoAdmiraNextGame'}, project_id: 'admiranext'}), 'https://www.admira.live/version.json');
});

test('#8051: compararSellos ordena por fecha, hora y release', () => {
  assert.equal(compararSellos('v.30.11.2026.r1.18:16', 'v.30.11.2026.r2.21:49'), -1);
  assert.equal(compararSellos('v.01.12.2026.r1.08:00', 'v.30.11.2026.r409.23:06'), 1);
  assert.equal(compararSellos('v.30.11.2026.r2.21:49', 'v.30.11.2026.r2.21:49'), 0);
  assert.equal(compararSellos('nope', 'v.30.11.2026.r2.21:49'), null);
});

test('#8051: sello anterior con commit ancestro del git vivo del proyecto cierra done con el sello vivo', () => {
  const d = decidirCierre({pr_url: PR, sello: 'v.30.11.2026.r1.18:16', project_id: 'admiranext', live: VIVO_ANW, prInfo: {merged: true}, commitEnVivo: true});
  assert.equal(d.ok, true);
  assert.equal(d.estado, 'done');
  assert.equal(d.sello, 'v.30.11.2026.r2.21:49');
  assert.equal(d.selloVivo, 'v.30.11.2026.r2.21:49');
});

test('#8051: sin sello pero con commit en vivo comprobado también cierra con el sello vivo', () => {
  const d = decidirCierre({pr_url: PR, project_id: 'admiranext', live: VIVO_ANW, prInfo: {merged: true}, commitEnVivo: true});
  assert.equal(d.ok, true);
  assert.equal(d.sello, VIVO_ANW.version);
});

test('#8051: commit que no está en el vivo del proyecto sigue sin publicar', () => {
  const d = decidirCierre({pr_url: PR, sello: VIVO_ANW.version, project_id: 'admiranext', live: VIVO_ANW, prInfo: {merged: true}, commitEnVivo: false});
  assert.equal(d.ok, false);
  assert.equal(d.estado, 'terminado_sin_publicar');
});

test('#8051: PR sin mergear no cierra aunque el sello coincida', () => {
  const d = decidirCierre({pr_url: PR, sello: VIVO_ANW.version, project_id: 'admiranext', live: VIVO_ANW, prInfo: {merged: false}, commitEnVivo: false});
  assert.equal(d.ok, false);
});

test('#8051: sello posterior al vivo (inventado o de otro sitio) no cierra', () => {
  const d = decidirCierre({pr_url: PR, sello: 'v.01.12.2026.r9.09:00', project_id: 'admiranext', live: VIVO_ANW, prInfo: null, commitEnVivo: null});
  assert.equal(d.ok, false);
  assert.match(d.motivo, /no es el de la versión en vivo/);
});

test('#8051: sello anterior sin poder comprobar el commit no se da por hecho', () => {
  const d = decidirCierre({pr_url: PR, sello: 'v.30.11.2026.r1.18:16', project_id: 'admiranext', live: VIVO_ANW, prInfo: null, commitEnVivo: null});
  assert.equal(d.ok, false);
  assert.equal(d.estado, 'terminado_sin_publicar');
});

import {auditarEncargos} from './publicar-guardia-lib.mjs';
test('#8051: la auditoría mira cada encargo contra el version.json de su proyecto', async () => {
  const fila = {id: 8020, status: 'terminado_sin_publicar', text: 'Pizarra', project_id: 'admiranext', pr_url: PR, sello: 'v.30.11.2026.r2.21:49'};
  const hecho = {...fila, id: 8021, status: 'done'};
  const lives = {'https://www.admiranext.com/version.json': VIVO_ANW, 'https://www.admira.live/version.json': {version: 'v.30.11.2026.r409.23:06', git: '6032817'}};
  const items = await auditarEncargos({inboxFetch: async () => ({items: [hecho]}), live: lives['https://www.admira.live/version.json'], lives, now: Date.now()});
  assert.equal(items.length, 0);
  const rojo = await auditarEncargos({inboxFetch: async () => ({items: [fila]}), lives, now: Date.now()});
  assert.equal(rojo.length, 1);
});
