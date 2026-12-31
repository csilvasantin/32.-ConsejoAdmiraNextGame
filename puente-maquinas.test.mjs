import test from "node:test";
import assert from "node:assert/strict";
import {
  clasificar, normalizarMaquina, crearAlta, canjearAlta, maquinaPorToken, crearTrabajo, tomarTrabajo,
  resultadoTrabajo, estadoTrabajo, decidir, estadoMaquinas, latidoVigilante, sanearSalida, pendientesAprobacion, leerRegistro,
} from "./functions/_puente-maquinas.js";
import { onRequestGet, onRequestPost } from "./functions/api/win95/maquinas.js";

function envMem() { const m = new Map(); return { RECORTE_KV: { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }, _m: m }; }

test("nombres de máquina", () => {
  assert.equal(normalizarMaquina("03"), "AdmiraNeXT03");
  assert.equal(normalizarMaquina("AdmiraNeXT05"), "AdmiraNeXT05");
  assert.equal(normalizarMaquina("MBP14"), "MacBookProNegro14");
  assert.equal(normalizarMaquina("MacBookPro16"), "MacBookPro16");
  assert.equal(normalizarMaquina("mac studio"), "MacStudio");
  assert.equal(normalizarMaquina("nevera"), null);
});

test("niveles de permiso", () => {
  for (const c of ["sw_vers", "system_profiler SPHardwareDataType", "sysctl -n hw.model", "df -h", "uname -a", "nvidia-smi", "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM", "Get-Process | Sort-Object CPU -Descending | Select-Object -First 5"]) {
    assert.equal(clasificar(c, "MacBookProNegro14").nivel, "lectura", c);
  }
  assert.equal(clasificar("sysctl -w kern.x=1", "MacMini").nivel, "aprobacion");
  assert.equal(clasificar("New-Item x.txt", "AdmiraNeXT03").nivel, "aprobacion");
  assert.equal(clasificar("sw_vers > /tmp/a", "MacMini").nivel, "aprobacion");
  for (const c of ["rm -rf /tmp/x", "Remove-Item -Recurse C:\\temp", "format C:", "cursor: none", "[Win32]::ShowCursor($false)"]) {
    assert.equal(clasificar(c, "AdmiraNeXT03").nivel, "denegado", c);
  }
  assert.equal(clasificar("shutdown -h now", "MacStudio").nivel, "denegado");
  assert.equal(clasificar("sudo reboot", "MacMini").nivel, "denegado");
  assert.equal(clasificar("cat .env", "AdmiraNeXT03").nivel, "denegado");
  assert.equal(clasificar("printenv", "MacBookProNegro14").nivel, "denegado");
  assert.equal(clasificar("curl https://www.admira.live/api/council/carlos-silva-info", "AdmiraNeXT03").nivel, "denegado");
  assert.equal(clasificar("open /consejeros/", "AdmiraNeXT03").nivel, "denegado");
});

test("sanea secretos en la salida", () => {
  const s = sanearSalida("API_KEY=abc123xyz\\nAuthorization: Bearer abcdefghijkl\\ntoken: qwerty12345");
  assert.ok(!s.includes("abc123xyz"));
  assert.ok(!s.includes("abcdefghijkl"));
  assert.ok(!s.includes("qwerty12345"));
});

test("alta, token con hash y un solo uso", async () => {
  const env = envMem();
  const a = await crearAlta(env, "MBP14", "Carlos");
  assert.equal(a.ok, true);
  assert.equal(a.codigo.length, 8);
  const mal = await canjearAlta(env, { codigo: a.codigo, maquina: "MacBookPro16" });
  assert.equal(mal.ok, false);
  const c = await canjearAlta(env, { codigo: a.codigo, maquina: "MBP14", os: "macos" });
  assert.equal(c.ok, true);
  assert.equal(c.maquina, "MacBookProNegro14");
  assert.equal(await maquinaPorToken(env, c.token), "MacBookProNegro14");
  assert.equal((await canjearAlta(env, { codigo: a.codigo })).ok, false);
  for (const v of env._m.values()) assert.ok(!String(v).includes(c.token), "el token no se guarda en claro");
});

test("cola: lectura directa, resultado y registro", async () => {
  const env = envMem();
  const a = await crearAlta(env, "AdmiraNeXT03", "Carlos");
  const c = await canjearAlta(env, { codigo: a.codigo });
  await latidoVigilante(env, "AdmiraNeXT03", { os: "windows", hostname: "ADMIRANEXT03" });
  const r = await crearTrabajo(env, { maquina: "03", comando: "Get-CimInstance Win32_VideoController | Select-Object Name", quien: "TrinityAdmiraNeXT03", interfaz: "MCP admira.live" });
  assert.equal(r.trabajo.estado, "en_cola");
  assert.equal(await tomarTrabajo(env, "MacBookProNegro14"), null);
  const t = await tomarTrabajo(env, "AdmiraNeXT03");
  assert.equal(t.id, r.trabajo.id);
  assert.equal(await tomarTrabajo(env, "AdmiraNeXT03"), null);
  assert.equal((await resultadoTrabajo(env, "AdmiraNeXT03", { id: t.id, codigo: 0, stdout: "NVIDIA RTX", stderr: "" })).ok, true);
  const j = await estadoTrabajo(env, t.id);
  assert.equal(j.estado, "hecho");
  assert.equal(j.stdout, "NVIDIA RTX");
  const e = await estadoMaquinas(env);
  assert.equal(e.find((m) => m.maquina === "AdmiraNeXT03").vivo, true);
  const reg = await leerRegistro(env);
  assert.ok(reg.some((x) => x.accion === "resultado" && x.quien === "TrinityAdmiraNeXT03" && x.interfaz === "MCP admira.live" && x.inicio_mision));
  void c;
});

test("aprobación de Carlos y denegados", async () => {
  const env = envMem();
  const r = await crearTrabajo(env, { maquina: "MBP14", comando: "mkdir /tmp/prueba-puente", quien: "Wozniak" });
  assert.equal(r.trabajo.estado, "pendiente_aprobacion");
  assert.equal((await pendientesAprobacion(env)).length, 1);
  assert.equal(await tomarTrabajo(env, "MacBookProNegro14"), null);
  const d = await decidir(env, r.trabajo.id, true, "Carlos");
  assert.equal(d.trabajo.estado, "en_cola");
  assert.equal((await tomarTrabajo(env, "MacBookProNegro14")).id, r.trabajo.id);
  const x = await crearTrabajo(env, { maquina: "MacStudio", comando: "sudo shutdown -h now", quien: "Wozniak" });
  assert.equal(x.ok, false);
  assert.equal(x.trabajo.estado, "denegado");
  const y = await crearTrabajo(env, { maquina: "MBP14", comando: "mkdir /tmp/otra-prueba", quien: "Wozniak" });
  await decidir(env, y.trabajo.id, false, "Carlos");
  assert.equal((await estadoTrabajo(env, y.trabajo.id)).estado, "rechazado");
});

test("endpoint: sin credenciales 401, instalador público", async () => {
  const env = envMem();
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/maquinas?estado=1"), env });
  assert.equal(r.status, 401);
  const i = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/maquinas?instalador=mac"), env });
  assert.equal(i.status, 200);
  assert.match(await i.text(), /vigilante/i);
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/maquinas", { method: "POST", body: JSON.stringify({ accion: "ejecutar", maquina: "03", comando: "hostname" }) }), env });
  assert.equal(p.status, 401);
});

test("endpoint: el vigilante recoge y devuelve con su token", async () => {
  const env = envMem();
  env.COUNCIL_MACHINE_TOKEN = "x".repeat(32);
  const a = await crearAlta(env, "03", "Carlos");
  const c = await canjearAlta(env, { codigo: a.codigo });
  const crear = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/maquinas", { method: "POST", headers: { "x-council-token": env.COUNCIL_MACHINE_TOKEN, "x-puente-quien": "WozniakGrokBot", "content-type": "application/json" }, body: JSON.stringify({ accion: "ejecutar", maquina: "AdmiraNeXT03", comando: "hostname", espera: 0 }) }), env });
  assert.equal(crear.status, 200);
  const cj = await crear.json();
  const cola = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/maquinas?cola=1", { headers: { authorization: "Bearer " + c.token } }), env });
  const q = await cola.json();
  assert.equal(q.trabajo.id, cj.trabajo.id);
  const res = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/maquinas", { method: "POST", headers: { authorization: "Bearer " + c.token }, body: JSON.stringify({ tipo: "resultado", id: q.trabajo.id, codigo: 0, stdout: "ADMIRANEXT03" }) }), env });
  assert.equal(res.status, 200);
  const ver = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/maquinas?trabajo=" + q.trabajo.id, { headers: { "x-council-token": env.COUNCIL_MACHINE_TOKEN } }), env });
  const vj = await ver.json();
  assert.equal(vj.trabajo.estado, "hecho");
  assert.equal(vj.trabajo.quien, "WozniakGrokBot");
});
