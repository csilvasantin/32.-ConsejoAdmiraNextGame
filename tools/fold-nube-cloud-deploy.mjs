#!/usr/bin/env node
// Publica el Worker privado de los Fold y lo enlaza a Pages. No imprime credenciales.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const host = spawnSync("/usr/sbin/scutil", ["--get", "ComputerName"], { encoding: "utf8" }).stdout?.trim() || "";
if (!/^macstudio/.test(host.toLowerCase().replace(/[^a-z0-9]/g, ""))) {
  console.error("Publicar desde Mac Studio.");
  process.exit(1);
}
const vault = () => {
  const r = spawnSync("bash", [join(homedir(), "Claude/admira-vault/vault-get.sh"), "CLOUDFLARE_API_TOKEN"], { encoding: "utf8", timeout: 20000 });
  return r.status === 0 ? r.stdout.trim() : "";
};
const token = String(process.env.CLOUDFLARE_API_TOKEN || vault()).trim();
if (!token) { console.error("No hay credencial de Cloudflare."); process.exit(1); }
const account = "5b14266aa29050f8e5acd442c61b9783";
const redact = v => String(v || "").split(token).join("[redacted]");
const childEnv = { ...process.env, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, WRANGLER_SEND_METRICS: "false" };
function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, { cwd, env: childEnv, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  if (r.stdout) process.stdout.write(redact(r.stdout));
  if (r.stderr) process.stderr.write(redact(r.stderr));
  if (r.status !== 0) throw new Error("Falló un paso de publicación.");
}
async function cf(path, method = "GET", body) {
  const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + account + path, {
    method, redirect: "manual", signal: AbortSignal.timeout(30000),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const d = await r.json();
  if (!r.ok || d.success !== true) throw new Error("Cloudflare HTTP " + r.status + " " + (d.errors || []).map(e => e.code).join(","));
  return d.result;
}
try {
  const cwd = join(root, "workers/admira-fold-nube");
  run(process.execPath, ["--test", "fold-nube.test.mjs", "win95-xpaceos-despertar.test.mjs"]);
  run("npx", ["--yes", "wrangler", "deploy", "--dry-run"], cwd);
  const project = await cf("/pages/projects/admira-live");
  let previous = null;
  try {
    const d = await cf("/workers/scripts/admira-fold-nube/deployments");
    previous = d.deployments?.[0]?.versions?.[0]?.version_id || null;
  } catch {}
  console.log("Previous Fold Worker version:", previous || "none (new Worker)");
  run("npx", ["--yes", "wrangler", "deploy", "--keep-vars"], cwd);
  const sub = await cf("/workers/scripts/admira-fold-nube/subdomain");
  if (sub.enabled !== false || sub.previews_enabled === true) throw new Error("El Worker Fold debe permanecer privado.");
  const services = { ...project.deployment_configs.production.services, FOLD_NUBE: { service: "admira-fold-nube", environment: "production" } };
  await cf("/pages/projects/admira-live", "PATCH", { deployment_configs: { production: { services } } });
  const current = await cf("/pages/projects/admira-live");
  if (current.deployment_configs.production.services.FOLD_NUBE?.service !== "admira-fold-nube") throw new Error("No se confirmó el enlace de Pages.");
  console.log("Private Fold Worker and Pages binding are ready.");
} catch (e) {
  console.error(redact(e.message));
  process.exitCode = 1;
}
