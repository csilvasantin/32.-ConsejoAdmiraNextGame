/**
 * Orquestador Win95 de la demo Zapatillas (Documentos → Demo Zapatillas).
 * Un clic abre el panel Sincro Philips07 y Xtore. El kiosko dedicado
 * (ops/demo-zapatillas-kiosko.mjs) es lo que puede quitar el selector
 * de pestaña de Chrome, en un perfil local, nunca en el Chrome de cada día.
 */
export const DEMO_ID = 'xtore-segmentado';
export const ACTION = 'demo-zapatillas';
export const PANEL_ID = 'demozap';
export const PANEL_TITLE = 'Demo Zapatillas';
export const XTORE_URL = 'https://admira.tv/videoanalytics/xtore/';
export const IEU_URL = 'https://digitaltwin.ieu.ai/';
export const KIOSK_PROFILE_NAME = 'AdmiraNeXT-demo-zapatillas';
export const DEFAULT_TAB_TITLE = 'Puerta Cam';
export const FLAG_AUTO_TAB = '--auto-select-tab-capture-source-by-title';
export const COMANDO_KIOSKO = 'node ops/demo-zapatillas-kiosko.mjs';

/** En 02 y 04 el kiosko solo puede ir al DISPLAY1 (0,0), el monitor de pruebas. */
export const MAQUINAS_MONITOR_PRUEBAS = Object.freeze(['AdmiraNeXT02', 'AdmiraNeXT04']);
export const MONITOR_PRUEBAS = '\\\\.\\DISPLAY1';

export const HUECOS = Object.freeze([
  Object.freeze({ id: 'sincro', titulo: 'Panel Sincro Philips07', detalle: 'Se abre en esta misma Win95, con login.' }),
  Object.freeze({ id: 'xtore', titulo: 'Xtore y el player virtual', detalle: 'Se abre admira.tv/videoanalytics/xtore/. Hace falta tu sesión de Google en admira.tv.' }),
  Object.freeze({ id: 'ieu', titulo: 'Puerta Cam en IEU', detalle: 'El arranque automático de Store → Entrada → Puerta Cam está especificado y no está activado. El primer login en el perfil del kiosko lo tienes que hacer tú.' }),
  Object.freeze({ id: 'kiosko', titulo: 'Kiosko Chrome dedicado', detalle: 'Con --auto-select-tab-capture-source-by-title quita el selector de pestaña. Solo en un perfil local, nunca en tu Chrome habitual ni en el monitor 1 del 02 o del 04.' }),
  Object.freeze({ id: 'gesto', titulo: 'Un clic en Preparar demo', detalle: 'Aunque el kiosko elija la pestaña solo, getDisplayMedia sigue pidiendo un gesto en Xtore. Con el kiosko en marcha, ese clic ya no enseña el selector.' }),
  Object.freeze({ id: 'ojos', titulo: 'Ojos Remotos', detalle: 'El puente del 04 no arranca hasta que el token de máquina esté en su entorno. No se crean ni se leen secretos desde aquí.' }),
  Object.freeze({ id: 'telemetria', titulo: 'Qué emite la Philips07', detalle: 'signage/now sigue sin lastSeen ni ítem. El panel Sincro lo muestra como «sin dato».' }),
]);

const BANNED_FLAGS = [
  '--disable-component-update',
  '--disable-background-networking',
  '--hide-scrollbars',
  '--kiosk', // una sola URL a pantalla completa; aquí hacen falta dos pestañas (IEU + Xtore)
];

export function flagsProhibidos(args) {
  const list = Array.isArray(args) ? args : [];
  return BANNED_FLAGS.filter((f) => list.some((a) => String(a) === f || String(a).startsWith(f + '=')));
}

/**
 * Elige el monitor del kiosko. En AdmiraNeXT02 y 04 solo se admite DISPLAY1
 * (el de pruebas, en 0,0). Nunca el otro, que es el de Carlos.
 */
export function elegirMonitor(screens, machineName) {
  const lista = Array.isArray(screens) ? screens : [];
  const host = String(machineName || '');
  const restringido = MAQUINAS_MONITOR_PRUEBAS.some((n) => host.toLowerCase() === n.toLowerCase());
  if (restringido) {
    const pruebas = lista.find((s) => String(s.deviceName || '') === MONITOR_PRUEBAS);
    if (!pruebas) {
      return { ok: false, error: 'en el 02 y el 04 el kiosko solo puede ir al DISPLAY1 (monitor de pruebas) y no aparece' };
    }
    return { ok: true, screen: pruebas, restringido: true };
  }
  if (!lista.length) return { ok: false, error: 'no hay monitores' };
  const secundario = lista.find((s) => s.primary === false) || lista[0];
  return { ok: true, screen: secundario, restringido: false };
}

export function chromeKioskArgs({ profileDir, tabTitle, bounds, urls } = {}) {
  const profile = String(profileDir || '').trim();
  const title = String(tabTitle || DEFAULT_TAB_TITLE).trim() || DEFAULT_TAB_TITLE;
  const dest = Array.isArray(urls) && urls.length ? urls : [IEU_URL, XTORE_URL];
  if (!profile) throw new Error('hace falta un perfil dedicado');
  const args = [
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',
    `${FLAG_AUTO_TAB}=${title}`,
  ];
  if (bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y) && Number.isFinite(bounds.width) && Number.isFinite(bounds.height)) {
    args.push(`--window-position=${Math.round(bounds.x)},${Math.round(bounds.y)}`);
    args.push(`--window-size=${Math.round(bounds.width)},${Math.round(bounds.height)}`);
  }
  for (const u of dest) args.push(String(u));
  const mal = flagsProhibidos(args);
  if (mal.length) throw new Error('flags no permitidos: ' + mal.join(', '));
  return args;
}

export function comandoArranque({ titulo, dryRun } = {}) {
  const parts = [COMANDO_KIOSKO];
  if (titulo) parts.push('--titulo', JSON.stringify(String(titulo)));
  if (dryRun) parts.push('--dry-run');
  return parts.join(' ');
}
