/*
 * Zona Superprotegida de admira.live — fichas de consejeros y contexto personal de Carlos Silva.
 * Política fail-closed:
 *   · Sin sesión válida → 401 Unauthorized (pantalla mínima de bloqueo, sin datos personales ni fichas).
 *   · Con sesión de menor privilegio (kiosco, dispositivo, invitado) → 403 Forbidden.
 *   · Solo sesiones humanas autorizadas (persona) o agentes explícitamente validados (agente) o token de máquina.
 *   · Nunca se autoriza por cabecera Origin, Referer, query string ni modo demo.
 */

export const CABECERAS_SUPERPROTEGIDA = Object.freeze({
  'Cache-Control': 'private, no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
});

export const TIPOS_AUTORIZADOS_SUPERPROTEGIDA = Object.freeze(['persona', 'agente']);

const RUTAS_SUPERPROTEGIDAS = [
  /^\/+assets\/cabecera\/carlos-silva-sentado\.webp$/i,
  /^\/consejero(?:\.html|\/.*)?$/i,
  /^\/consejeros(?:\.html|\/.*)?$/i,
  /^\/(?:carlos-silva-info-lib|consejo-contexto-lib|consejo-ask-lib|consejo-perfiles-lib|consejero-context-menu-lib)\.mjs$/i,
  /^\/api\/council\/(?:carlos-silva-info|ask|ask-one)(?:\/.*)?$/i,
  /^\/icqgram-legacy(?:\/.*)?$/i,   // Telegram personal de ICQGram: el endpoint exige además sesión de persona
  /^\/icqgram-live(?:\/.*)?$/i,
  /^\/api\/win95\/icqgram-live(?:\/.*)?$/i, // Live verifica además su cookie personal en cada petición
];

export function esRutaSuperprotegida(pathname) {
  let p = String(pathname || '/');
  try { p = decodeURIComponent(p); } catch (_) { return true; } // fail-closed ante ruta malformada
  if (p.includes('..') || p.includes('\\') || p.includes('\0')) return true;
  return RUTAS_SUPERPROTEGIDAS.some((re) => re.test(p));
}

export function esAutorizadoSuperprotegido(d) {
  return Boolean(d && typeof d.t === 'string' && TIPOS_AUTORIZADOS_SUPERPROTEGIDA.includes(d.t));
}

export function aplicarCabecerasSuperprotegida(res) {
  if (!res || res.status === 101) return res;
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(CABECERAS_SUPERPROTEGIDA)) {
    out.headers.set(k, v);
  }
  return out;
}

export function pantallaSuperprotegidaHtml(version, { denegado = false } = {}) {
  const titulo = denegado
    ? 'Zona Superprotegida · Acceso denegado'
    : 'Zona Superprotegida · Acceso restringido';
  const mensaje = denegado
    ? 'Tu sesión actual no tiene autorización para acceder a esta Zona Superprotegida. Inicia sesión con una cuenta personal autorizada en admira.live.'
    : 'Zona Superprotegida · Acceso restringido solo a personal autorizado.';
  const accion = denegado
    ? '<p style="margin-top:16px"><a href="/puerta/salir" style="color:#f5d796;border:1px solid #8a642c;padding:8px 14px;text-decoration:none;display:inline-block">Cambiar de sesión en admira.live</a></p>'
    : '<p style="margin-top:12px;font-size:12px;color:#b89c68">Redirigiendo al inicio de sesión oficial de admira.live…</p>';
  const scripts = denegado
    ? ''
    : `<script>window.ADMIRA_PUERTA=1;</script>\n<script src="/auth-gate.js?v=puerta-${version}"></script>`;

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${titulo}</title>
<style>html,body{margin:0;height:100%;background:#070401;color:#d9b77a;font:14px/1.5 ui-monospace,Menlo,monospace}main{display:flex;flex-direction:column;height:100%;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}.box{max-width:460px;border:1px solid #6b4c1e;background:#120b03;padding:24px 28px}h1{margin:0 0 10px;font-size:16px;color:#f5d796;letter-spacing:.5px}p{margin:0;color:#d9b77a}</style>
${scripts}
</head><body><main><div class="box"><h1>🔒 Zona Superprotegida</h1><p>${mensaje}</p>${accion}</div></main></body></html>`;
}
