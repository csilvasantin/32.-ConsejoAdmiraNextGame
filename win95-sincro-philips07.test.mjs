import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PANEL_ID, PANEL_TITLE, SCREEN_CANONICAL, SCREEN_ALIAS, VIRTUAL_PLAYER,
  AUDIENCIA_URL, OJOS_URL, ESTADO_URL, SIN_DATO, KINDS,
  kindForButton, payloadAudiencia, formatHoraMadrid, estadoVisible,
  cambioObservado, redactar, corsPermitido, CORS_ORIGINS,
} from './win95-sincro-philips07-lib.mjs';
import { parseRunCommand } from './win95-experto-lib.mjs';
import { listDemos } from './win95-demos-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');

test('botones de prueba mapean a los kinds del relé y la base es none', () => {
  assert.equal(kindForButton('persona'), 'person');
  assert.equal(kindForButton('bici'), 'bicycle');
  assert.equal(kindForButton('coche'), 'car');
  assert.equal(kindForButton('base'), 'none');
  assert.equal(kindForButton('xyz'), null);
  assert.deepEqual(payloadAudiencia('person'), { screen: VIRTUAL_PLAYER, kind: 'person' });
  assert.deepEqual(payloadAudiencia('none'), { screen: VIRTUAL_PLAYER, kind: 'none' });
  assert.equal(payloadAudiencia('foo'), null);
  assert.equal(VIRTUAL_PLAYER, 'xtore-virtual-zapatillas');
  assert.equal(SCREEN_CANONICAL, 'p7-mupi');
  assert.equal(SCREEN_ALIAS, 'terminator-philips');
  assert.equal(AUDIENCIA_URL, 'https://admira.tv/api/audiencia-virtual');
});

test('sin telemetría el estado dice «sin dato», nunca una IP', () => {
  const sucio = {
    ok: true,
    item: null,
    ip: '10.0.0.1',
    mac: 'aa:bb:cc:dd:ee:ff',
    device: { host: 'secret' },
    producer: 'no',
  };
  const limpio = redactar(sucio);
  assert.equal(limpio.ip, undefined);
  assert.equal(limpio.mac, undefined);
  assert.equal(limpio.device, undefined);
  assert.equal(limpio.producer, undefined);
  const e = estadoVisible({
    pairing: { source: { screen: VIRTUAL_PLAYER, mode: 'conditional' } },
    now: sucio,
  });
  assert.equal(e.emite, SIN_DATO);
  assert.equal(e.telemetria, SIN_DATO);
  assert.equal(e.pareja, VIRTUAL_PLAYER);
  assert.equal(e.modo, 'conditional');
  assert.equal(JSON.stringify(e).includes('10.0.0.1'), false);
});

test('con ítem en emisión se ve el título y un cambio de título se marca', () => {
  const e = estadoVisible({
    pairing: { source: { screen: VIRTUAL_PLAYER, mode: 'conditional' } },
    now: { lastSeen: '2026-12-02T10:00:00Z', item: { title: 'Pump Up the Jam' } },
  });
  assert.equal(e.emite, 'Pump Up the Jam');
  assert.equal(e.telemetria, 'ok');
  assert.equal(cambioObservado({ emite: SIN_DATO }, e), true);
  assert.equal(cambioObservado(e, e), false);
  assert.equal(cambioObservado({ frameHash: 'a' }, { emite: SIN_DATO, frameHash: 'b' }), true);
});

test('la hora se formatea en Europe/Madrid o es «sin dato»', () => {
  assert.equal(formatHoraMadrid(null), SIN_DATO);
  assert.equal(formatHoraMadrid('no-es-fecha'), SIN_DATO);
  const s = formatHoraMadrid('2026-12-02T10:52:57Z');
  assert.match(s, /2026/);
  assert.match(s, /11:52:57/); // UTC+1 en diciembre
});

test('CORS del relé solo admite admira.live, no un origen cualquiera', () => {
  assert.ok(CORS_ORIGINS.includes('https://www.admira.live'));
  assert.equal(corsPermitido('https://www.admira.live'), true);
  assert.equal(corsPermitido('https://evil.example'), false);
  assert.equal(corsPermitido(''), false);
});

test('Win95 abre Sincro Philips07 desde Documentos, Configuración y Ejecutar', () => {
  const demo = listDemos().find((d) => d.id === 'sincro-philips07');
  assert.ok(demo);
  assert.equal(demo.label, PANEL_TITLE);
  assert.equal(demo.action, 'sincro-philips07');
  assert.match(html, /id="sincroph"/);
  assert.match(html, /aria-label="Sincro Philips07"/);
  assert.match(html, /if\(d\.action==='sincro-philips07'\)\{ openSincroPhilips\(\); return; \}/);
  assert.match(html, /item\('demoAdmira','Sincro Philips07…',function\(\)\{ openSincroPhilips\(\); \}\)/);
  assert.match(html, /function openSincroPhilips\(\)/);
  assert.match(html, /win95-sincro-philips07-lib\.mjs\?v=/);
  assert.match(html, /id="spFrame"/);
  assert.match(html, /id="spPersona"/);
  assert.match(html, /id="spBici"/);
  assert.match(html, /id="spCoche"/);
  assert.match(html, /id="spBase"/);
  assert.match(html, /id="spEmite"/);
  assert.match(html, /id="spEnviado"/);
  assert.match(html, /id="spCambio"/);
  assert.doesNotMatch(html, /127\.0\.0\.1:8360/);
  assert.match(html, /L\.OJOS_URL/);
  assert.match(html, /L\.ESTADO_URL/);
  assert.match(html, /L\.AUDIENCIA_URL/);
  const sincro = parseRunCommand('sincro');
  assert.equal(sincro.ok, true);
  assert.equal(sincro.action, 'sincro-philips07');
  assert.equal(parseRunCommand('philips07').action, 'sincro-philips07');
  assert.equal(parseRunCommand('ojos remotos').action, 'sincro-philips07');
});

test('existen el puente de subida y las APIs, y no guardan claves', () => {
  assert.ok(existsSync(join(root, 'ops/ojos-remotos-subir.mjs')));
  assert.ok(existsSync(join(root, 'functions/api/win95/ojos-remotos.js')));
  assert.ok(existsSync(join(root, 'functions/api/win95/sincro-philips07.js')));
  const up = readFileSync(join(root, 'ops/ojos-remotos-subir.mjs'), 'utf8');
  assert.match(up, /127\.0\.0\.1:8360\/snap\.jpg/);
  assert.doesNotMatch(up, /eyJ[A-Za-z0-9_-]{20,}/);
  assert.match(up, /X-Council-Token|Authorization/);
  const api = readFileSync(join(root, 'functions/api/win95/ojos-remotos.js'), 'utf8');
  assert.match(api, /sesionConsejero/);
  assert.match(api, /tokenMaquina/);
  assert.match(api, /OJOS_REMOTOS_TOKEN/);
  assert.match(api, /private, no-store/);
});
