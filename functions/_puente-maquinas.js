// Puente de máquinas de Win95 (Carlos, 31-12-2026 11:51): cualquier consejero de las dos cuentas de
// Grok Bot (Actuales y Leyendas) actúa sobre cualquier equipo a través de admira.live.
//   · Cada equipo lleva un «vigilante» con su propio token (en KV solo vive su SHA-256).
//   · maquina_ejecutar encola un comando; el vigilante lo recoge, lo ejecuta y devuelve stdout/stderr/código.
//   · Niveles: solo lectura → directo; resto → aprobación de Carlos en /maquinas; prohibidos → denegado
//     aquí y otra vez en el vigilante.
//   · Alta por código de un solo uso y caducidad corta: el vigilante lo cambia por su token.
import { kvAsignacion } from "./_win95-asignacion.js";

export const PREFIJO = "puente:";
export const ALTA_CADUCA_MS = 60 * 60 * 1000;
export const VIVO_MS = 90 * 1000;
export const SALIDA_MAX = 24000;
export const ESPERA_MAX_S = 25;

export const MAQUINAS = Object.freeze({
  AdmiraNeXT01: { os: "windows", alias: ["01", "admiranext01", "admiranext1", "an01"] },
  AdmiraNeXT02: { os: "windows", alias: ["02", "admiranext02", "admiranext2", "an02"] },
  AdmiraNeXT03: { os: "windows", alias: ["03", "admiranext03", "admiranext3", "an03"] },
  AdmiraNeXT04: { os: "windows", alias: ["04", "admiranext04", "admiranext4", "an04"] },
  AdmiraNeXT05: { os: "windows", alias: ["05", "admiranext05", "admiranext5", "an05"] },
  MacStudio: { os: "macos", alias: ["macstudio", "mac studio", "studio", "macstudioadmiranext"] },
  MacMini: { os: "macos", alias: ["macmini", "mac mini", "mini"] },
  MacBookProNegro14: { os: "macos", alias: ["macbookpronegro14", "mbp14", "mbp 14", "macbookpro14", "macbook pro 14", "macbookpronegro"] },
  MacBookPro16: { os: "macos", alias: ["macbookpro16", "mbp16", "mbp 16", "macbook pro 16", "macbook pro"] },
  MacBookAir16: { os: "macos", alias: ["macbookair16", "mba16"] },
  DGXSpark: { os: "linux", alias: ["dgxspark", "dgx", "spark", "spark-1e61"] },
});
export const PILARES = Object.freeze(["MacStudio", "MacMini"]);

const plano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
export function normalizarMaquina(v) {
  const s = plano(v);
  if (!s) return null;
  for (const [nombre, m] of Object.entries(MAQUINAS)) {
    if (plano(nombre) === s || m.alias.some((a) => plano(a) === s)) return nombre;
  }
  return null;
}
export const osDe = (m) => (MAQUINAS[m] && MAQUINAS[m].os) || "";

/* ───────────── almacén ───────────── */
const mem = new Map();
async function leer(env, k) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  let d = null;
  try { const raw = await store.get(PREFIJO + k); d = raw ? JSON.parse(raw) : null; } catch { d = null; }
  const m = mem.get(k);
  if (m && (!d || (m.v || 0) > (d.v || 0))) return m.d;
  return d;
}
async function escribir(env, k, d, opts) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  const prev = await leer(env, k);
  const n = { ...d, v: Math.max(Date.now(), ((prev && prev.v) || 0) + 1) };
  await store.put(PREFIJO + k, JSON.stringify(n), opts);
  mem.set(k, { v: n.v, d: n });
  return n;
}
export function _olvidarMemoriaPuente() { mem.clear(); }
export async function _diagLeer(env, k) { const kv = kvAsignacion(env); const raw = await kv.get(PREFIJO + k); const m = mem.get(k); return { raw: String(raw).slice(0, 50), mem: m ? { v: m.v, d: JSON.stringify(m.d).slice(0, 80) } : null, leido: JSON.stringify(await leer(env, k)).slice(0, 80) }; }

/* ───────────── utilidades ───────────── */
export async function sha256(texto) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(texto)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function igualSeguro(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function aleatorio(n, alfabeto) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return [...a].map((x) => alfabeto[x % alfabeto.length]).join("");
}
const ALFA_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ALFA_TOKEN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function horaMadrid(t) {
  try {
    return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(t)) + " Madrid";
  } catch { return new Date(t).toISOString(); }
}

/** Quita de cualquier texto lo que parezca una clave, token o secreto, y datos personales de red. */
export function sanearSalida(s, max = SALIDA_MAX) {
  let t = String(s == null ? "" : s).replace(/\u0000/g, "");
  t = t.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[clave privada oculta]");
  t = t.replace(/\b(authorization\s*[:=]\s*)(bearer\s+|basic\s+)?\S+/gi, "$1[oculto]");
  t = t.replace(/\b(bearer)\s+[A-Za-z0-9._~+\/=-]{8,}/gi, "$1 [oculto]");
  t = t.replace(/((?:api[_-]?key|apikey|token|secret|secreto|password|passwd|contrase[nñ]a|pwd|clave|client[_-]?secret|access[_-]?key|private[_-]?key)\s*["']?\s*[:=]\s*["']?)([^\s"',;]{3,})/gi, "$1[oculto]");
  t = t.replace(/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{12,}/g, "[oculto]");
  t = t.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/g, "[oculto]");
  t = t.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}/g, "[oculto]");
  t = t.replace(/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, "[oculto]");
  t = t.replace(/\bAIza[0-9A-Za-z_-]{30,}/g, "[oculto]");
  t = t.replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, "[oculto]");
  t = t.replace(/\bpmq_[A-Za-z0-9]{16,}/g, "[oculto]");
  t = t.replace(/\b[A-Fa-f0-9]{40,}\b/g, "[oculto]");
  t = t.replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[correo]");
  if (t.length > max) t = t.slice(0, max) + "\n[… salida recortada a " + max + " caracteres]";
  return t;
}
const corto = (s, n = 80) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").slice(0, n);

/* ───────────── clasificación de comandos ───────────── */
const PROHIBIDO_SIEMPRE = [
  [/\brm\s+(?:-[a-z]*\s+)*-[a-z]*r/i, "borrado recursivo (rm -r)"],
  [/\brm\s+(?:-[a-z]*\s+)*-[a-z]*f[a-z]*\s+(?:\/|~|\$HOME|\*)/i, "borrado forzado de raíz o carpeta personal"],
  [/\bfind\b[^|;&]*\s-delete\b/i, "borrado con find -delete"],
  [/\bfind\b[^|;&]*-exec\s+rm\b/i, "borrado con find -exec rm"],
  [/\bremove-item\b[^|;&]*(?:-recurse|-r\b)/i, "borrado recursivo (Remove-Item -Recurse)"],
  [/\b(?:ri|del|erase|rd|rmdir)\b[^|;&]*\s-recurse\b/i, "borrado recursivo"],
  [/(?:^|[\s;&|(])(?:rd|rmdir)\s+\/s\b/i, "borrado recursivo (rd /s)"],
  [/(?:^|[\s;&|(])del\s+\/[a-z]*s\b/i, "borrado recursivo (del /s)"],
  [/\bformat(?:-volume)?\s+[a-z]:/i, "formateo de disco"],
  [/(?:^|[\s;&|(])format\s+[a-z]:/i, "formateo de disco"],
  [/\b(?:clear-disk|initialize-disk|remove-partition|diskpart)\b/i, "borrado o particionado de disco"],
  [/\bmkfs(?:\.[a-z0-9]+)?\b/i, "formateo de disco (mkfs)"],
  [/\bdiskutil\s+(?:erase\w*|reformat|partitiondisk|apfs\s+delete\w*)\b/i, "borrado de disco (diskutil)"],
  [/\bdd\b[^|;&]*\bof=\/dev\//i, "escritura directa en disco (dd)"],
  [/\bcipher\s+\/w/i, "borrado seguro de disco"],
  [/\bgit\s+clean\b[^|;&]*-[a-z]*f/i, "borrado de ficheros (git clean)"],
  [/cursor\s*:\s*none/i, "ocultar el cursor del ratón"],
  [/\bshowcursor\s*\(\s*\$?(?:false|0)\s*\)/i, "ocultar el cursor del ratón"],
  [/\b(?:hidecursor|ocultar[-_ ]?cursor|cursor[-_ ]?hide|hide[-_ ]?cursor)\b/i, "ocultar el cursor del ratón"],
  [/\bunclutter\b/i, "ocultar el cursor del ratón"],
  [/setsystemcursor/i, "cambiar u ocultar el cursor del ratón"],
  [/\bdefaults\s+write\b[^|;&]*cursor/i, "cambiar el cursor del ratón"],
  [/\.(?:env|pem|key|p12|pfx|keychain(?:-db)?)\b/i, "lectura de ficheros de claves o secretos"],
  [/\bid_(?:rsa|ed25519|ecdsa|dsa)\b/i, "lectura de claves SSH"],
  [/\b(?:credentials?|credenciales)\b/i, "lectura de credenciales"],
  [/\bsecrets?\b|\bsecretos?\b/i, "lectura de secretos"],
  [/\btokens?\b/i, "lectura de tokens"],
  [/\b(?:api[_-]?key|apikey|passwords?|passwd|contrase[nñ]as?)\b/i, "lectura de claves o contraseñas"],
  [/\b(?:printenv|get-childitem\s+env:|gci\s+env:|dir\s+env:|ls\s+env:)\b/i, "volcado de variables de entorno"],
  [/(?:^|[\s;&|(])env\s*(?:$|[|;&)])/i, "volcado de variables de entorno"],
  [/(?:^|[\s;&|(])set\s*(?:$|[|;&)])/i, "volcado de variables de entorno"],
  [/\$env:/i, "lectura de variables de entorno"],
  [/\$(?:\{)?[A-Za-z_]*(?:token|secret|key|pass|pwd|clave)[A-Za-z_]*\}?/i, "lectura de variables con claves o tokens"],
  [/%[A-Za-z_]*(?:token|secret|key|pass|pwd)[A-Za-z_]*%/i, "lectura de variables con claves o tokens"],
  [/\bsecurity\s+(?:find-\w+-password|dump-keychain|export)\b/i, "lectura del llavero"],
  [/\b(?:cmdkey|vaultcmd)\b/i, "lectura de credenciales de Windows"],
  [/\b(?:dispositivo|device|fleet|mcp)[\w.-]*\.(?:key|token)\b/i, "lectura de llaves de equipo"],
  [/vigilante[\\\/]token|\.admiranext[\\\/]vigilante/i, "lectura del token del vigilante"],
  [/\bwrangler\s+secret\b/i, "lectura de secretos"],
  [/carlos-silva-info|carlossilva\.info/i, "zona superprotegida (contexto personal de Carlos)"],
  [/\/consejeros?(?:\.html|\/|\b)/i, "zona superprotegida (fichas de consejeros)"],
];
const APAGADO = /\b(?:shutdown|reboot|halt|poweroff|restart-computer|stop-computer)\b|osascript[^|;&]*(?:shut\s*down|restart)|(?:^|[\s;&|(])(?:init|telinit)\s+[06]\b|systemctl\s+(?:reboot|poweroff|halt)/i;
const PILAR_NOMBRE = /\bmac\s*-?\s*(?:studio|mini)\b/i;

export function prohibido(comando, maquina) {
  const c = String(comando || "");
  for (const [re, motivo] of PROHIBIDO_SIEMPRE) if (re.test(c)) return motivo;
  if (APAGADO.test(c)) {
    if (PILARES.includes(maquina)) return "apagado o reinicio de un pilar (Mac Studio / Mac Mini)";
    if (PILAR_NOMBRE.test(c)) return "apagado o reinicio de un pilar (Mac Studio / Mac Mini)";
  }
  return null;
}

// Cada tramo (separado por |, ;, &&, || o salto de línea) tiene que empezar por una orden de solo lectura.
const LECTURA = [
  /^(?:sudo\s+)?sysctl\s+(?!.*-w\b)[\w.\s-]*$/i,
  /^system_profiler(?:\s+[\w\s-]+)?$/i,
  /^sw_vers(?:\s+-(?:productName|productVersion|buildVersion))?$/i,
  /^uname(?:\s+-[asnrvmpio]+)*$/i,
  /^df(?:\s+-[hHkPm]+)*(?:\s+\/[\w.\/-]*)?$/i,
  /^hostname$/i, /^whoami$/i, /^uptime$/i, /^date(?:\s+[+\w:%-]+)?$/i, /^id(?:\s+-\w+)?$/i,
  /^vm_stat$/i, /^memory_pressure$/i, /^hwprefs\s+\w+$/i,
  /^pmset\s+-g(?:\s+\w+)?$/i,
  /^diskutil\s+(?:list|info\s+[\w\/]+|apfs\s+list)$/i,
  /^ps(?:\s+(?:aux|-[aefl]+))*(?:\s+-o\s+[\w,=]+)?$/i,
  /^(?:top\s+-l\s*\d+(?:\s+-n\s*\d+)?(?:\s+-o\s+\w+)?|top\s+-b\s+-n\s*\d+)$/i,
  /^nvidia-smi(?:\s+(?:-L|--query-gpu=[\w.,]+|--format=[\w,=]+|-q|--query|--format=csv(?:,noheader)?))*\s*$/i,
  /^systeminfo$/i, /^ver$/i, /^tasklist(?:\s+\/fo\s+\w+)?$/i,
  /^ipconfig(?:\s+\/all)?$/i, /^ifconfig(?:\s+\w+)?$/i,
  /^Get-CimInstance\s+(?:-ClassName\s+)?Win32_\w+(?:\s*\|\s*(?:Select-Object|select|Format-List|fl|Format-Table|ft)\b[^;&|\n]*)?$/i,
  /^Get-Process(?:\s+[\w.*-]+)?(?:\s*\|\s*(?:Select-Object|select|Sort-Object|sort|Format-Table|ft|Measure-Object|measure)\b[^;&|\n]*)?$/i,
  /^Get-ComputerInfo(?:\s*\|\s*(?:Select-Object|select|Format-List|fl)\b[^;&|\n]*)?$/i,
  /^(?:Get-Date|Get-Host|Get-Volume|Get-PSDrive|Get-Service|Get-Culture)(?:\s+[\w.*-]+)?(?:\s*\|\s*(?:Select-Object|select|Format-Table|ft|Format-List|fl)\b[^;&|\n]*)?$/i,
  /^\[(?:System\.)?Environment\]::OSVersion(?:\.VersionString)?$/i,
  /^\$PSVersionTable(?:\.\w+)?$/i,
  /^lscpu$/i, /^free(?:\s+-[hgmk]+)?$/i, /^lsblk(?:\s+-[a-z]+)?$/i, /^nproc$/i, /^lsb_release\s+-[a-z]+$/i,
  /^cat\s+\/etc\/os-release$/i, /^cat\s+\/proc\/(?:cpuinfo|meminfo)$/i,
  /^(?:head|tail)(?:\s+-n?\s*\d+)?\s+[\w.\/\\:-]+\.log$/i,
  /^Get-Content\s+(?:-Tail\s+\d+\s+)?[\w.\/\\:-]+\.log(?:\s+-Tail\s+\d+)?$/i,
  /^(?:wc\s+-l|grep\s+-[a-z]*\s+[\w.:-]+|Select-String\s+(?:-Pattern\s+)?[\w.:-]+|sort|uniq|Measure-Object|measure)(?:\s+[\w.\/\\:-]+)?$/i,
  /^echo\s+[\w\s.,:-]*$/i,
];

export function clasificar(comando, maquina) {
  const c = String(comando || "").trim();
  if (!c) return { nivel: "denegado", motivo: "comando vacío" };
  if (c.length > 2000) return { nivel: "denegado", motivo: "comando demasiado largo" };
  const p = prohibido(c, maquina);
  if (p) return { nivel: "denegado", motivo: p };
  if (/[>\`<]|\$\(/.test(c)) return { nivel: "aprobacion", motivo: "redirección o sustitución: requiere aprobación de Carlos" };
  const FILTRO_LECTURA = /^(?:Sort-Object|sort|Select-Object|select|Format-Table|ft|Format-List|fl|Measure-Object|measure|Select-String|Out-String|head|tail|wc|grep|sort|uniq)(?:\s[^;&|\n]*)?$/i;
  if (c.includes("|") && !/\|\||&&|;|\n/.test(c)) {
    const partes = c.split("|").map((x) => x.trim());
    if (LECTURA.some((re) => re.test(partes[0])) && partes.slice(1).every((x) => FILTRO_LECTURA.test(x))) return { nivel: "lectura", motivo: "solo lectura" };
  }
  const tramos = c.split(/\s*(?:\|\||&&|[|;\n])\s*/).map((x) => x.trim()).filter(Boolean);
  if (LECTURA.some((re) => re.test(c))) return { nivel: "lectura", motivo: "solo lectura" };
  if (tramos.length && tramos.every((t) => LECTURA.some((re) => re.test(t)))) return { nivel: "lectura", motivo: "solo lectura" };
  return { nivel: "aprobacion", motivo: "no es una orden de solo lectura: requiere aprobación de Carlos" };
}

/* ───────────── máquinas y tokens ───────────── */
async function listaMaquinas(env) {
  const l = await leer(env, "maquinas");
  return l && Array.isArray(l.ids) ? l.ids : [];
}
async function apuntarMaquina(env, id) {
  const ids = await listaMaquinas(env);
  if (!ids.includes(id)) await escribir(env, "maquinas", { ids: [...ids, id] });
}

export async function crearAlta(env, maquinaPedida, quien, t = Date.now(), minutos = 60) {
  const maquina = normalizarMaquina(maquinaPedida);
  if (!maquina) return { ok: false, status: 400, error: "máquina desconocida", maquinas: Object.keys(MAQUINAS) };
  const codigo = aleatorio(8, ALFA_CODIGO);
  const h = await sha256(codigo);
  const caduca = t + Math.min(Math.max(Number(minutos) || 60, 5), 240) * 60 * 1000;
  await escribir(env, "alta:" + h, { maquina, creado: t, caduca, quien: corto(quien, 60), usado: false });
  return { ok: true, maquina, codigo, caduca, caduca_madrid: horaMadrid(caduca) };
}

export async function canjearAlta(env, b, t = Date.now()) {
  const codigo = String(b && b.codigo || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (codigo.length !== 8) return { ok: false, status: 400, error: "código no válido" };
  const h = await sha256(codigo);
  const a = await leer(env, "alta:" + h);
  if (!a || a.usado || t > a.caduca) return { ok: false, status: 403, error: "código inexistente, caducado o ya usado" };
  const pedida = b.maquina ? normalizarMaquina(b.maquina) : a.maquina;
  if (pedida && pedida !== a.maquina) return { ok: false, status: 403, error: "el código es para " + a.maquina };
  await escribir(env, "alta:" + h, { ...a, usado: true, usado_t: t });
  const token = "pmq_" + aleatorio(40, ALFA_TOKEN);
  const th = await sha256(token);
  const previo = await leer(env, "maq:" + a.maquina);
  if (previo && previo.th) { try { await kvAsignacion(env).delete(PREFIJO + "tok:" + previo.th); } catch {} }
  await escribir(env, "tok:" + th, { maquina: a.maquina });
  await escribir(env, "maq:" + a.maquina, { ...(previo || {}), id: a.maquina, th, alta: t, os: corto(b.os, 20) || osDe(a.maquina), hostname: corto(b.hostname, 60), version: corto(b.version, 30), ultimo: 0 });
  await apuntarMaquina(env, a.maquina);
  await registrar(env, { t, quien: "vigilante", maquina: a.maquina, interfaz: "vigilante (" + (osDe(a.maquina) === "windows" ? "tarea programada" : "launchd") + ")", accion: "alta", resumen: "vigilante dado de alta con código de un solo uso" });
  return { ok: true, maquina: a.maquina, os: osDe(a.maquina), token };
}

export async function maquinaPorToken(env, token) {
  const tk = String(token || "").trim();
  if (!/^pmq_[A-Za-z0-9]{40}$/.test(tk)) return null;
  const th = await sha256(tk);
  const r = await leer(env, "tok:" + th);
  if (!r || !r.maquina) return null;
  const m = await leer(env, "maq:" + r.maquina);
  if (!m || !igualSeguro(m.th, th)) return null;
  return r.maquina;
}

/* ───────────── registro ───────────── */
export async function registrar(env, e) {
  const l = await leer(env, "registro");
  const items = l && Array.isArray(l.items) ? l.items : [];
  const n = { t: e.t || Date.now(), quien: corto(e.quien, 60), maquina: corto(e.maquina, 40), interfaz: corto(e.interfaz, 80), accion: corto(e.accion, 30), comando: sanearSalida(e.comando || "", 500), nivel: corto(e.nivel, 20), estado: corto(e.estado, 30), trabajo: corto(e.trabajo, 40), inicio_mision: corto(e.inicio_mision, 60), resumen: sanearSalida(e.resumen || "", 300) };
  n.hora = horaMadrid(n.t);
  await escribir(env, "registro", { items: [n, ...items].slice(0, 300) });
  return n;
}
export async function leerRegistro(env, limite = 100) {
  const l = await leer(env, "registro");
  return (l && Array.isArray(l.items) ? l.items : []).slice(0, Math.min(Math.max(Number(limite) || 100, 1), 300));
}

/* ───────────── trabajos ───────────── */
async function cola(env, maquina) {
  const c = await leer(env, "cola:" + maquina);
  return c && Array.isArray(c.ids) ? c.ids : [];
}
async function guardarCola(env, maquina, ids) { await escribir(env, "cola:" + maquina, { ids: ids.slice(-50) }); }
const leerTrabajo = (env, id) => leer(env, "job:" + id);
const guardarTrabajo = (env, j) => escribir(env, "job:" + j.id, j);

export function vistaTrabajo(j) {
  if (!j) return null;
  const { v, ...r } = j;
  return { ...r, creado_madrid: horaMadrid(j.creado), fin_madrid: j.fin ? horaMadrid(j.fin) : null };
}

export async function crearTrabajo(env, p, t = Date.now()) {
  const maquina = normalizarMaquina(p.maquina);
  if (!maquina) return { ok: false, status: 400, error: "máquina desconocida", maquinas: Object.keys(MAQUINAS) };
  const comando = String(p.comando || "").trim();
  const cl = clasificar(comando, maquina);
  const timeout = Math.min(Math.max(Number(p.timeout) || 60, 5), 600);
  const id = "pm-" + t.toString(36) + "-" + aleatorio(6, ALFA_TOKEN.toLowerCase());
  const j = {
    id, maquina, os: osDe(maquina), comando: sanearSalida(comando, 2000), nivel: cl.nivel, motivo: cl.motivo,
    quien: corto(p.quien || "desconocido", 60), interfaz: corto(p.interfaz || "", 80), inicio_mision: corto(p.inicio_mision || horaMadrid(t), 60),
    timeout, creado: t, estado: "pendiente",
  };
  if (cl.nivel === "denegado") j.estado = "denegado";
  else if (cl.nivel === "aprobacion") j.estado = "pendiente_aprobacion";
  else j.estado = "en_cola";
  await guardarTrabajo(env, j);
  if (j.estado === "en_cola") await guardarCola(env, maquina, [...(await cola(env, maquina)), id]);
  if (j.estado === "pendiente_aprobacion") await apuntarPendiente(env, maquina, id);
  await registrar(env, { t, quien: j.quien, maquina, interfaz: j.interfaz, accion: "ejecutar", comando, nivel: cl.nivel, estado: j.estado, trabajo: id, inicio_mision: j.inicio_mision, resumen: cl.motivo });
  return { ok: cl.nivel !== "denegado", status: cl.nivel === "denegado" ? 403 : 200, trabajo: vistaTrabajo(j) };
}

export async function estadoTrabajo(env, id) {
  if (!/^pm-[a-z0-9]+-[a-z0-9]+$/.test(String(id || ""))) return null;
  return vistaTrabajo(await leerTrabajo(env, id));
}

export async function esperarTrabajo(env, id, segundos, dormir = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const fin = Date.now() + Math.min(Math.max(Number(segundos) || 0, 0), ESPERA_MAX_S) * 1000;
  let j = await estadoTrabajo(env, id);
  while (j && !["hecho", "fallido", "denegado", "rechazado", "caducado"].includes(j.estado) && Date.now() < fin) {
    await dormir(1500);
    j = await estadoTrabajo(env, id);
  }
  return j;
}

export async function decidir(env, id, aprobar, quien, t = Date.now()) {
  const j = await leerTrabajo(env, id);
  if (!j) return { ok: false, status: 404, error: "trabajo no encontrado" };
  if (j.estado !== "pendiente_aprobacion") return { ok: false, status: 409, error: "el trabajo no está pendiente de aprobación (" + j.estado + ")" };
  if (aprobar) {
    const p = prohibido(j.comando, j.maquina);
    if (p) { j.estado = "denegado"; j.motivo = p; }
    else { j.estado = "en_cola"; j.aprobado_por = corto(quien, 60); j.aprobado = t; }
  } else { j.estado = "rechazado"; j.fin = t; }
  await guardarTrabajo(env, j);
  if (j.estado === "en_cola") await guardarCola(env, j.maquina, [...(await cola(env, j.maquina)), id]);
  await registrar(env, { t, quien, maquina: j.maquina, interfaz: "admira.live/maquinas (navegador)", accion: aprobar ? "aprobar" : "rechazar", comando: j.comando, nivel: j.nivel, estado: j.estado, trabajo: id, inicio_mision: j.inicio_mision, resumen: "pedido por " + j.quien });
  return { ok: true, trabajo: vistaTrabajo(j) };
}

export async function latidoVigilante(env, maquina, b, t = Date.now()) {
  const m = (await leer(env, "maq:" + maquina)) || { id: maquina };
  await escribir(env, "maq:" + maquina, { ...m, ultimo: t, os: corto(b && b.os, 20) || m.os, hostname: corto(b && b.hostname, 60) || m.hostname, version: corto(b && b.version, 30) || m.version, usuario: corto(b && b.usuario, 40) || m.usuario });
}

/** El vigilante recoge su siguiente trabajo en cola. */
export async function tomarTrabajo(env, maquina, t = Date.now()) {
  const ids = await cola(env, maquina);
  // KV es de consistencia diferida: una lectura vacía puede ser antigua. No se reescribe la cola si no había nada.
  if (!ids.length) return null;
  const quedan = [];
  let elegido = null;
  for (const id of ids) {
    const j = await leerTrabajo(env, id);
    // Si el trabajo aún no se ve (lectura antigua), se conserva en la cola para el siguiente sondeo.
    if (!j) { quedan.push(id); continue; }
    if (j.maquina !== maquina) continue;
    if (j.estado === "entregado" && t - (j.entregado || 0) > (j.timeout + 120) * 1000) {
      j.estado = "caducado"; j.fin = t; j.stderr = "El vigilante no devolvió el resultado a tiempo."; await guardarTrabajo(env, j); continue;
    }
    if (j.estado === "en_cola" && t - j.creado > 60 * 60 * 1000) {
      j.estado = "caducado"; j.fin = t; j.stderr = "Nadie lo recogió en una hora (¿vigilante parado?)."; await guardarTrabajo(env, j); continue;
    }
    if (!elegido && j.estado === "en_cola") { elegido = j; continue; }
    if (j.estado === "en_cola" || j.estado === "entregado") quedan.push(id);
  }
  if (elegido) {
    // Segunda barrera en servidor: nunca se entrega algo prohibido.
    const p = prohibido(elegido.comando, maquina);
    if (p) { elegido.estado = "denegado"; elegido.motivo = p; elegido.fin = t; await guardarTrabajo(env, elegido); }
    else {
      elegido.estado = "entregado"; elegido.entregado = t; await guardarTrabajo(env, elegido);
      quedan.unshift(elegido.id);
      await guardarCola(env, maquina, quedan);
      return { id: elegido.id, comando: elegido.comando, timeout: elegido.timeout, nivel: elegido.nivel, os: elegido.os };
    }
  }
  if (quedan.length !== ids.length || quedan.some((x, i) => x !== ids[i])) await guardarCola(env, maquina, quedan);
  return null;
}

export async function resultadoTrabajo(env, maquina, b, t = Date.now()) {
  const j = await leerTrabajo(env, String(b && b.id || ""));
  if (!j || j.maquina !== maquina) return { ok: false, status: 404, error: "trabajo no encontrado" };
  if (!["entregado", "en_cola"].includes(j.estado)) return { ok: false, status: 409, error: "el trabajo ya está " + j.estado };
  const codigo = Number.isInteger(b.codigo) ? b.codigo : (b.ok ? 0 : 1);
  j.stdout = sanearSalida(b.stdout);
  j.stderr = sanearSalida(b.stderr, 6000);
  j.codigo = codigo;
  j.estado = b.denegado ? "denegado" : (codigo === 0 ? "hecho" : "fallido");
  if (b.denegado) j.motivo = corto(b.motivo || "denegado por el vigilante", 200);
  j.fin = t;
  j.duracion_ms = j.entregado ? t - j.entregado : null;
  await guardarTrabajo(env, j);
  await guardarCola(env, maquina, (await cola(env, maquina)).filter((x) => x !== j.id));
  const resumen = j.estado + " · código " + codigo + " · " + corto((j.stdout || j.stderr || "").split("\n").filter(Boolean)[0] || "", 160);
  await registrar(env, { t, quien: j.quien, maquina, interfaz: j.interfaz, accion: "resultado", comando: j.comando, nivel: j.nivel, estado: j.estado, trabajo: j.id, inicio_mision: j.inicio_mision, resumen });
  return { ok: true };
}

export async function estadoMaquinas(env, t = Date.now()) {
  const ids = await listaMaquinas(env);
  const todas = [...new Set([...Object.keys(MAQUINAS), ...ids])];
  const out = [];
  for (const id of todas) {
    const m = await leer(env, "maq:" + id);
    const idsCola = await cola(env, id);
    const trabajos = [];
    for (const jid of idsCola.slice(0, 10)) { const j = await leerTrabajo(env, jid); if (j) trabajos.push({ id: j.id, estado: j.estado, quien: j.quien, comando: j.comando }); }
    out.push({
      maquina: id, os: (m && m.os) || osDe(id), instalado: !!(m && m.th),
      ultimo_latido: m && m.ultimo ? m.ultimo : null, ultimo_latido_madrid: m && m.ultimo ? horaMadrid(m.ultimo) : null,
      vivo: !!(m && m.ultimo && t - m.ultimo < VIVO_MS), hostname: (m && m.hostname) || "", version_vigilante: (m && m.version) || "",
      en_cola: trabajos.filter((x) => x.estado === "en_cola").length, trabajos,
    });
  }
  return out;
}

async function apuntarPendiente(env, maquina, id) {
  const l = await leer(env, "aprobaciones");
  const ids = (l && Array.isArray(l.ids) ? l.ids : []).filter((x) => x !== id);
  await escribir(env, "aprobaciones", { ids: [id, ...ids].slice(0, 100) });
}
export async function pendientesAprobacion(env) {
  const l = await leer(env, "aprobaciones");
  const out = [];
  for (const jid of (l && Array.isArray(l.ids) ? l.ids : [])) { const j = await leerTrabajo(env, jid); if (j && j.estado === "pendiente_aprobacion") out.push(vistaTrabajo(j)); }
  return out;
}
export async function trabajosRecientes(env, limite = 40) {
  const reg = await leerRegistro(env, 300);
  const ids = [...new Set(reg.filter((r) => r.trabajo).map((r) => r.trabajo))].slice(0, limite);
  const out = [];
  for (const id of ids) { const j = await estadoTrabajo(env, id); if (j) out.push(j); }
  return out;
}
