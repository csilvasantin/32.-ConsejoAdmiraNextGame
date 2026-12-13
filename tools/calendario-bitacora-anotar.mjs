#!/usr/bin/env node
/**
 * Anota (o lee) la BITÁCORA del Calendario de Win95: el Calendario como repositorio de trabajo (Carlos pt69u, 13-dic-2026).
 * Doc completa: docs/calendario-repositorio.md
 *
 * ESCRIBIR (hace falta el token de máquina del Consejo; se lee de este equipo y NUNCA se imprime):
 *   node tools/calendario-bitacora-anotar.mjs --tipo nota --autor "Trinity" --maquina AdmiraNeXT01 \
 *     --titulo "Gemelo del Fold 8: ajustado el exterior" --resumen "Qué se hizo, en una o dos frases" \
 *     --estado "en curso" --siguiente "Qué debe hacer quien lo retome" \
 *     --enlace "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/870|PR #870"
 *   Tipos: release | pr | mision | encargo | nota. Estados: hecho | en curso | pendiente | bloqueado.
 *   Mismo --id = se sustituye (puedes ir actualizando la misma entrada). Sin --id se deriva de tipo, fecha y título.
 *   --fecha AAAA-MM-DD [--hora HH:MM] (Madrid) para anotar algo de otro momento; si no, ahora.
 *   --pr N --commit SHA --version r601|v.… --despliegue UUID --rollback "texto"   (referencias validadas)
 *   --archivo entradas.json   (una entrada o { "entradas": [...] }, hasta 60)
 * CERRAR UN SIGUIENTE PASO:
 *   node tools/calendario-bitacora-anotar.mjs --paso-hecho ID [--fecha AAAA-MM-DD] --autor Neo [--nota "cómo quedó"]
 * DESDE UNA PUBLICACIÓN (lo usa deploy.sh; no es fatal si falla):
 *   node tools/calendario-bitacora-anotar.mjs --desde-release /ruta/version.json --prs 870,871 \
 *     --despliegue-anterior UUID --version-anterior v.… [--despliegue UUID]
 * LEER (para retomar el trabajo de otro agente):
 *   node tools/calendario-bitacora-anotar.mjs --contexto [--dias 3]     (Markdown «contexto para retomar»)
 *   node tools/calendario-bitacora-anotar.mjs --leer [--dias 7] [--abiertos]   (JSON de la bitácora)
 * --seco  : enseña lo que enviaría y no envía nada.   --url https://… : otro origen (por defecto www.admira.live).
 */
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { rutasTokenMaquina } from "../win95-misiones-directas-rutas.mjs";
import { entradaDeRelease } from "../win95-calendario-bitacora-lib.mjs";

const BASE = "https://www.admira.live";
const VALOR = new Set(["url", "tipo", "titulo", "resumen", "autor", "maquina", "estado", "siguiente", "id", "fecha", "hora", "pr", "commit", "version", "despliegue", "rollback", "ref", "archivo", "paso-hecho", "nota", "por", "desde-release", "prs", "despliegue-anterior", "version-anterior", "dias", "enlace"]);
const BANDERA = new Set(["seco", "leer", "contexto", "abiertos", "ayuda", "h", "help"]);

function leerArgs(a) {
  const o = { enlaces: [] };
  for (let i = 0; i < a.length; i++) {
    const m = /^--?([a-z-]+)$/.exec(a[i]);
    if (!m) continue;
    const k = m[1];
    if (BANDERA.has(k)) o[k] = true;
    else if (VALOR.has(k) && i + 1 < a.length) { const v = a[++i]; if (k === "enlace") o.enlaces.push(v); else o[k] = v; }
  }
  return o;
}
function leerToken() {
  const env = String(process.env.COUNCIL_MACHINE_TOKEN || process.env.CONSUMOS_LECTURAS_TOKEN || process.env.FLEET_TOKEN || "").trim();
  if (env) return env;
  for (const p of rutasTokenMaquina({ home: homedir(), platform: process.platform, env: process.env })) {
    try { if (existsSync(p)) { const t = readFileSync(p, "utf8").trim(); if (t) return t; } } catch (e) { /* no se imprime la ruta */ }
  }
  return null;
}
const enlaceDe = (s) => { const i = String(s).indexOf("|"); return i < 0 ? { url: String(s).trim() } : { url: s.slice(0, i).trim(), etiqueta: s.slice(i + 1).trim() }; };

const o = leerArgs(process.argv.slice(2));
if (o.ayuda || o.h || o.help) { console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n/, "").replace(/^\/\*\*\n?/, "").replace(/^ \* ?/gm, "")); process.exit(0); }
const base = String(o.url || BASE).replace(/\/$/, "");
const token = leerToken();
const cab = { accept: "application/json", "user-agent": "calendario-bitacora-anotar/1" };
if (token) cab["X-Council-Token"] = token;

async function llamar(metodo, ruta, cuerpo) {
  const r = await fetch(base + ruta, { method: metodo, headers: cuerpo ? { ...cab, "content-type": "application/json" } : cab, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  return { status: r.status, texto: t };
}

if (o.contexto || o.leer) {
  if (!token) { console.error("sin token de máquina (COUNCIL_MACHINE_TOKEN o ~/.config/admira/consumos-lecturas.token): no se puede leer"); process.exit(1); }
  const dias = parseInt(o.dias || (o.contexto ? "3" : "7"), 10) || 3;
  const ruta = o.contexto ? "/api/win95/calendario/contexto?dias=" + dias : "/api/win95/calendario/bitacora?dias=" + dias + (o.abiertos ? "&abiertos=1" : "");
  const r = await llamar("GET", ruta);
  if (r.status !== 200) { console.error("error HTTP " + r.status + ": " + r.texto.slice(0, 200)); process.exit(1); }
  console.log(r.texto);
  process.exit(0);
}

let cuerpo;
if (o["paso-hecho"]) {
  cuerpo = { accion: "paso-hecho", id: o["paso-hecho"], fecha: o.fecha, por: o.autor || o.por, nota: o.nota };
} else if (o["desde-release"]) {
  let vj; try { vj = JSON.parse(readFileSync(o["desde-release"], "utf8")); } catch (e) { console.error("no se pudo leer " + o["desde-release"]); process.exit(1); }
  const prs = String(o.prs || "").split(/[ ,]+/).map((x) => parseInt(x, 10)).filter((x) => x > 0);
  cuerpo = entradaDeRelease(vj, { prs, despliegueAnterior: o["despliegue-anterior"], versionAnterior: o["version-anterior"], despliegue: o.despliegue });
} else if (o.archivo) {
  try { cuerpo = JSON.parse(readFileSync(o.archivo, "utf8")); } catch (e) { console.error("no se pudo leer " + o.archivo); process.exit(1); }
} else {
  if (!o.titulo || !o.autor) { console.error("faltan --titulo y --autor (usa --ayuda)"); process.exit(2); }
  cuerpo = { tipo: o.tipo || "nota", titulo: o.titulo, resumen: o.resumen, autor: o.autor, maquina: o.maquina, estado: o.estado, siguientePaso: o.siguiente, id: o.id, fecha: o.fecha, hora: o.hora, pr: o.pr, commit: o.commit, version: o.version, despliegue: o.despliegue, rollback: o.rollback, ref: o.ref, enlaces: o.enlaces.map(enlaceDe) };
  for (const k of Object.keys(cuerpo)) if (cuerpo[k] === undefined) delete cuerpo[k];
}
if (o.seco) { console.log(JSON.stringify(cuerpo, null, 2)); process.exit(0); }
if (!token) { console.error("sin token de máquina (COUNCIL_MACHINE_TOKEN o ~/.config/admira/consumos-lecturas.token): no se escribe"); process.exit(1); }
const r = await llamar("POST", "/api/win95/calendario/bitacora", cuerpo);
let d = null; try { d = JSON.parse(r.texto); } catch (e) { /* sin JSON */ }
if (!d || !d.ok) { console.error((d && d.error) || ("error HTTP " + r.status)); process.exit(1); }
console.log(JSON.stringify(d));
