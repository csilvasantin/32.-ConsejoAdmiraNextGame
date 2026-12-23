import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  CARLOSSILVA_INFO_URL,
  CARLOSSILVA_DIARIO_URL,
  CARLOSSILVA_MEMORIAS_URL,
  sanearTextoCarlossilva,
  extraerPortadaCarlossilva,
  extraerEntradasDiario,
  esRespuestaCloudflareAccess,
  formatearContextoCarlossilva,
  leerCarlossilvaInfo,
  limpiarCacheCarlossilvaInfo,
} from './carlos-silva-info-lib.mjs';
import { systemPrompt, construirMensajes } from './consejo-ask-lib.mjs';
import { DOSSIER_CARLOS_SILVA } from './consejo-contexto-lib.mjs';
import { fichaDe } from './consejo-sillas-lib.mjs';
import { onRequestGet } from './functions/api/council/carlos-silva-info.js';

const MOCK_HOME_HTML = `<!doctype html>
<html lang="es">
  <head>
    <title>Carlos Silva | Diario y libro</title>
    <meta name="description" content="Pagina personal de Carlos Silva: un portal vivo para conectar diario, libro y universo creativo en www.carlossilva.info." />
  </head>
  <body>
    <nav id="family-navigation"><a href="/intranet/">Entrar en la zona protegida</a></nav>
  </body>
</html>`;

const MOCK_DIARIO_HTML = `<!doctype html>
<html><head><title>Diario</title></head><body><script>
const entries = [
  {
    date: "2026-09-03",
    title: "3 de septiembre de 2026",
    member: "Carlos Silva",
    author: "Codex",
    sections: [
      {
        heading: "Que se hizo",
        items: [
          "Revision de arquitectura en /Users/csilvasantin/Claude/diario/ y correo csilva@admira.com con IP 192.168.1.50 y token sk-secret123456.",
          "Segundo hito verificado."
        ]
      }
    ]
  },
  {
    date: "2026-09-02",
    title: "2 de septiembre de 2026",
    member: "Carlos Silva",
    author: "Claude",
    sections: [
      {
        heading: "Avances",
        items: ["Publicacion de mejoras del portal personal."]
      }
    ]
  }
];
</script></body></html>`;

const MOCK_CF_ACCESS_HTML = `<!DOCTYPE html><html><head><title>Sign in ・ Cloudflare Access</title></head><body>Login</body></html>`;

test('sanearTextoCarlossilva elimina HTML, correos, IPs, rutas locales y tokens', () => {
  const out = sanearTextoCarlossilva('<b>Hola</b> csilva@admira.com 10.0.0.1 /Users/csilvasantin/privado sk-abc123456');
  assert.doesNotMatch(out, /<b>|csilva@admira\.com|10\.0\.0\.1|\/Users\/csilvasantin|sk-abc123456/);
  assert.match(out, /Hola/);
});

test('extraerPortadaCarlossilva extrae titulo, descripcion y enlace a /intranet/', () => {
  const p = extraerPortadaCarlossilva(MOCK_HOME_HTML);
  assert.equal(p.titulo, 'Carlos Silva | Diario y libro');
  assert.match(p.descripcion, /portal vivo para conectar diario, libro/i);
  assert.equal(p.tiene_zona_protegida, true);
});

test('extraerEntradasDiario parsea entradas fechadas reales y sanea datos sensibles', () => {
  const entradas = extraerEntradasDiario(MOCK_DIARIO_HTML, 5);
  assert.equal(entradas.length, 2);
  assert.equal(entradas[0].fecha, '2026-09-03');
  assert.equal(entradas[0].titulo, '3 de septiembre de 2026');
  assert.equal(entradas[0].autor, 'Codex');
  assert.deepEqual(entradas[0].secciones, ['Que se hizo']);
  assert.doesNotMatch(entradas[0].resumen, /csilva@admira\.com|192\.168\.1\.50|\/Users\/csilvasantin|sk-secret123456/);
  assert.equal(entradas[1].fecha, '2026-09-02');
});

test('esRespuestaCloudflareAccess distingue login de Cloudflare Access de pagina normal', () => {
  assert.equal(esRespuestaCloudflareAccess({ status: 200, url: 'https://x.cloudflareaccess.com/cdn-cgi/access/login' }, MOCK_CF_ACCESS_HTML), true);
  assert.equal(esRespuestaCloudflareAccess({ status: 401, url: CARLOSSILVA_MEMORIAS_URL }, ''), true);
  assert.equal(esRespuestaCloudflareAccess({ status: 200, url: CARLOSSILVA_INFO_URL }, MOCK_HOME_HTML), false);
});

test('leerCarlossilvaInfo lee portada + diario publico, detecta zona protegida y usa cache', async () => {
  limpiarCacheCarlossilvaInfo();
  let calls = 0;
  const fakeFetch = async (url) => {
    calls++;
    if (url === CARLOSSILVA_INFO_URL) {
      return { ok: true, status: 200, url, text: async () => MOCK_HOME_HTML };
    }
    if (url === CARLOSSILVA_DIARIO_URL) {
      return { ok: true, status: 200, url, text: async () => MOCK_DIARIO_HTML };
    }
    if (url === CARLOSSILVA_MEMORIAS_URL) {
      return { ok: true, status: 200, url: 'https://fragrant-snowflake-5695.cloudflareaccess.com/cdn-cgi/access/login/www.carlossilva.info', text: async () => MOCK_CF_ACCESS_HTML };
    }
    return { ok: false, status: 404, url, text: async () => '' };
  };

  const info1 = await leerCarlossilvaInfo({}, { fetcher: fakeFetch });
  assert.equal(info1.ok, true);
  assert.equal(info1.portada.titulo, 'Carlos Silva | Diario y libro');
  assert.equal(info1.diario.ok, true);
  assert.equal(info1.diario.total_entradas, 2);
  assert.equal(info1.zona_protegida.estado, 'protegida_cloudflare_access');
  assert.equal(info1.zona_protegida.requiere_login, true);
  assert.match(info1.texto_prompt, /FUENTE PERSONAL OFICIAL DE CARLOS SILVA/);
  assert.match(info1.texto_prompt, /Cloudflare Access/);
  assert.equal(calls, 3);

  // Segunda llamada debe devolver cache sin volver a pedir a la red
  const info2 = await leerCarlossilvaInfo({}, { fetcher: fakeFetch });
  assert.equal(info2.actualizado_en, info1.actualizado_en);
  assert.equal(calls, 3);
});

test('leerCarlossilvaInfo degrada limpiamente si carlossilva.info falla o tarda sin inventar datos', async () => {
  limpiarCacheCarlossilvaInfo();
  const failingFetch = async () => { throw new Error('network timeout'); };
  const info = await leerCarlossilvaInfo({}, { fetcher: failingFetch, force: true });
  assert.equal(info.ok, false);
  assert.equal(info.diario.total_entradas, 0);
  assert.match(info.texto_prompt, /no ha respondido en esta consulta/i);
  assert.match(info.error, /no respondió a tiempo/i);
});

test('systemPrompt y construirMensajes inyectan carlossilva.info SOLO para Carlos Silva', () => {
  const ctx = formatearContextoCarlossilva({
    ok: true,
    portada: extraerPortadaCarlossilva(MOCK_HOME_HTML),
    diario: { ok: true, total_entradas: 2, entradas: extraerEntradasDiario(MOCK_DIARIO_HTML, 5) },
    zona_protegida: { estado: 'protegida_cloudflare_access', requiere_login: true },
  });

  const fichaCarlos = fichaDe('CXO', 'coetaneos');
  const promptCarlos = systemPrompt(fichaCarlos, { contextoCarlossilva: ctx });
  assert.match(promptCarlos, /DOSSIER DE IDENTIDAD — CARLOS SILVA SANTIN/);
  assert.match(promptCarlos, /https:\/\/www\.carlossilva\.info/);
  assert.match(promptCarlos, /FUENTE PERSONAL OFICIAL DE CARLOS SILVA/);
  assert.match(promptCarlos, /2026-09-03/);

  const fichaMira = fichaDe('COO', 'coetaneos');
  const promptMira = systemPrompt(fichaMira, { contextoCarlossilva: ctx });
  assert.doesNotMatch(promptMira, /FUENTE PERSONAL OFICIAL DE CARLOS SILVA/);

  const built = construirMensajes(fichaCarlos, '¿Qué hay en tu diario?', '', { contextoCarlossilva: ctx });
  assert.match(built.system, /FUENTE PERSONAL OFICIAL DE CARLOS SILVA/);
  assert.match(DOSSIER_CARLOS_SILVA, /https:\/\/www\.carlossilva\.info/);
});

test('endpoint /api/council/carlos-silva-info exige autenticacion (401 sin token)', async () => {
  const req = new Request('https://www.admira.live/api/council/carlos-silva-info');
  const res = await onRequestGet({ request: req, env: {} });
  assert.equal(res.status, 401);
});

test('frontend conecta visiblemente carlossilva.info en consejero.html y app.flt-100529.js con voz masculina', () => {
  const consejeroHtml = fs.readFileSync('consejero.html', 'utf8');
  assert.match(consejeroHtml, /https:\/\/www\.carlossilva\.info\//);
  assert.match(consejeroHtml, /id="fuentePersonal"/);
  assert.match(consejeroHtml, /\/api\/council\/carlos-silva-info/);
  assert.match(consejeroHtml, /Diario público/);
  assert.match(consejeroHtml, /Memorias/);

  const appJs = fs.readFileSync('app.flt-100529.js', 'utf8');
  assert.match(appJs, /persona:\s*"Carlos Silva"[^\n]*web:\s*"https:\/\/www\.carlossilva\.info\/"/);
  assert.match(appJs, /🌐 carlossilva\.info →/);

  const vocesJs = fs.readFileSync('consejeros-voces.js', 'utf8');
  assert.match(vocesJs, /persona:\s*"Carlos Silva"[^\n]*genero:\s*"m"/);
});
