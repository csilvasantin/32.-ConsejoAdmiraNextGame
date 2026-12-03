import { DEMOS } from './win95-demos-lib.mjs';

export function esDemoNetscape(url, origen) {
  try {
    const pagina = new URL(url, origen);
    if (!['http:', 'https:'].includes(pagina.protocol)) return false;
    return DEMOS.some(({ url: demo }) => {
      if (!demo) return false;
      const destino = new URL(demo, origen);
      return pagina.origin === destino.origin &&
        pagina.pathname.replace(/\/$/, '') === destino.pathname.replace(/\/$/, '');
    });
  } catch {
    return false;
  }
}

export function demoListaParaPantallaCompleta({ demo, online, dialing, loaded, iframeLoaded, loadId, activeLoadId }) {
  return Boolean(demo && online && !dialing && loaded && iframeLoaded && loadId === activeLoadId);
}
