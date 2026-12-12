// Menú H del home (12-dic-2026, Carlos 13:31): sección «Voz: Real / Robot» global, mismo estado que /voces y Win95.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const menu = readFileSync(new URL('./assets/consejo-menu-h.js', import.meta.url), 'utf8');
const idx = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

test('el menú H tiene la sección Voz con Real y Robot, conectada a AdmiraVoces y a admira_voz_modo', () => {
  assert.match(menu, /function seccionVoz\(\)/);
  assert.match(menu, /data-mh="voz" data-v="real"/);
  assert.match(menu, /data-mh="voz" data-v="robot"/);
  assert.match(menu, /V\.setModoGlobal\(m\)/);
  assert.match(menu, /V\.modoGlobal\(\)/);
  assert.match(menu, /'admira_voz_modo'/);   // sin el módulo, misma clave directa
  assert.match(menu, /seccionMesa\(gen\) \+ seccionVoz\(\) \+ seccionConsejeros\(gen\)/);
  assert.match(menu, /if \(acc === 'voz'\) \{ ponerModoVoz\(v\); pintar\(\); return; \}/);
});

test('el home carga consejeros-voces.js (AdmiraVoces) y la versión nueva del menú H', () => {
  assert.match(idx, /consejeros-voces\.js\?v=20261212-voz-modo/);
  assert.match(idx, /consejo-menu-h\.js\?v=20261212-altavoz-proyectos/);
});
