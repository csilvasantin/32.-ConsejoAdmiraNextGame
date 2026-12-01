/**
 * Guardia de publicación: un encargo de código no puede quedar como «hecho»
 * si su PR no está mergeado y el sello vivo no incluye ese commit.
 * También da forma a la auditoría (PRs abiertos, ramas sin PR, encargos
 * terminados sin publicar). Sin IPs, tokens ni secretos en la salida.
 */
export const ESTADO_SIN_PUBLICAR = 'terminado_sin_publicar';
export const ESTADO_ES_SIN_PUBLICAR = 'terminado sin publicar';
export const HORAS_AUTO = 3;
export const DIAS_RAMA = 21;
export const DIAS_AUTO_MAX = 14;

export const REPOS_AUDITORIA = Object.freeze([
  {
    repo: 'csilvasantin/portaventura-next',
    nombre: 'portaventuranext.com',
    versionUrl: 'https://www.portaventuranext.com/version.json',
    autoPublicar: false,
  },
  {
    repo: 'csilvasantin/32.-ConsejoAdmiraNextGame',
    nombre: 'admira.live (Win95 / Consejo)',
    versionUrl: 'https://www.admira.live/version.json',
    autoPublicar: true,
  },
  {
    repo: 'csilvasantin/admira-next-web',
    nombre: 'admiranext.com',
    versionUrl: 'https://www.admiranext.com/version.json',
    autoPublicar: false,
  },
  {
    repo: 'csilvasantin/ainimation',
    nombre: 'ainimation.studio',
    versionUrl: 'https://www.ainimation.studio/version.json',
    autoPublicar: false,
  },
]);

// project_id del censo de yokup → repositorio registrado (#8051). Copia de
// admira-telegram/src/publicar-guardia.js: el PR manda; sin PR, el proyecto.
export const PROYECTOS_REPO = Object.freeze({
  'admiranext': 'csilvasantin/admira-next-web',
  'admira-next': 'csilvasantin/admira-next-web',
  'admira-next-web': 'csilvasantin/admira-next-web',
  'admiranext.com': 'csilvasantin/admira-next-web',
  'admira-live': 'csilvasantin/32.-ConsejoAdmiraNextGame',
  'admira.live': 'csilvasantin/32.-ConsejoAdmiraNextGame',
  'consejo': 'csilvasantin/32.-ConsejoAdmiraNextGame',
  'win95': 'csilvasantin/32.-ConsejoAdmiraNextGame',
  'ainimation': 'csilvasantin/ainimation',
  'portaventura': 'csilvasantin/portaventura-next',
  'portaventuranext': 'csilvasantin/portaventura-next',
  'portaventura-next': 'csilvasantin/portaventura-next',
});

export function versionUrlParaEncargo({ pr, repo = '', texto = '', project_id = '' } = {}) {
  const repository = pr ? `${pr.owner}/${pr.repo}` : repo;
  if (repository) return (REPOS_AUDITORIA.find((r) => r.repo.toLowerCase() === repository.toLowerCase()) || {}).versionUrl || null;
  const porProyecto = PROYECTOS_REPO[String(project_id || '').trim().toLowerCase()];
  if (porProyecto) return (REPOS_AUDITORIA.find((r) => r.repo === porProyecto) || {}).versionUrl || null;
  const context = `${texto} ${project_id}`.toLowerCase();
  const matches = REPOS_AUDITORIA.filter((r) => context.includes(r.repo.split('/')[1].toLowerCase()) || context.includes(new URL(r.versionUrl).hostname.replace(/^www\./, '')));
  return matches.length === 1 ? matches[0].versionUrl : null;
}

export const RUTAS_PROHIBIDAS = Object.freeze([
  'player.html',
  'estado.json',
  'admira.exe',
]);

const PR_RE = /https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)/i;
const SELLO_RE = /^v\.(\d{2})\.(\d{2})\.(\d{4})\.r(\d+)\.(\d{1,2}):(\d{2})$/;
const PUBLICABLE_RE = /\b(pr\s*#?\d+|pull request|github\.com\/|deploy(?:\.sh)?|publicar|despleg|commit\b|mergead|win95|admira\.live|version\.json|releases\.json|sello\b)\b/i;
const SECRETO_RE = /(?:ghp_|gho_|github_pat_|sk-|Bearer\s+[A-Za-z0-9._-]{8,}|ssh-ed25519|BEGIN [A-Z ]*PRIVATE|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|100\.\d+\.\d+\.\d+)/i;

export function sanearTexto(s, max = 240) {
  let t = String(s == null ? '' : s);
  t = t.replace(SECRETO_RE, '[oculto]');
  t = t.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[oculto]');
  t = t.replace(/\b([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}\b/g, '[oculto]');
  return t.replace(/\s+/g, ' ').trim().slice(0, max);
}

export function parsePrUrl(s) {
  const m = String(s || '').match(PR_RE);
  if (!m) return null;
  return { owner: m[1], repo: m[2], number: Number(m[3]), url: `https://github.com/${m[1]}/${m[2]}/pull/${m[3]}` };
}

export function selloValido(s) {
  return SELLO_RE.test(String(s || '').trim());
}

/** Orden de sellos v.DD.MM.AAAA.rN.HH:MM: -1, 0, 1, o null si alguno no es válido. */
export function compararSellos(a, b) {
  const ma = String(a || '').trim().match(SELLO_RE);
  const mb = String(b || '').trim().match(SELLO_RE);
  if (!ma || !mb) return null;
  const clave = (m) => [Number(m[3]), Number(m[2]), Number(m[1]), Number(m[5]), Number(m[6]), Number(m[4])];
  const ka = clave(ma), kb = clave(mb);
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] < kb[i] ? -1 : 1;
  return 0;
}

export function extraerPrs(texto) {
  const out = [];
  const seen = new Set();
  const re = new RegExp(PR_RE.source, 'gi');
  let m;
  const t = String(texto || '');
  while ((m = re.exec(t))) {
    const p = parsePrUrl(m[0]);
    if (p && !seen.has(p.url)) { seen.add(p.url); out.push(p); }
  }
  return out;
}

export function esConversacion({ texto = '', nota = '', project_id = '', proyecto_id = '', materialize_mission, via = '', fuente = '' } = {}) {
  const pid = String(project_id || proyecto_id || '').trim();
  const mision = materialize_mission === true || materialize_mission === 'true' || materialize_mission === 1;
  if (pid || mision) return false;
  const t = String(texto || '');
  const v = String(via || fuente || '').toLowerCase();
  // Un chat va por delante de que el texto mencione admira.live o Win95.
  if (/\[chat-coetaneos\]/i.test(t)) return true;
  // Misión de código aunque nazca sin project_id (p. ej. el Arquitecto de Win95).
  if (/\[win95-arquitecto\]/i.test(t) || PUBLICABLE_RE.test(`${t} ${nota || ''}`)) return false;
  if (/(?:^|[_\s-])(?:telegram_responder|consejero_responder)(?:$|[_\s-])/i.test(v) || v === 'chat' || v.startsWith('chat/') || v.startsWith('chat-')) return true;
  if (materialize_mission === false || materialize_mission === 'false' || materialize_mission === 0) return true;
  return false;
}

export function esTrabajoPublicable({ texto = '', nota = '', commit = '', url = '', pr_url = '', sello = '', publica, project_id = '', proyecto_id = '', materialize_mission, via = '', fuente = '' } = {}) {
  if (publica === false || publica === 'false' || publica === 0) return false;
  if (publica === true || publica === 'true' || publica === 1) return true;
  if (String(commit || '').trim() || parsePrUrl(pr_url) || parsePrUrl(url) || selloValido(sello)) return true;
  if (esConversacion({ texto, nota, project_id, proyecto_id, materialize_mission, via, fuente })) return false;
  return PUBLICABLE_RE.test(`${texto} ${nota} ${url} ${pr_url}`);
}

export function camposCierre({ nota = '', commit = '', url = '', pr_url = '', sello = '', verificacion = '' } = {}) {
  const pr = parsePrUrl(pr_url) || parsePrUrl(url) || extraerPrs(`${nota} ${verificacion}`)[0] || null;
  const s = String(sello || '').trim();
  return { pr, sello: selloValido(s) ? s : '', commit: String(commit || '').trim() };
}

export function mensajeFaltaPublicacion({ pr, sello, motivo } = {}) {
  const falta = [];
  if (!pr) falta.push('la URL del PR ya mergeado (por ejemplo https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639)');
  if (!sello) falta.push('el sello vivo de /version.json que incluye ese commit (el de Inicio → Ayuda, p. ej. v.30.11.2026.r385.11:25)');
  const base = motivo || (falta.length
    ? ('Para marcar el encargo como hecho hace falta ' + falta.join(' y ') + '.')
    : 'El PR o el sello no coinciden con lo publicado ahora.');
  return base + ' Queda como «terminado sin publicar» (en rojo en la Bandeja y en ICQGram) hasta que esté en la versión en vivo. Si este encargo no publica código, cierra con publica=false y una nota.';
}

/**
 * Decisión de cierre. `live` es { version, git } de version.json.
 * `prInfo` opcional: { merged, mergeCommitSha, headSha }.
 * `commitEnVivo` true si el commit del PR es ancestro del git vivo.
 */
export function decidirCierre({ texto, nota, commit, url, pr_url, sello, verificacion, publica, project_id, proyecto_id, materialize_mission, via, fuente, live, prInfo, commitEnVivo } = {}) {
  if (!esTrabajoPublicable({ texto, nota, commit, url, pr_url, sello, publica, project_id, proyecto_id, materialize_mission, via, fuente })) {
    return { ok: true, estado: 'done', motivo: '' };
  }
  const campos = camposCierre({ nota, commit, url, pr_url, sello, verificacion });
  const vivo = live && String(live.version || live.sello || '').trim();
  // #8051: manda el /version.json del proyecto del encargo. PR mergeado y commit
  // ancestro del git vivo de ESE proyecto ⇒ publicado, con el sello vivo.
  if (campos.pr && prInfo && prInfo.merged === true && commitEnVivo === true && selloValido(vivo)) {
    return { ok: true, estado: 'done', motivo: '', pr: campos.pr, sello: vivo, selloVivo: vivo, selloIndicado: campos.sello };
  }
  if (!campos.pr || !campos.sello) {
    return { ok: false, estado: ESTADO_SIN_PUBLICAR, motivo: mensajeFaltaPublicacion(campos) };
  }
  // Sello distinto del vivo y sin poder comprobar el commit: no se da por hecho.
  if (vivo && campos.sello !== vivo) {
    return {
      ok: false,
      estado: ESTADO_SIN_PUBLICAR,
      motivo: mensajeFaltaPublicacion({
        pr: campos.pr,
        sello: campos.sello,
        motivo: `El sello indicado (${campos.sello}) no es el de la versión en vivo (${vivo}). Publica y usa el sello que sale en Ayuda.`,
      }),
    };
  }
  if (prInfo && prInfo.merged === false) {
    return {
      ok: false,
      estado: ESTADO_SIN_PUBLICAR,
      motivo: mensajeFaltaPublicacion({
        pr: campos.pr,
        sello: campos.sello,
        motivo: `El PR ${campos.pr.url} aún no está mergeado.`,
      }),
    };
  }
  if (commitEnVivo === false) {
    return {
      ok: false,
      estado: ESTADO_SIN_PUBLICAR,
      motivo: mensajeFaltaPublicacion({
        pr: campos.pr,
        sello: campos.sello,
        motivo: `El commit del PR no está en la versión en vivo (${vivo || 'sello actual'}). Hay que publicar.`,
      }),
    };
  }
  if (prInfo && prInfo.merged === true && commitEnVivo === true && campos.sello && (!vivo || campos.sello === vivo)) {
    return { ok: true, estado: 'done', motivo: '', pr: campos.pr, sello: campos.sello };
  }
  // Faltan datos para verificar del todo: no se da por hecho.
  if (prInfo == null || commitEnVivo == null) {
    return {
      ok: false,
      estado: ESTADO_SIN_PUBLICAR,
      motivo: mensajeFaltaPublicacion({
        pr: campos.pr,
        sello: campos.sello,
        motivo: 'Se ha anotado el PR y el sello, pero aún no se ha podido comprobar que ese commit esté en la versión en vivo. Queda como terminado sin publicar hasta la comprobación.',
      }),
      pendienteVerificacion: true,
      pr: campos.pr,
      sello: campos.sello,
    };
  }
  return { ok: true, estado: 'done', motivo: '', pr: campos.pr, sello: campos.sello };
}

export function tocaArchivoProhibido(path) {
  const p = String(path || '').replace(/\\/g, '/').toLowerCase();
  if (p.includes('/kiosk/') || p.endsWith('/kiosk') || p.includes('player.html') && p.includes('kiosk')) return true;
  return RUTAS_PROHIBIDAS.some((f) => p === f || p.endsWith('/' + f));
}

export function prListoParaAuto({ isDraft, mergeable, ciOk, updatedAt, now, horas = HORAS_AUTO, diasMax = DIAS_AUTO_MAX, title = '', files = [] } = {}) {
  if (isDraft) return { ok: false, motivo: 'borrador' };
  if (String(mergeable || '').toUpperCase() !== 'MERGEABLE') return { ok: false, motivo: 'no mergeable' };
  if (ciOk === false) return { ok: false, motivo: 'CI en rojo o pendiente' };
  const t = String(title || '');
  if (/\b(wip|borrador|do not merge|no mergear|preview)\b/i.test(t)) return { ok: false, motivo: 'marcado como WIP o borrador' };
  const upd = updatedAt ? Date.parse(updatedAt) : NaN;
  const tnow = now || Date.now();
  if (!Number.isFinite(upd)) return { ok: false, motivo: 'sin fecha de actualización' };
  const horasPaso = (tnow - upd) / 3600000;
  if (horasPaso < horas) return { ok: false, motivo: `aún no lleva ${horas} h` };
  if (horasPaso > diasMax * 24) return { ok: false, motivo: `lleva más de ${diasMax} días (no se publica solo por si está abandonado)` };
  if ((files || []).some(tocaArchivoProhibido)) return { ok: false, motivo: 'toca un fichero que no se debe tocar (player, kiosk, estado.json o admira.exe)' };
  return { ok: true, motivo: '' };
}

export function itemAuditoria({ tipo, repo, titulo, detalle, url, estado, horas, auto } = {}) {
  return {
    tipo: String(tipo || ''),
    repo: String(repo || ''),
    titulo: sanearTexto(titulo, 160),
    detalle: sanearTexto(detalle, 400),
    url: parsePrUrl(url)?.url || (/^https:\/\/github\.com\//.test(String(url || '')) ? String(url) : ''),
    estado: String(estado || ''),
    horas: Number.isFinite(Number(horas)) ? Math.round(Number(horas) * 10) / 10 : null,
    auto: !!auto,
  };
}

export function resumenAuditoria({ sello, git, generado, items, aviso } = {}) {
  const list = Array.isArray(items) ? items.map((x) => itemAuditoria(x)) : [];
  const prs = list.filter((x) => x.tipo === 'pr').length;
  const ramas = list.filter((x) => x.tipo === 'rama').length;
  const encargos = list.filter((x) => x.tipo === 'encargo').length;
  const listos = list.filter((x) => x.auto).length;
  return {
    ok: true,
    sello: String(sello || ''),
    git: String(git || '').slice(0, 40),
    generado: generado || new Date().toISOString(),
    aviso: sanearTexto(aviso || '', 300),
    conteo: { total: list.length, prs, ramas, encargos, listos },
    items: list,
  };
}

export function etiquetaEncargo(id, ts) {
  const n = Number(id);
  if (!Number.isFinite(n) || n <= 0) return '';
  const d = ts ? new Date(Number(ts) > 1e12 ? Number(ts) : Number(ts) * 1000) : null;
  if (!d || Number.isNaN(d.getTime())) return '#' + n;
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `#${n}.${mm}.${dd}`;
}

function horasDesde(iso, now) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return null;
  return (now - t) / 3600000;
}

async function leerJson(fetchFn, url, headers = {}, timeoutMs = 10000) {
  if (typeof fetchFn !== 'function') return null;
  try {
    const r = await fetchFn(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeoutMs) });
    if (!r || !r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function ghPaginas(githubFetch, path, query = '') {
  const out = [];
  let url = `https://api.github.com${path}${query ? (path.includes('?') ? '&' : '?') + query : ''}`;
  url += (url.includes('?') ? '&' : '?') + 'per_page=100';
  for (let i = 0; i < 6 && url; i++) {
    const r = await githubFetch(url);
    if (!r || !r.ok) break;
    const body = await r.json();
    const arr = Array.isArray(body) ? body : (body.items || []);
    out.push(...arr);
    const link = (typeof r.headers?.get === 'function' && r.headers.get('link')) || '';
    const next = /<([^>]+)>;\s*rel="next"/.exec(link);
    url = next ? next[1] : '';
  }
  return out;
}

export async function comprobarPrYCommit({ githubFetch, pr, liveGit } = {}) {
  if (!pr || typeof githubFetch !== 'function') return { prInfo: null, commitEnVivo: null };
  const r = await githubFetch(`https://api.github.com/repos/${pr.owner}/${pr.repo}/pulls/${pr.number}`);
  if (!r || !r.ok) return { prInfo: null, commitEnVivo: null };
  const p = await r.json();
  const prInfo = {
    merged: !!p.merged,
    mergeCommitSha: p.merge_commit_sha || '',
    headSha: (p.head && p.head.sha) || '',
    state: p.state,
  };
  if (!liveGit || !prInfo.merged) return { prInfo, commitEnVivo: prInfo.merged ? null : false };
  const sha = prInfo.mergeCommitSha || prInfo.headSha;
  if (!sha) return { prInfo, commitEnVivo: null };
  const c = await githubFetch(`https://api.github.com/repos/${pr.owner}/${pr.repo}/compare/${liveGit}...${sha}`);
  if (!c || !c.ok) {
    // Si compare falla, mira si el vivo es descendiente: compare sha...live (ahead 0?).
    const c2 = await githubFetch(`https://api.github.com/repos/${pr.owner}/${pr.repo}/compare/${sha}...${liveGit}`);
    if (!c2 || !c2.ok) return { prInfo, commitEnVivo: null };
    const j = await c2.json();
    // Si el sello vivo está ahead o identical respecto al merge, el commit está incluido.
    return { prInfo, commitEnVivo: j.status === 'ahead' || j.status === 'identical' };
  }
  const j = await c.json();
  // compare live...sha: behind o identical ⇒ el commit ya está en live; ahead ⇒ no está.
  return { prInfo, commitEnVivo: j.status === 'behind' || j.status === 'identical' || (j.behind_by > 0 && j.ahead_by === 0) };
}

async function auditarRepo({ repo, nombre, versionUrl, autoPublicar, githubFetch, versionFetch, now, horas, ligero = true }) {
  const items = [];
  const vivo = versionUrl ? await leerJson(versionFetch || githubFetch, versionUrl) : null;
  const prs = await ghPaginas(githubFetch, `/repos/${repo}/pulls`, 'state=open&sort=updated&direction=desc');
  for (const p of prs) {
    const title = p.title || ('PR #' + p.number);
    let files = [];
    let checks = { ok: null };
    if (!ligero && autoPublicar) {
      const filesR = await githubFetch(`https://api.github.com/repos/${repo}/pulls/${p.number}/files?per_page=100`);
      files = (filesR && filesR.ok) ? (await filesR.json()).map((f) => f.filename) : [];
      checks = await ciDePr(githubFetch, repo, p.head && p.head.sha);
    }
    const h = horasDesde(p.updated_at, now);
    const auto = autoPublicar ? prListoParaAuto({
      isDraft: !!p.draft,
      mergeable: p.mergeable_state === 'clean' || p.mergeable === true ? 'MERGEABLE' : (p.mergeable_state || ''),
      ciOk: checks.ok,
      updatedAt: p.updated_at,
      now,
      horas,
      title,
      files,
    }) : { ok: false, motivo: 'este repo no se publica solo (solo se lista)' };
    const estado = p.draft ? 'borrador' : (auto.ok ? 'listo para publicar' : (auto.motivo || p.mergeable_state || 'abierto'));
    items.push(itemAuditoria({
      tipo: 'pr',
      repo: nombre || repo,
      titulo: `${repo.split('/')[1] || repo} #${p.number}: ${title}`,
      detalle: auto.ok ? `Mergeable, CI en verde y lleva ${h != null ? h.toFixed(1) : '?'} h sin moverse.` : (auto.motivo || 'Abierto.'),
      url: p.html_url,
      estado,
      horas: h,
      auto: auto.ok,
    }));
  }

  // Ramas recientes sin PR (se omite en modo ligero: en un Pages Function agotaría el tiempo).
  if (ligero) return { items, vivo };
  const ramas = await ghPaginas(githubFetch, `/repos/${repo}/branches`);
  const heads = new Set((prs || []).map((p) => p.head && p.head.ref).filter(Boolean));
  const corte = now - DIAS_RAMA * 24 * 3600000;
  for (const b of ramas) {
    const name = b.name || '';
    if (!name || name === 'main' || name === 'master' || name === 'gh-pages') continue;
    if (heads.has(name)) continue;
    const date = Date.parse(b.commit && b.commit.commit && (b.commit.commit.committer && b.commit.commit.committer.date || b.commit.commit.author && b.commit.commit.author.date) || b.commit && b.commit.committer && b.commit.committer.date || '');
    // branches API often lacks commit details; fetch one commit if needed
    let when = date;
    if (!Number.isFinite(when) && b.commit && b.commit.sha) {
      const cr = await githubFetch(`https://api.github.com/repos/${repo}/commits/${b.commit.sha}`);
      if (cr && cr.ok) {
        const cj = await cr.json();
        when = Date.parse(cj.commit && cj.commit.committer && cj.commit.committer.date || '');
      }
    }
    if (!Number.isFinite(when) || when < corte) continue;
    const cmp = await githubFetch(`https://api.github.com/repos/${repo}/compare/main...${encodeURIComponent(name)}`);
    let ahead = null;
    if (cmp && cmp.ok) {
      const cj = await cmp.json();
      ahead = cj.ahead_by;
      if (!ahead) continue;
    }
    const prsDeRama = await githubFetch(`https://api.github.com/repos/${repo}/pulls?state=all&head=${encodeURIComponent(repo.split('/')[0] + ':' + name)}&per_page=1`);
    let tienePr = false;
    if (prsDeRama && prsDeRama.ok) {
      const arr = await prsDeRama.json();
      tienePr = Array.isArray(arr) && arr.length > 0;
    }
    if (tienePr) continue;
    items.push(itemAuditoria({
      tipo: 'rama',
      repo: nombre || repo,
      titulo: `${repo.split('/')[1] || repo}: rama ${name} (${ahead != null ? ahead + ' commits por delante de main' : 'por delante de main'})`,
      detalle: 'No tiene PR. Lleva trabajo que aún no se ha propuesto para publicar.',
      url: `https://github.com/${repo}/tree/${encodeURIComponent(name)}`,
      estado: 'sin PR',
      horas: horasDesde(new Date(when).toISOString(), now),
      auto: false,
    }));
  }
  return { items, vivo };
}

async function ciDePr(githubFetch, repo, sha) {
  if (!sha) return { ok: null };
  const r = await githubFetch(`https://api.github.com/repos/${repo}/commits/${sha}/status`);
  let state = '';
  if (r && r.ok) {
    const j = await r.json();
    state = j.state || '';
    if (state === 'failure' || state === 'error') return { ok: false };
  }
  const c = await githubFetch(`https://api.github.com/repos/${repo}/commits/${sha}/check-runs?per_page=100`);
  if (c && c.ok) {
    const j = await c.json();
    const runs = j.check_runs || [];
    if (runs.some((x) => x.conclusion === 'failure' || x.conclusion === 'timed_out' || x.conclusion === 'cancelled')) return { ok: false };
    const pendientes = runs.filter((x) => x.status && x.status !== 'completed');
    if (pendientes.length) return { ok: null };
    if (runs.length && runs.every((x) => x.conclusion === 'success' || x.conclusion === 'neutral' || x.conclusion === 'skipped')) return { ok: true };
  }
  if (state === 'success') return { ok: true };
  if (state === 'pending') return { ok: null };
  // Sin checks: se considera verde (este repo a menudo no tiene CI).
  return { ok: true };
}

function notaDeEncargo(x) {
  return [x && x.note, x && x.respuesta, x && x.pr_url, x && x.url, x && x.sello, x && x.commit, x && x.verification, x && x.text].filter(Boolean).join(' ');
}

export async function auditarEncargos({ inboxFetch, live: liveDefecto, lives = null, now } = {}) {
  const items = [];
  if (typeof inboxFetch !== 'function') return items;
  const personas = ['Neo', 'Trinity', 'Morfeo', 'Oraculo', 'Smith', 'Niobe', 'Arquitecto', 'Jobs', 'Musk', 'Huang', 'Wozniak'];
  const visto = new Set();
  for (const persona of personas) {
    const d = await inboxFetch(persona);
    const lista = (d && (d.items || d.encargos)) || [];
    for (const raw of lista) {
      const id = Number(raw.id || raw.encargo);
      if (!id || visto.has(id)) continue;
      visto.add(id);
      const estado = String(raw.status || raw.estado || '');
      const texto = String(raw.text || raw.texto || '');
      const nota = notaDeEncargo(raw);
      const campos = camposCierre({
        nota,
        commit: raw.commit,
        url: raw.url,
        pr_url: raw.pr_url,
        sello: raw.sello,
        verificacion: raw.verification,
      });
      const publicable = esTrabajoPublicable({ texto, nota, commit: raw.commit, url: raw.url, pr_url: raw.pr_url, sello: raw.sello, project_id: raw.project_id || raw.proyecto_id, materialize_mission: raw.materialize_mission });
      // #8051: cada encargo se mira contra el /version.json de SU proyecto.
      const urlProyecto = lives ? versionUrlParaEncargo({ pr: campos.pr, texto, project_id: raw.project_id || raw.proyecto_id }) : null;
      const live = (lives && urlProyecto && lives[urlProyecto]) || liveDefecto;
      const sinPub = estado === ESTADO_SIN_PUBLICAR;
      const hechoSinSello = estado === 'done' && publicable;
      if (!sinPub && !hechoSinSello) continue;
      let enVivo = null;
      if (hechoSinSello && campos.pr && live && live.git) {
        // La comprobación fina la hace el llamador si pasa comprobarPrYCommit; aquí, sello distinto basta.
        const vivo = String(live.version || '');
        if (campos.sello && vivo && campos.sello === vivo) continue;
        if (!campos.pr && !campos.commit) enVivo = false;
      }
      if (hechoSinSello && campos.sello && live && live.version && campos.pr && (campos.sello === live.version || compararSellos(campos.sello, live.version) === -1)) {
        // Posible ok; se deja que el llamador verifique el commit. Si no hay verificación, se lista por precaución solo si falta sello.
        continue;
      }
      const etiqueta = raw.etiqueta || etiquetaEncargo(id, raw.ts || raw.when);
      const h = raw.done_at ? horasDesde(Number(raw.done_at) > 1e12 ? new Date(Number(raw.done_at)).toISOString() : new Date(Number(raw.done_at) * 1000).toISOString(), now) : horasDesde(raw.updated_at, now);
      items.push(itemAuditoria({
        tipo: 'encargo',
        repo: raw.target_persona || raw.persona || persona,
        titulo: `${etiqueta || ('#' + id)}: ${sanearTexto(texto, 120) || 'encargo'}`,
        detalle: sinPub
          ? (raw.note ? sanearTexto(raw.note, 240) : 'Terminado sin el sello vivo que incluye su PR.')
          : 'Marcado como hecho, pero no consta el PR mergeado en la versión en vivo.',
        url: (campos.pr && campos.pr.url) || '',
        estado: ESTADO_ES_SIN_PUBLICAR,
        horas: h,
        auto: false,
      }));
      if (enVivo) { /* keep lint quiet */ }
    }
  }
  return items;
}

/**
 * Auditoría completa. Inyecta fetch autenticados (GitHub y, opcional, bandeja).
 * githubFetch(url) debe devolver un Response (con headers.get('link') si hay páginas).
 */
export async function auditarSinPublicar({ githubFetch, versionFetch, inboxFetch, now, horas = HORAS_AUTO, ligero = true } = {}) {
  const t = now || Date.now();
  const items = [];
  let sello = '';
  let git = '';
  let aviso = '';
  const fetchV = versionFetch || githubFetch;
  const vivoLive = await leerJson(fetchV, 'https://www.admira.live/version.json');
  if (vivoLive) { sello = vivoLive.version || ''; git = vivoLive.git || vivoLive.gitFull || ''; }
  if (typeof githubFetch !== 'function') {
    aviso = 'Sin acceso a GitHub en este momento; se muestran solo encargos si hay bandeja.';
  } else {
    for (const r of REPOS_AUDITORIA) {
      try {
        const part = await auditarRepo({ ...r, githubFetch, versionFetch: fetchV, now: t, horas, ligero });
        items.push(...part.items);
      } catch (e) {
        aviso = (aviso ? aviso + ' ' : '') + `No se pudo leer ${r.repo}.`;
      }
    }
  }
  try {
    const lives = {};
    for (const r of REPOS_AUDITORIA) {
      lives[r.versionUrl] = r.versionUrl === 'https://www.admira.live/version.json' ? vivoLive : await leerJson(fetchV, r.versionUrl).catch(() => null);
    }
    const enc = await auditarEncargos({ inboxFetch, live: vivoLive, lives, now: t });
    items.push(...enc);
  } catch {
    aviso = (aviso ? aviso + ' ' : '') + 'No se pudieron leer los encargos.';
  }
  items.sort((a, b) => Number(!!b.auto) - Number(!!a.auto) || (b.horas || 0) - (a.horas || 0));
  return resumenAuditoria({ sello, git, generado: new Date(t).toISOString(), items, aviso });
}

export function textoInformeRutina(resumen) {
  const r = resumen || {};
  const c = r.conteo || {};
  const lineas = [];
  lineas.push(`Sin publicar (sello vivo ${r.sello || 'desconocido'}): ${c.total || 0} asunto(s) — ${c.prs || 0} PR abiertos, ${c.ramas || 0} ramas sin PR, ${c.encargos || 0} encargos terminados sin el sello vivo, ${c.listos || 0} listos para auto-publicar.`);
  for (const it of (r.items || []).slice(0, 20)) {
    lineas.push(`· ${it.titulo}${it.estado ? ' [' + it.estado + ']' : ''}${it.detalle ? ' — ' + it.detalle : ''}`);
  }
  if ((r.items || []).length > 20) lineas.push(`· … y ${r.items.length - 20} más.`);
  if (r.aviso) lineas.push(r.aviso);
  return lineas.join('\n');
}
