#!/usr/bin/env node
/**
 * Anota desde el CLI con el token habitual de la máquina.
 * La llave del panel vive solo en Pages y AdmiraNeXT04 no la necesita.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import { rutasTokenMaquina } from "../win95-misiones-directas-rutas.mjs";

const RUTA = "/api/win95/inbox";

function leerToken(env) {
  for (const nombre of ["COUNCIL_MACHINE_TOKEN", "CONSUMOS_LECTURAS_TOKEN", "FLEET_TOKEN"]) {
    const token = (env[nombre] || "").trim();
    if (token) return token;
  }
  for (const ruta of rutasTokenMaquina({ home: homedir(), platform: process.platform, env })) {
    try {
      const token = readFileSync(ruta, "utf8").trim();
      if (token) return token;
    } catch {
      // Sigue con las otras rutas sin mostrar detalles del archivo.
    }
  }
  return (env.OJOS_REMOTOS_TOKEN || "").trim();
}

async function main() {
  let opt, url;
  try {
    ({ values: opt } = parseArgs({
      options: {
        texto: { type: "string" }, titulo: { type: "string" }, persona: { type: "string" },
        maquina: { type: "string" }, de: { type: "string" }, "msg-id": { type: "string" },
        url: { type: "string", default: "https://www.admira.live" },
        help: { type: "boolean", short: "h" },
      },
    }));
    url = new URL(opt.url);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    if (url.pathname === "/") url.pathname = RUTA;
    if (!opt.help && !opt.texto) throw new Error();
  } catch {
    console.error("Argumentos inválidos. Usa --help.");
    return 2;
  }
  if (opt.help) {
    console.log('node ops/win95-inbox-anotar.mjs --texto "…" [--titulo "…"] [--persona Ive] [--maquina AdmiraNeXT04] [--de "Jony / Arquitecto"] [--msg-id id] [--url https://www.admira.live]');
    return 0;
  }
  const token = leerToken(process.env);
  if (!token) {
    console.error("Falta un token de máquina, flota u Ojos Remotos.");
    return 1;
  }

  try {
    const r = await fetch(url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      headers: { "content-type": "application/json", accept: "application/json", "X-Council-Token": token },
      body: JSON.stringify({
        texto: opt.texto, titulo: opt.titulo, persona: opt.persona, maquina: opt.maquina,
        from: opt.de, msg_id: opt["msg-id"],
      }),
    });
    const datos = await r.json().catch(() => null);
    const id = Number.isSafeInteger(datos?.id) && datos.id > 0 ? datos.id : null;
    const nombres = ["Jobs", "Wozniak", "Disney", "Lucas", "Musk", "Huang", "Murati", "Lasseter", "Ive"];
    const persona = nombres.includes(datos?.persona) ? datos.persona : null;
    const entrega = ["entregado", "sin_confirmar", "error"].includes(datos?.entrega) ? datos.entrega : "error";
    const ok = r.ok && datos?.ok === true && id !== null && persona !== null && entrega === "entregado";
    console.log(JSON.stringify({ ok, id, entrega, persona }));
    if (!ok) console.error("Entrega sin éxito confirmado (HTTP " + r.status + ").");
    return ok ? 0 : 1;
  } catch {
    console.log(JSON.stringify({ ok: false, id: null, entrega: "sin_confirmar", persona: null }));
    return 1;
  }
}

process.exitCode = await main();
