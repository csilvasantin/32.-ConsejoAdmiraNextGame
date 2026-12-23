/**
 * carlos-silva-info-lib.mjs — Conexión en vivo del Consejero Carlos Silva con https://www.carlossilva.info.
 *
 * Qué lee realmente (sin inventar jamás datos ni saltarse ningún login):
 *  · Portada pública: https://www.carlossilva.info/ (título, descripción y enlaces).
 *  · Diario público:  https://www.carlossilva.info/18.-diario/ (entradas fechadas reales, saneadas).
 *  · Zona protegida:  /intranet/, /memorias/, /escrituras/, /empresas/, /docs/
 *    Detección honesta de Cloudflare Access. Si en el futuro se configuran
 *    CARLOSSILVA_CF_ACCESS_CLIENT_ID y CARLOSSILVA_CF_ACCESS_CLIENT_SECRET en el entorno,
 *    envía esas cabeceras de servicio; en caso contrario informa claramente de que esas
 *    secciones requieren inicio de sesión en carlossilva.info/intranet/.
 *
 * Caché en memoria con TTL de 5 minutos, saneamiento estricto y degradación limpia si la web
 * tarda o no responde.
 */

export const CARLOSSILVA_INFO_URL = 'https://www.carlossilva.info/';
export const CARLOSSILVA_DIARIO_PUBLIC_URL = 'https://www.carlossilva.info/diario/';
export const CARLOSSILVA_DIARIO_URL = 'https://www.carlossilva.info/18.-diario/';
export const CARLOSSILVA_MEMORIAS_URL = 'https://www.carlossilva.info/memorias/';
export const CARLOSSILVA_INTRANET_URL = 'https://www.carlossilva.info/intranet/';

export const CARLOSSILVA_SECCIONES_PROTEGIDAS = Object.freeze([
  Object.freeze({ id: 'intranet', nombre: 'Intranet', ruta: '/intranet/', url: 'https://www.carlossilva.info/intranet/' }),
  Object.freeze({ id: 'memorias', nombre: 'Memorias', ruta: '/memorias/', url: 'https://www.carlossilva.info/memorias/' }),
  Object.freeze({ id: 'escrituras', nombre: 'Escrituras', ruta: '/escrituras/', url: 'https://www.carlossilva.info/escrituras/' }),
  Object.freeze({ id: 'empresas', nombre: 'Empresas', ruta: '/empresas/', url: 'https://www.carlossilva.info/empresas/' }),
  Object.freeze({ id: 'docs', nombre: 'Documentación', ruta: '/docs/', url: 'https://www.carlossilva.info/docs/' }),
]);

const CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 4500;
let cacheInfo = { ts: 0, data: null };

export function limpiarCacheCarlossilvaInfo() {
  cacheInfo = { ts: 0, data: null };
}

/** Decodifica entidades HTML básicas y elimina etiquetas, correos, IPs, rutas locales y tokens. */
export function sanearTextoCarlossilva(raw, maxLen = 220) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[privado]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[red]')
    .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, '[red]')
    .replace(/(?:sk-|xai-|ghp_|gho_|Bearer\s+)[A-Za-z0-9._-]+/gi, '[oculto]')
    .replace(/\/(?:Users|home)\/[A-Za-z0-9._/-]+/g, '[ruta-local]')
    .replace(/[A-Z]:\\Users\\[^\s"',;)]+/gi, '[ruta-local]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Extrae título, meta descripción y enlaces principales de la portada pública de carlossilva.info. */
export function extraerPortadaCarlossilva(html) {
  const src = String(html || '');
  const titleMatch = src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = src.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)
    || src.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i);
  const titulo = sanearTextoCarlossilva(titleMatch ? titleMatch[1] : '', 100);
  const descripcion = sanearTextoCarlossilva(descMatch ? descMatch[1] : '', 240);
  const tieneZonaProtegida = /\/intranet\//i.test(src);
  return { titulo, descripcion, tiene_zona_protegida: tieneZonaProtegida };
}

/** Desescapa una cadena literal JS delimitada por comillas dobles sin usar eval. */
function desescaparCadenaJs(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

/**
 * Extrae las entradas fechadas del bloque `const entries = [...]` de carlossilva.info/18.-diario/.
 * Sin eval ni Function: analiza la estructura literal de objetos por campos conocidos.
 */
export function extraerEntradasDiario(html, maxEntradas = 5) {
  const src = String(html || '');
  const idx = src.indexOf('const entries = [');
  if (idx < 0) return [];
  const slice = src.slice(idx, idx + 80000);
  const bloqueRegex = /\{\s*date:\s*"([^"]+)"\s*,\s*title:\s*"([^"]*)"([\s\S]*?)(?=\{\s*date:\s*"|<\/script>|$)/g;
  const entradas = [];
  let m;
  while ((m = bloqueRegex.exec(slice)) !== null) {
    const fecha = sanearTextoCarlossilva(desescaparCadenaJs(m[1]), 24);
    const titulo = sanearTextoCarlossilva(desescaparCadenaJs(m[2]), 100);
    const cuerpo = m[3] || '';
    const authorMatch = cuerpo.match(/author:\s*"([^"]*)"/);
    const autor = sanearTextoCarlossilva(desescaparCadenaJs(authorMatch ? authorMatch[1] : ''), 40);

    const headings = [];
    const hRe = /heading:\s*"([^"]*)"/g;
    let hm;
    while ((hm = hRe.exec(cuerpo)) !== null && headings.length < 3) {
      const h = sanearTextoCarlossilva(desescaparCadenaJs(hm[1]), 60);
      if (h) headings.push(h);
    }

    const items = [];
    const itemsMatch = cuerpo.match(/items:\s*\[([\s\S]*?)\]/);
    if (itemsMatch) {
      const strRe = /"((?:\\.|[^"\\])*)"/g;
      let sm;
      while ((sm = strRe.exec(itemsMatch[1])) !== null && items.length < 2) {
        const txt = sanearTextoCarlossilva(desescaparCadenaJs(sm[1]), 160);
        if (txt) items.push(txt);
      }
    }

    if (fecha || titulo) {
      entradas.push({
        fecha,
        titulo: titulo || fecha,
        autor: autor || null,
        secciones: headings,
        resumen: items[0] || '',
      });
    }
    if (entradas.length >= maxEntradas) break;
  }
  return entradas;
}

/** Detecta si una respuesta corresponde a la pantalla de login de Cloudflare Access. */
export function esRespuestaCloudflareAccess(resp, body = '') {
  if (!resp) return false;
  const url = String(resp.url || '');
  if (resp.status === 401 || resp.status === 403) return true;
  if (/cloudflareaccess\.com|\/cdn-cgi\/access\/login/i.test(url)) return true;
  if (/Sign in\s*[・·-]\s*Cloudflare Access|cdn-cgi\/access\/login/i.test(String(body || ''))) return true;
  return false;
}

/** Construye el bloque de contexto inyectado al systemPrompt del Consejero Carlos Silva. */
export function formatearContextoCarlossilva(datos) {
  if (!datos || typeof datos !== 'object') return '';
  const lineas = [
    'FUENTE PERSONAL OFICIAL DE CARLOS SILVA (https://www.carlossilva.info):',
  ];

  if (datos.portada && (datos.portada.titulo || datos.portada.descripcion)) {
    const desc = datos.portada.descripcion ? ' — ' + datos.portada.descripcion : '';
    lineas.push('- Portal público: ' + (datos.portada.titulo || 'carlossilva.info') + desc);
  } else if (!datos.ok) {
    lineas.push('- Estado de conexión: carlossilva.info no ha respondido en esta consulta (respaldo local activo; no inventes datos externos no cargados).');
  }

  if (datos.diario && datos.diario.ok && Array.isArray(datos.diario.entradas) && datos.diario.entradas.length) {
    const fechas = datos.diario.entradas.map((e) => e.fecha).filter(Boolean);
    const rango = fechas.length > 1 ? `${fechas[fechas.length - 1]} a ${fechas[0]}` : (fechas[0] || '');
    lineas.push(`- Diario público (${CARLOSSILVA_DIARIO_PUBLIC_URL}): ${datos.diario.total_entradas} entradas recientes leídas (${rango}).`);
    for (const e of datos.diario.entradas.slice(0, 3)) {
      const autor = e.autor ? ` [${e.autor}]` : '';
      const res = e.resumen ? `: ${e.resumen}` : '';
      lineas.push(`  · ${e.fecha} (${e.titulo})${autor}${res}`);
    }
  } else if (datos.diario && !datos.diario.ok) {
    lineas.push(`- Diario público (${CARLOSSILVA_DIARIO_PUBLIC_URL}): no disponible temporalmente en esta consulta.`);
  }

  const zp = datos.zona_protegida;
  if (zp) {
    const nombres = CARLOSSILVA_SECCIONES_PROTEGIDAS.map((s) => s.ruta).join(', ');
    if (zp.estado === 'conectada') {
      lineas.push(`- Zona protegida (${nombres}): conectada por token de servicio.`);
      if (zp.resumen) lineas.push('  · ' + sanearTextoCarlossilva(zp.resumen, 260));
    } else {
      lineas.push(`- Zona protegida (${nombres}): protegida por Cloudflare Access (requiere inicio de sesión autorizado en https://www.carlossilva.info/intranet/).`);
      lineas.push('- Regla de transparencia: si te preguntan por memorias privadas, escrituras, datos societarios de empresas o documentación restringida de esa zona protegida, di con naturalidad que ese archivo está en la zona privada de carlossilva.info bajo Cloudflare Access y no inventes ningún dato que no esté cargado aquí.');
    }
  }

  return lineas.join('\n');
}

function headersServicioAccess(env) {
  const id = env && env.CARLOSSILVA_CF_ACCESS_CLIENT_ID ? String(env.CARLOSSILVA_CF_ACCESS_CLIENT_ID).trim() : '';
  const secret = env && env.CARLOSSILVA_CF_ACCESS_CLIENT_SECRET ? String(env.CARLOSSILVA_CF_ACCESS_CLIENT_SECRET).trim() : '';
  if (!id || !secret) return {};
  return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret };
}

async function fetchTextoSeguro(fetcher, url, { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}) {
  const r = await fetcher(url, {
    method: 'GET',
    headers: { Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', ...headers },
    redirect: 'follow',
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
  });
  const body = await r.text();
  return { resp: r, body };
}

/**
 * Lee en vivo los datos públicos de carlossilva.info y comprueba el estado de su zona protegida.
 * Caché en memoria (5 min) y degradación limpia si la web tarda o falla.
 */
export async function leerCarlossilvaInfo(env, { fetcher = fetch, force = false, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const ahora = Date.now();
  if (!force && cacheInfo.data && cacheInfo.ts && (ahora - cacheInfo.ts) < CACHE_TTL_MS) {
    return cacheInfo.data;
  }

  const accessHeaders = headersServicioAccess(env);
  const tieneTokenServicio = Object.keys(accessHeaders).length > 0;

  const [homeRes, diarioRes, memoriasRes] = await Promise.allSettled([
    fetchTextoSeguro(fetcher, CARLOSSILVA_INFO_URL, { timeoutMs }),
    fetchTextoSeguro(fetcher, CARLOSSILVA_DIARIO_URL, { timeoutMs }),
    fetchTextoSeguro(fetcher, CARLOSSILVA_MEMORIAS_URL, { timeoutMs, headers: accessHeaders }),
  ]);

  let portada = { titulo: '', descripcion: '', tiene_zona_protegida: true };
  let homeOk = false;
  if (homeRes.status === 'fulfilled' && homeRes.value.resp && homeRes.value.resp.ok) {
    portada = extraerPortadaCarlossilva(homeRes.value.body);
    homeOk = true;
  }

  let diario = { ok: false, url: CARLOSSILVA_DIARIO_PUBLIC_URL, origen: CARLOSSILVA_DIARIO_URL, total_entradas: 0, entradas: [] };
  if (diarioRes.status === 'fulfilled' && diarioRes.value.resp && diarioRes.value.resp.ok) {
    const entradas = extraerEntradasDiario(diarioRes.value.body, 5);
    diario = {
      ok: true,
      url: CARLOSSILVA_DIARIO_PUBLIC_URL,
      origen: CARLOSSILVA_DIARIO_URL,
      total_entradas: entradas.length,
      entradas,
    };
  }

  let zonaProtegida = {
    estado: 'protegida_cloudflare_access',
    requiere_login: true,
    token_servicio: tieneTokenServicio,
    secciones: CARLOSSILVA_SECCIONES_PROTEGIDAS,
    nota: 'Las secciones /intranet/, /memorias/, /escrituras/, /empresas/ y /docs/ están protegidas con Cloudflare Access (inicio de sesión autorizado).',
    resumen: '',
  };

  if (memoriasRes.status === 'fulfilled') {
    const { resp, body } = memoriasRes.value;
    if (resp && resp.ok && !esRespuestaCloudflareAccess(resp, body) && tieneTokenServicio) {
      zonaProtegida = {
        ...zonaProtegida,
        estado: 'conectada',
        requiere_login: false,
        nota: 'Zona protegida accesible mediante token de servicio Cloudflare Access.',
        resumen: sanearTextoCarlossilva(body, 240),
      };
    }
  } else if (!homeOk && !diario.ok) {
    zonaProtegida = {
      ...zonaProtegida,
      estado: 'sin_respuesta',
      nota: 'No se pudo comprobar carlossilva.info en este intento.',
    };
  }

  const ok = homeOk || diario.ok;
  const resultado = {
    ok,
    fuente: CARLOSSILVA_INFO_URL,
    actualizado_en: new Date(ahora).toISOString(),
    portada,
    diario,
    zona_protegida: zonaProtegida,
    error: ok ? null : 'carlossilva.info no respondió a tiempo; se mantiene el dossier verificado local',
    texto_prompt: '',
  };
  resultado.texto_prompt = formatearContextoCarlossilva(resultado);

  cacheInfo = { ts: ahora, data: resultado };
  return resultado;
}
