/** Inicio → Ayuda: versión en vivo e historial de releases de admira.live.
 *  Fuente: /releases.json (lo extiende deploy.sh en cada publicación) y /version.json.
 *  Sin secretos: solo sello, fecha, quién publicó y las novedades.
 */
export const RELEASES_URL = '/releases.json';
export const VERSION_URL = '/version.json';

const TZ = 'Europe/Madrid';

export function selloDe(x) {
  if (!x) return '';
  if (typeof x === 'string') return x.trim();
  return String(x.version || x.sello || '').trim();
}

export function fechaMadridDe(x, now = null) {
  if (x && typeof x === 'object' && x.fechaMadrid) return String(x.fechaMadrid);
  const iso = x && (x.deployedAt || x.fecha || x.date);
  const d = iso ? new Date(iso) : (now instanceof Date ? now : null);
  if (!d || Number.isNaN(+d)) {
    // El sello v.DD.MM.YYYY.rN.HH:MM ya trae la hora de Madrid.
    const s = selloDe(x);
    const m = /^v\.(\d{2})\.(\d{2})\.(\d{4})\.r\d+\.(\d{2})[:.]?(\d{2})$/.exec(s);
    if (m) return m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
    return '';
  }
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    return parts.day + '-' + parts.month + '-' + parts.year + ' ' + parts.hour + ':' + parts.minute;
  } catch {
    return d.toISOString();
  }
}

export function quienDe(x) {
  if (!x || typeof x !== 'object') return '';
  const q = String(x.quien || x.deployer || '').trim();
  const m = String(x.machine || '').trim();
  if (x.signature && String(x.signature).trim()) return String(x.signature).trim();
  if (q && m) return q + ' · ' + m;
  return q || m || '';
}

export function novedadesDe(x) {
  if (!x) return [];
  const n = x.novedades != null ? x.novedades : x.changes;
  if (Array.isArray(n)) return n.map((s) => String(s || '').trim()).filter(Boolean);
  if (typeof n === 'string' && n.trim()) return [n.trim()];
  return [];
}

export function normalizarRelease(x) {
  if (!x || typeof x !== 'object') return null;
  const version = selloDe(x);
  if (!version) return null;
  const git = String(x.gitShort || (x.git ? String(x.git).slice(0, 7) : '') || '').replace(/[^0-9a-fA-F]/g, '').slice(0, 7);
  return {
    version,
    tag: String(x.tag || '').trim(),
    deployedAt: String(x.deployedAt || x.fecha || ''),
    fechaMadrid: fechaMadridDe(x),
    quien: String(x.quien || x.deployer || '').trim(),
    machine: String(x.machine || '').trim(),
    signature: quienDe(x),
    git: git,
    gitFull: String(x.gitFull || x.git || ''),
    novedades: novedadesDe(x),
  };
}

function completeness(r) {
  if (!r) return 0;
  return (r.novedades && r.novedades.length ? 4 : 0) + (r.signature ? 2 : 0) + (r.deployedAt ? 1 : 0) + (r.tag ? 1 : 0);
}

export function mergeReleases(parts) {
  const map = new Map();
  for (const list of parts) {
    const arr = Array.isArray(list) ? list : (list && Array.isArray(list.releases) ? list.releases : list ? [list] : []);
    for (const raw of arr) {
      const r = normalizarRelease(raw);
      if (!r) continue;
      const prev = map.get(r.version);
      if (!prev || completeness(r) >= completeness(prev)) {
        map.set(r.version, prev ? { ...prev, ...r, novedades: r.novedades.length ? r.novedades : prev.novedades, signature: r.signature || prev.signature, tag: r.tag || prev.tag } : r);
      }
    }
  }
  const all = [...map.values()];
  all.sort((a, b) => {
    const ta = Date.parse(a.deployedAt || '') || 0;
    const tb = Date.parse(b.deployedAt || '') || 0;
    if (ta !== tb) return tb - ta;
    return selloOrden(b.version) - selloOrden(a.version);
  });
  return all;
}

/** Orden aproximado del sello v.DD.MM.YYYY.rN.HH:MM — más nuevo = mayor. */
export function selloOrden(s) {
  const m = /^v\.(\d{2})\.(\d{2})\.(\d{4})\.r(\d+)\.(\d{2})[:.]?(\d{2})$/.exec(String(s || ''));
  if (!m) return 0;
  return ((((((+m[3]) * 100 + +m[2]) * 100 + +m[1]) * 10000 + +m[4]) * 100 + +m[5]) * 100 + +m[6]);
}

export function actualDe(releases, versionViva) {
  const list = Array.isArray(releases) ? releases : [];
  const s = selloDe(versionViva) || (list[0] && list[0].version) || '';
  return list.find((r) => r.version === s) || (versionViva && normalizarRelease(versionViva)) || list[0] || null;
}

export function pintarAyuda(releases, versionViva) {
  const list = Array.isArray(releases) ? releases : [];
  const actual = actualDe(list, versionViva);
  const hist = list.filter((r) => !actual || r.version !== actual.version);
  return { actual, historial: hist, total: list.length };
}

export function textoNovedades(novedades) {
  const xs = novedadesDe({ novedades });
  if (!xs.length) return 'Sin notas de esta publicación.';
  return xs.map((s) => '· ' + s).join('\n');
}

export const RELEASES_URLS = Object.freeze([RELEASES_URL, '/windows95/releases.json']);

async function fetchJson(f, url) {
  const u = url + (url.includes('?') ? '&' : '?') + 'nc=' + Date.now();
  const r = await f(u, { cache: 'no-store', credentials: 'same-origin', headers: { accept: 'application/json' } });
  if (!r || !r.ok) return null;
  try { return await r.json(); } catch { return null; }
}

export async function cargarReleases(fetchFn, { releasesUrl = RELEASES_URL, versionUrl = VERSION_URL, seed = [], releasesUrls } = {}) {
  const f = fetchFn || (typeof fetch === 'function' ? fetch : null);
  let viva = null;
  let live = [];
  if (f) {
    try { viva = await fetchJson(f, versionUrl); } catch (_) {}
    const urls = releasesUrls || (releasesUrl && releasesUrl !== RELEASES_URL ? [releasesUrl] : RELEASES_URLS);
    for (const u of urls) {
      try {
        const j = await fetchJson(f, u);
        if (!j) continue;
        const arr = Array.isArray(j) ? j : (j && j.releases) || [];
        if (arr.length) { live = live.concat(arr); }
      } catch (_) {}
    }
  }
  const releases = mergeReleases([seed, live, viva ? [viva] : []]);
  return { releases, version: viva, vista: pintarAyuda(releases, viva) };
}
