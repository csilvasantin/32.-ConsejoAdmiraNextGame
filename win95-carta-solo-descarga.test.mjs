// t1615u (Carlos 20-12-2026): la carta RTVE solo aparece si hay que descargar; si está en disco, nunca.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
const fn = (n) => { const i = html.indexOf("function " + n + "("); assert.ok(i > 0); return html.slice(i, html.indexOf("\n}\n", i) + 2); };
test("caso en caché: no se pinta la carta antes de saber el origen", () => {
  const m = fn("ssPlMostrarItem");
  assert.doesNotMatch(m, /'Cargando '\+tipoTxt\+'…',30\);\n\s*if\(it\.tipo==='interactive'\)/);
  assert.match(m, /mostrarProgreso&&ssPlCartaVisible\(\)/);
  assert.match(m, /ssPlCartaVisible\(\)&&SS_HT\.loadPct<88/);
});
test("caso sin caché: la carta sale al descargar (onProgress) o al ir por red", () => {
  const m = fn("ssPlMostrarItem");
  assert.equal((m.match(/mostrarProgreso&&origen==='red'&&!SS_HT\.loadDone\) ssPlLoaderShow/g) || []).length, 2);
  assert.equal((m.match(/if\(mostrarProgreso\) ssPlLoaderShow\('Protector · '\+labelTag,'Descargando '/g) || []).length, 2);
  assert.match(m, /SS_HT\.cartaEspera=setTimeout\([\s\S]*?,600\)/);
});
