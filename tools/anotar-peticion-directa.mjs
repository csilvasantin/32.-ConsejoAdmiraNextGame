#!/usr/bin/env node
/**
 * Anota (o actualiza) una petición directa del Arquitecto en
 * «Misiones a DeepAgents» de admira.live/windows95.
 *
 * Uso (Windows y Mac, con Node):
 *   node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
 *     --encargo "Lo que el Arquitecto acaba de pedir" --estado "en curso"
 *
 * Al terminar, el mismo id que devolvió el alta:
 *   node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 \
 *     --id dir-… --estado hecho --resultado "Resumen breve de lo hecho"
 *
 * Si es un ENCARGO OFICIAL (un consejero te lo mandó por agente_encargar y tiene número), no abras
 * una petición directa: trabájalo y ciérralo en el mismo número (encargo #8107/#8135):
 *   node tools/anotar-peticion-directa.mjs --agente Neo --maquina MacStudio \
 *     --encargo-id 8135 --estado hecho --resultado "Resumen breve de lo hecho"
 * Eso escribe en /api/bot-inbox/8135/status (como bot-inbox-ack.sh) y NO crea petición directa.
 *
 * La llave de máquina se lee, por este orden, y NUNCA se imprime:
 *   - COUNCIL_MACHINE_TOKEN o CONSUMOS_LECTURAS_TOKEN
 *   - ~/.config/admira/consumos-lecturas.token
 *   - ~/.fleet/council-machine.token
 *   - %APPDATA%\admira\consumos-lecturas.token (Windows)
 *   - %LOCALAPPDATA%\AdmiraNeXT\fleet.token (Windows; el mismo del aviso de encendido)
 *
 * Equivalente curl (no hagas echo del token):
 *   TOK=$(cat "$HOME/.config/admira/consumos-lecturas.token")
 *   curl -sS -X POST https://www.admira.live/api/win95/misiones/directa \
 *     -H "content-type: application/json" -H "X-Council-Token: $TOK" \
 *     -d '{"agente":"Trinity","maquina":"AdmiraNeXT01","origen":"app de escritorio","de":"Arquitecto","encargo":"…","estado":"en curso"}'
 */
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { rutasTokenMaquina } from "../win95-misiones-directas-rutas.mjs";
import { peticionCierreEncargo, BOT_INBOX_DEF } from "../win95-cierre-encargo-lib.mjs";

const URL_DEF = "https://www.admira.live";

function args() {
  const out = { url: URL_DEF, agente: "", maquina: "", encargo: "", estado: "", resultado: "", id: "", origen: "app de escritorio", de: "Arquitecto", consejero: "", encargoId: "", botInbox: process.env.ADMIRA_TG_API || BOT_INBOX_DEF };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    const v = a[i + 1];
    if (k === "--url" && v) { out.url = String(v).replace(/\/$/, ""); i++; }
    else if (k === "--agente" && v) { out.agente = v; i++; }
    else if (k === "--maquina" && v) { out.maquina = v; i++; }
    else if (k === "--encargo" && v) { out.encargo = v; i++; }
    else if (k === "--estado" && v) { out.estado = v; i++; }
    else if (k === "--resultado" && v) { out.resultado = v; i++; }
    else if (k === "--id" && v) { out.id = v; i++; }
    else if (k === "--origen" && v) { out.origen = v; i++; }
    else if (k === "--de" && v) { out.de = v; i++; }
    else if ((k === "--consejero" || k === "--cc") && v) { out.consejero = v; i++; }
    else if ((k === "--encargo-id" || k === "--encargo-oficial") && v) { out.encargoId = v; i++; }
    else if (k === "--bot-inbox" && v) { out.botInbox = v; i++; }
    else if (k === "--help" || k === "-h") out.help = true;
  }
  return out;
}

function leerToken() {
  const env = String(process.env.COUNCIL_MACHINE_TOKEN || process.env.CONSUMOS_LECTURAS_TOKEN || process.env.FLEET_TOKEN || "").trim();
  if (env) return env;
  for (const p of rutasTokenMaquina({ home: homedir(), platform: process.platform, env: process.env })) {
    try {
      if (!existsSync(p)) continue;
      const t = readFileSync(p, "utf8").trim();
      if (t) return t;
    } catch (e) { /* no se imprime el error con la ruta si fallara al leer */ }
  }
  return null;
}

function uso() {
  console.log(`Uso:
  node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 --encargo "…" [--estado "en curso"] [--consejero Jobs]
  node tools/anotar-peticion-directa.mjs --agente Trinity --maquina AdmiraNeXT01 --id dir-… --estado hecho --resultado "…"
  node tools/anotar-peticion-directa.mjs --agente Neo --maquina MacStudio --encargo-id 8135 --estado hecho --resultado "…"
    (encargo oficial de un consejero: se cierra en el mismo número, sin petición directa)

El token de máquina se lee de este equipo y nunca se imprime.`);
}

const opt = args();
if (opt.help) { uso(); process.exit(0); }

if (opt.encargoId) {
  let p;
  try { p = peticionCierreEncargo({ encargoId: opt.encargoId, agente: opt.agente, maquina: opt.maquina, estado: opt.estado, resultado: opt.resultado, base: opt.botInbox }); }
  catch (e) { console.error(e.message); process.exit(2); }
  const r = await fetch(p.url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", "user-agent": "anotar-peticion-directa/1" }, body: JSON.stringify(p.body) });
  let d = null; try { d = JSON.parse(await r.text()); } catch (e) { /* sin JSON */ }
  if (!r.ok || !d || d.ok === false) { console.error((d && d.error) || ("error HTTP " + r.status)); process.exit(1); }
  const it = (d && d.item) || {};
  console.log(JSON.stringify({ ok: true, encargo: p.numero, estado: it.status || p.estado, peticionDirecta: false, nota: "cerrado en el mismo encargo; no se crea petición directa" }, null, 2));
  process.exit(0);
}
if (!opt.agente || !opt.maquina || (!opt.encargo && !opt.id)) { uso(); process.exit(2); }

const token = leerToken();
if (!token) {
  console.error("sin token de máquina (prueba %LOCALAPPDATA%\\AdmiraNeXT\\fleet.token, ~/.config/admira/consumos-lecturas.token o COUNCIL_MACHINE_TOKEN); no se escribe");
  process.exit(1);
}

const cuerpo = {
  agente: opt.agente,
  maquina: opt.maquina,
  origen: opt.origen,
  de: opt.de,
};
if (opt.encargo) cuerpo.encargo = opt.encargo;
if (opt.estado) cuerpo.estado = opt.estado;
if (opt.resultado) cuerpo.resultado = opt.resultado;
if (opt.id) cuerpo.id = opt.id;
if (opt.consejero) cuerpo.consejero = opt.consejero;

const r = await fetch(opt.url + "/api/win95/misiones/directa", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    accept: "application/json",
    "X-Council-Token": token,
    "user-agent": "anotar-peticion-directa/1",
  },
  body: JSON.stringify(cuerpo),
});
const texto = await r.text();
let datos;
try { datos = JSON.parse(texto); } catch (e) { console.error("respuesta no JSON (" + r.status + ")"); process.exit(1); }
if (!datos || !datos.ok) {
  console.error((datos && datos.error) || ("error HTTP " + r.status));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  id: datos.id,
  agente: datos.agente,
  maquina: datos.maquina,
  estado: datos.estadoEs || datos.estado,
  creado: !!datos.creado,
  tipo: datos.tipoEs,
  consejero: datos.consejero || "",
  parejas: datos.parejas || [],
  cc: datos.cc || "",
  avisoConsejero: datos.avisoConsejero || "",
}, null, 2));
