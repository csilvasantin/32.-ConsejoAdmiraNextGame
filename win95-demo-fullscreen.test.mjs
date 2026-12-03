import test from 'node:test';
import assert from 'node:assert/strict';
import { esDemoNetscape, demoListaParaPantallaCompleta } from './win95-demo-fullscreen-lib.mjs';

test('Netscape reconoce las demos por origen y ruta', () => {
  const origen = 'https://www.admira.live';
  assert.equal(esDemoNetscape('/windows95/demo-dooh-gracia.html#acto-2', origen), true);
  assert.equal(esDemoNetscape('https://admira.tv/videoanalytics/xtore?modo=demo', origen), true);
  assert.equal(esDemoNetscape('https://www.admiranext.com/demo/', origen), true);
  assert.equal(esDemoNetscape('https://otro.example/windows95/demo-dooh-gracia.html', origen), false);
  assert.equal(esDemoNetscape('/windows95/', origen), false);
});

test('la demo espera al módem, la transferencia de Netscape y el iframe vigente', () => {
  const lista = { demo: true, online: true, loaded: true, iframeLoaded: true, loadId: 7, activeLoadId: 7 };
  assert.equal(demoListaParaPantallaCompleta(lista), true);
  for (const campo of ['demo', 'online', 'loaded', 'iframeLoaded']) {
    assert.equal(demoListaParaPantallaCompleta({ ...lista, [campo]: false }), false, campo);
  }
  assert.equal(demoListaParaPantallaCompleta({ ...lista, dialing: true }), false);
  assert.equal(demoListaParaPantallaCompleta({ ...lista, activeLoadId: 8 }), false);
});
