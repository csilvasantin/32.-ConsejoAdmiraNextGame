import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMOS, URL_CALLAO_3D_STREAMING } from './win95-demos-lib.mjs';

test('Win95 Demos incluye Callao 3D Pixel Streaming protegido con Cloudflare Access', () => {
  assert.equal(URL_CALLAO_3D_STREAMING, 'https://callao3d.admira.live/');
  const item = DEMOS.find((d) => d.id === 'callao-3d-streaming');
  assert.ok(item, 'falta callao-3d-streaming en DEMOS');
  assert.equal(item.url, 'https://callao3d.admira.live/');
  assert.equal(item.action, 'open-tab');
  assert.equal(item.ico, 'callaocitylights');
  assert.ok(!/^demo\s/i.test(item.label), 'la etiqueta en Demos no debe empezar por Demo');
});
