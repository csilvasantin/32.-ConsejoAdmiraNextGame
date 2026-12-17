import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// t1383u (25-nov-2026): una pantalla con cookie de kiosco de www (GET /puerta/kiosco) entra en solo lectura sin Google.
test('auth-gate: kiosco reconocido por /puerta/estado entra en solo lectura; si no, Google', () => {
  const src = fs.readFileSync(new URL('./auth-gate.js', import.meta.url), 'utf8');
  assert.match(src, /function kioscoOGoogle\(\)/);
  assert.match(src, /fetch(?:Tope)?\("\/puerta\/estado", \{ credentials:"same-origin"/);
  assert.match(src, /e\.tipo === "kiosco"\) \{ entrarAgente\(\{ name: "kiosco" \}\)/);
  assert.match(src, /\.catch\(kioscoOGoogle\);/);
  assert.doesNotMatch(src, /gateCsrf = String\(e/);   // el kiosco nunca recibe csrf de escritura
});

test('auth-gate: la entrada no depende de FleetControl (#8277): /puerta/estado primero, Fleet con tope y en segundo plano', () => {
  const src = fs.readFileSync(new URL('./auth-gate.js', import.meta.url), 'utf8');
  const primeraPuerta = src.indexOf('fetchTope("/puerta/estado"');
  const primeraFleet = src.indexOf('fetchTope(AUTH_API + "/auth/session"');
  assert.ok(primeraPuerta > 0 && primeraFleet > 0);
  assert.ok(src.indexOf('fetchTope("/puerta/estado", { credentials:"same-origin", cache:"no-store" }, 6000)\n    .then') > 0, 'la puerta de Cloudflare se consulta al cargar');
  assert.match(src, /e\.tipo === "persona"\) \{ entrarPersonaPuerta\(\); csrfFleetEnSegundoPlano\(\); return; \}/);
  assert.doesNotMatch(src, /\n  fetch\(AUTH_API \+ "\/auth\/session"/, 'ninguna espera a Fleet sin tiempo tope');
  assert.match(src, /ctl\.abort\(\)/);
});
