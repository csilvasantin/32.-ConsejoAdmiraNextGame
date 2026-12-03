import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ACTION, DEMO_ID, DEFAULT_TAB_TITLE, FLAG_AUTO_TAB, HUECOS, IEU_URL, MONITOR_PRUEBAS,
  PANEL_ID, PANEL_TITLE, XTORE_URL, chromeKioskArgs, comandoArranque, elegirMonitor, flagsProhibidos,
} from './win95-demo-zapatillas-lib.mjs';
import { listDemos, demoById } from './win95-demos-lib.mjs';
import { parseRunCommand } from './win95-experto-lib.mjs';

test('Documentos: Demo Zapatillas orquesta Sincro y Xtore, ya no es solo un enlace', () => {
  const d = demoById(DEMO_ID);
  assert.equal(d.label, 'Demo Zapatillas');
  assert.equal(d.action, ACTION);
  assert.equal(d.url, XTORE_URL);
  assert.equal(listDemos().filter((x) => x.action === ACTION).length, 1);
});

test('Ejecutar entiende zapatillas, segmentado y playersegmentado', () => {
  for (const cmd of ['zapatillas', 'segmentado', 'playersegmentado', 'demo zapatillas']) {
    const r = parseRunCommand(cmd);
    assert.equal(r.ok, true, cmd);
    assert.equal(r.action, ACTION, cmd);
  }
});

test('el kiosko usa perfil dedicado, auto-selección de pestaña y no toca el monitor 1 del 04', () => {
  const screens04 = [
    { deviceName: MONITOR_PRUEBAS, primary: false, x: 0, y: 0, width: 1920, height: 1080 },
    { deviceName: '\\\\.\\DISPLAY2', primary: true, x: 1920, y: 0, width: 1920, height: 1080 },
  ];
  const mon = elegirMonitor(screens04, 'AdmiraNeXT04');
  assert.equal(mon.ok, true);
  assert.equal(mon.screen.deviceName, MONITOR_PRUEBAS);
  assert.equal(mon.screen.x, 0);
  const no = elegirMonitor([screens04[1]], 'AdmiraNeXT02');
  assert.equal(no.ok, false);
  const args = chromeKioskArgs({
    profileDir: 'C:\\Users\\demo\\AppData\\Local\\AdmiraNeXT-demo-zapatillas',
    tabTitle: DEFAULT_TAB_TITLE,
    bounds: mon.screen,
    urls: [IEU_URL, XTORE_URL],
  });
  assert.ok(args.some((a) => a.startsWith('--user-data-dir=') && a.includes('AdmiraNeXT-demo-zapatillas')));
  assert.ok(args.includes(`${FLAG_AUTO_TAB}=${DEFAULT_TAB_TITLE}`));
  assert.ok(args.includes('--window-position=0,0'));
  assert.ok(args.includes(IEU_URL) && args.includes(XTORE_URL));
  assert.deepEqual(flagsProhibidos(args), []);
  assert.ok(!args.includes('--kiosk'));
  assert.ok(!args.some((a) => a.includes('disable-component-update')));
  assert.equal(comandoArranque({ dryRun: true }).includes('--dry-run'), true);
});

test('en el 01 o el 03 se puede usar un monitor secundario; sin pantallas, no arranca', () => {
  const screens = [
    { deviceName: '\\\\.\\DISPLAY1', primary: true, x: 0, y: 0, width: 1920, height: 1080 },
    { deviceName: '\\\\.\\DISPLAY2', primary: false, x: 1920, y: 0, width: 1280, height: 720 },
  ];
  const mon = elegirMonitor(screens, 'AdmiraNeXT03');
  assert.equal(mon.ok, true);
  assert.equal(mon.screen.deviceName, '\\\\.\\DISPLAY2');
  assert.equal(elegirMonitor([], 'AdmiraNeXT01').ok, false);
});

test('el orquestador y el lanzador existen, y Win95 los cablea sin claves', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  const kiosko = readFileSync(new URL('./ops/demo-zapatillas-kiosko.mjs', import.meta.url), 'utf8');
  assert.match(html, new RegExp(`id="${PANEL_ID}"`));
  assert.match(html, /openDemoZapatillas/);
  assert.match(html, /L\.ACTION|demo-zapatillas/);
  assert.match(html, /win95-demo-zapatillas-lib\.mjs/);
  assert.equal(PANEL_TITLE, 'Demo Zapatillas');
  assert.equal(HUECOS.length >= 6, true);
  assert.equal(HUECOS.some((h) => h.id === 'ojos' && /secretos/i.test(h.detalle)), true);
  assert.match(kiosko, /OJOS_REMOTOS_TOKEN|no lee ficheros de secretos/i);
  assert.doesNotMatch(html, /127\.0\.0\.1:8360/);
  assert.doesNotMatch(kiosko, /hide-cursor|DisableHideCursor|disable-component-update/);
});
