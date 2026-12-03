// Niveles de programación del hackeo (Carlos t1305u): lenguajes medidos del corpus real + Go / Rust / ASM como representación.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { traducirLineas, analizar, NIVELES, NIVEL_ETIQUETA, NIVEL_DESCRIPCION, normalizarNivel } from "./win95-hackeo-niveles.mjs";
import { estadoVacio, aplicarOrden, resumenPublico, normalizarEstado } from "./win95-hackeo-lib.mjs";

const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const JS = [
  "// ─── functions/api/ejemplo.js ───",
  "import { json } from './util.js';",
  "const MAX = 200;",
  "function total(items, now) {",
  "  let t = 0;",
  "  for (const it of items) { t += it.size; }",
  "  if (t > MAX) return null;",
  "  if (now === 0) {",
  "    return json({ ok: true, total: t });",
  "  } else {",
  "    console.log(`fuera ${t}`);",
  "  }",
  "  return t || 1;",
  "}",
  "",
  "// ─── app/util.py ───",
  "def suma(a, b):",
  "    if a is None:",
  "        return b",
  "    return a + b",
  "",
  "// ─── estilos.css ───",
  ".boton {",
  "  color: red;",
  "}",
  "// ─── pagina.html ───",
  '<div class="caja"><p>Hola</p></div>',
];

test("niveles: lista fija, etiquetas honestas y valor raro → original", () => {
  assert.deepEqual([...NIVELES], ["original", "go", "rust", "asm"]);
  for (const n of NIVELES) assert.ok(NIVEL_ETIQUETA[n] && NIVEL_DESCRIPCION[n]);
  for (const n of ["go", "rust", "asm"]) assert.match(NIVEL_DESCRIPCION[n], /no es código real/);
  assert.equal(normalizarNivel("cobol"), "original"); assert.equal(normalizarNivel(undefined), "original");
  assert.equal(normalizarNivel("rust"), "rust");
});

test("original devuelve el mismo código; go/rust/asm son deterministas y distintos entre sí", () => {
  assert.deepEqual(traducirLineas(JS, "original"), JS);
  const go = traducirLineas(JS, "go"), rs = traducirLineas(JS, "rust"), as = traducirLineas(JS, "asm");
  assert.deepEqual(traducirLineas(JS, "go"), go); assert.deepEqual(traducirLineas(JS, "asm"), as);
  assert.notDeepEqual(go, rs); assert.notDeepEqual(go, as);
  assert.ok(go.length > 8 && rs.length > 8 && as.length > 8);
});

test("Go: funciones, :=, range y package; Rust: fn, let, snake_case y punto y coma; ASM: prólogo, saltos, ret", () => {
  const go = traducirLineas(JS, "go").join("\n"), rs = traducirLineas(JS, "rust").join("\n"), as = traducirLineas(JS, "asm").join("\n");
  assert.match(go, /package ejemplo/); assert.match(go, /func total\(items, now any\) \{/); assert.match(go, /t := 0/); assert.match(go, /for _, it := range items \{/);
  assert.match(go, /fmt\.Println\(fmt\.Sprintf\("fuera %v", t\)\)/); assert.match(go, /\} else \{/);
  assert.match(rs, /mod ejemplo/); assert.match(rs, /fn total\(items: &Valor, now: &Valor\) -> Valor \{/); assert.match(rs, /let mut t|let t = 0;/); assert.match(rs, /for it in items\.iter\(\) \{/);
  assert.match(rs, /fn suma\(a: &Valor, b: &Valor\)/); assert.match(rs, /a == None/);
  assert.match(as, /^total:$/m); assert.match(as, /push rbp/); assert.match(as, /mov rbp, rsp/); assert.match(as, /^\s+(jne|je|jge|jle|jg|jl|jz|jnz) \.\w+/m); assert.match(as, /^\s+ret$/m); assert.match(as, /call dom_elem/);
  assert.match(as, /^estilo_boton:$/m); assert.match(as, /section \.text/);
});

test("el CSS y el HTML también se traducen (Go/Rust/ASM) sin dejar el código tal cual", () => {
  const go = traducirLineas(JS, "go").join("\n");
  assert.match(go, /estilos\["\.boton"\] = Estilo\{/); assert.match(go, /"color": "red",/); assert.match(go, /dom\.Elem\("div"/);
  const rs = traducirLineas(JS, "rust").join("\n"); assert.match(rs, /Estilo::new\("\.boton"\)/); assert.match(rs, /dom::elem\("p"\)/);
});

test("seguridad: la representación nunca saca claves, IPs ni MACs (aunque el código real las llevara)", () => {
  const sucio = ["// ─── red.js ───", 'const host = "192.168.10.44";', 'const mac = "aa:bb:cc:dd:ee:ff";', 'const token = "ghp_abcdefghijklmnopqrstuvwxyz0123456789";',
    "function conecta(ip) { return fetch('http://10.0.0.7/x'); }", 'const k = "sk-abcdefghijklmnopqrstuvwxyz123456";'];
  for (const n of ["go", "rust", "asm"]) {
    const t = traducirLineas(sucio, n).join("\n");
    assert.doesNotMatch(t, /\b(?:\d{1,3}\.){3}\d{1,3}\b(?<!0\.0\.0\.0)/, n + ": sin IPs");
    assert.doesNotMatch(t, /(?:[0-9a-f]{2}:){5}[0-9a-f]{2}(?<!00:00:00:00:00:00)/i, n + ": sin MACs");
    assert.doesNotMatch(t, /ghp_|sk-abc|abcdefghijklmnopqrstuvwxyz0123/, n + ": sin claves");
  }
});

test("no inventa líneas ni totales: la salida va acotada y el Σ no se toca", () => {
  for (const n of ["go", "rust", "asm"]) assert.ok(traducirLineas(JS, n).length <= JS.length * 4);
  assert.deepEqual(traducirLineas(null, "go"), []); assert.deepEqual(traducirLineas([], "asm"), []);
  for (const f of ["win95-hackeo-niveles.mjs", "windows95/hackeo.html", "windows95/hackeo-control.html"]) assert.doesNotMatch(leer(f), /1\.0\d\d\.\d{3}\s*líneas|1027\d{3}/, f + ": ninguna cifra de líneas escrita a mano");
});

test("analizador: no se rompe con cualquier línea (fuzz con basura y con código raro)", () => {
  const raras = ["}", "});", "]);", "{", "((((", "if (", "for (;;)", "`${", "'", '"', "function", "=>", "/*", "*/", "<", "</", "#", "\\", "\u0000x", "a".repeat(500), "  ".repeat(60) + "x"];
  for (let i = 0; i < 300; i++) raras.push(raras[i % raras.length] + raras[(i * 7) % raras.length]);
  for (const n of ["go", "rust", "asm"]) { const out = traducirLineas(["// ─── x.js ───", ...raras], n); assert.ok(Array.isArray(out)); }
  for (const ext of ["py", "sh", "css", "html", "sql", "swift"]) for (const n of ["go", "rust", "asm"]) assert.ok(Array.isArray(traducirLineas(["// ─── x." + ext + " ───", ...raras], n)));
  assert.ok(analizar(["// ─── a.py ───", "def f(x):", "  if x:", "    return 1", "  else:", "    return 2", "y = 3"]).length >= 7);
});

test("estado: nivel de todos o por equipo, con login; valores raros se rechazan", () => {
  let e = estadoVacio(); assert.equal(e.nivel, "original");
  let r = aplicarOrden(e, { accion: "nivel", nivel: "go" }); assert.ok(r.ok); assert.equal(r.estado.nivel, "go");
  r = aplicarOrden(r.estado, { accion: "nivel", pc: "02", nivel: "asm" }); assert.equal(r.estado.niveles["02"], "asm");
  assert.equal(resumenPublico(r.estado).niveles["02"], "asm");
  r = aplicarOrden(r.estado, { accion: "nivel", pc: "02", nivel: "heredar" }); assert.deepEqual(r.estado.niveles, {});
  assert.equal(aplicarOrden(e, { accion: "nivel", nivel: "java" }).ok, false);
  assert.equal(normalizarEstado({ nivel: "<img>", niveles: { "01": "x", "09": "go", "03": "rust" } }).nivel, "original");
  assert.deepEqual(normalizarEstado({ niveles: { "01": "x", "09": "go", "03": "rust" } }).niveles, { "03": "rust" });
});

test("lanzador y vista de cada AdmiraNeXT: selector de nivel, etiqueta «representación», colores y Σ por lenguaje del corpus real", () => {
  const ctl = leer("windows95/hackeo-control.html"), pc = leer("windows95/hackeo.html");
  assert.match(ctl, /win95-hackeo-niveles\.mjs/); assert.match(ctl, /id="niveles"/); assert.match(ctl, /accion: "nivel"/); assert.match(ctl, /select class=\\?"nivelpc|class="nivelpc"|select\.nivelpc/);
  assert.match(ctl, /REPRESENTACIÓN EN/); assert.match(ctl, /no es código real/); assert.match(ctl, /nv-go/); assert.match(ctl, /nv-asm/);
  assert.match(ctl, /lenguajes_total_all/); assert.match(ctl, /lenguajes_unique/); assert.match(ctl, /id="hkLang"/); assert.match(ctl, /id="panelLang"/); assert.match(ctl, /sin duplicar/);
  assert.match(ctl, /aplicaNiveles\(\)/); assert.match(ctl, /T\.acum/);               // el contador de líneas tecleadas no se pierde al cambiar de nivel
  assert.match(pc, /win95-hackeo-niveles\.mjs/); assert.match(pc, /d\.niveles && d\.niveles\[pc\]/); assert.match(pc, /REPRESENTACIÓN /); assert.match(pc, /no es real/);
  assert.match(pc, /representación en/); assert.match(pc, /nv-go|nv-/);
  for (const s of [ctl, pc]) { assert.match(s, /\?v=20261203-niveles/); assert.doesNotMatch(s, /\bcursor:\s*none/); }
  assert.match(ctl, /Escape/);                                                         // Esc sigue cerrando el lanzador
  assert.match(pc, /Escape/); assert.match(pc, /vueltas/);                              // y en cada AdmiraNeXT, con el bucle
});

test("corpus: el generador mide líneas por lenguaje con los mismos ficheros y el mismo «sin duplicar» que el Σ", () => {
  const py = leer("tools/hackeo-corpus.py");
  assert.match(py, /lenguajes_total_all/); assert.match(py, /lenguajes_unique/); assert.match(py, /"lenguajes"/);
  // las funciones puras de Python, ejecutadas de verdad
  const salida = execFileSync("python3", ["-c", `
import importlib.util, json
s = importlib.util.spec_from_file_location("hk", "tools/hackeo-corpus.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(json.dumps({"js": m.lenguaje("a/b.MJS"), "html": m.lenguaje("x.html"), "css": m.lenguaje("x.scss"), "py": m.lenguaje("x.py"), "otro": m.lenguaje("x.zzz"),
  "suma": m.suma_por_lenguaje([("JavaScript", 3), ("HTML", 10), ("JavaScript", 4)])}))`], { cwd: new URL(".", import.meta.url).pathname, encoding: "utf8" });
  const r = JSON.parse(salida);
  assert.equal(r.js, "JavaScript"); assert.equal(r.html, "HTML"); assert.equal(r.css, "CSS"); assert.equal(r.py, "Python"); assert.equal(r.otro, "Otros");
  assert.deepEqual(r.suma, { HTML: 10, JavaScript: 7 }); assert.deepEqual(Object.keys(r.suma), ["HTML", "JavaScript"]);   // ordenado de más a menos
});
