/**
 * Rutas locales del token de máquina para tools/anotar-peticion-directa.mjs.
 * Este fichero NO lo importan las Functions (Cloudflare no trae node:path).
 */
import path from "node:path";

export function rutasTokenMaquina({ home, platform, env } = {}) {
  const h = home || "";
  const e = env || {};
  const out = [
    path.join(h, ".config", "admira", "consumos-lecturas.token"),
    path.join(h, ".fleet", "council-machine.token"),
  ];
  if (platform === "win32") {
    const appdata = e.APPDATA || path.join(h, "AppData", "Roaming");
    const local = e.LOCALAPPDATA || path.join(h, "AppData", "Local");
    out.push(path.join(appdata, "admira", "consumos-lecturas.token"));
    out.push(path.join(local, "AdmiraNeXT", "fleet.token"));
  }
  return out;
}
