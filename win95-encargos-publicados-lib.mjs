import { itemDirecta } from './win95-misiones-directas-lib.mjs';

const REPO = 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame';
const RELEASES = [
  {
    pr: 739,
    asunto: 'Demo Zapatillas',
    publicado: '2026-12-03T10:20:58+01:00',
    version: 'v.03.12.2026.r467.10:20',
    sha: '4d04e609061ccc96c1b8ffe0e5c43a94369962ad',
  },
  {
    pr: 740,
    asunto: 'Selección múltiple por arrastre en Win95',
    publicado: '2026-12-03T10:41:48+01:00',
    version: 'v.03.12.2026.r468.10:41',
    sha: '31e693cbcae0ee43f848d48c8c4ddf965df1919c',
  },
];

export function encargosPublicados() {
  return RELEASES.map(({ pr, asunto, publicado, version, sha }) => itemDirecta({
    id: 'dir-publicado-' + pr,
    agente: 'Oráculo',
    maquina: 'AdmiraNeXT01',
    de: 'Jony / Arquitecto',
    origen: 'Histórico de publicación',
    encargo: asunto,
    estado: 'terminado',
    resultado: `${REPO}/pull/${pr}\nPublicado por GrokBot en AdmiraNeXT01 · ${version} · ${sha.slice(0, 12)}`,
  }, { ahora: Date.parse(publicado) }));
}

export function enlacesPREncargo(cuerpo) {
  const patron = /https:\/\/github\.com\/csilvasantin\/32\.-ConsejoAdmiraNextGame\/pull\/([1-9]\d*)(?![\w/])/gi;
  return [...new Set(String(cuerpo || '').match(patron) || [])];
}
