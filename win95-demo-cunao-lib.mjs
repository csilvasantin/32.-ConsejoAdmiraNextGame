/**
 * Demo «Cuñao · Música de los 80» (Carlos, 27-dic-2026): un atajo que lanza un vídeo en el Admira Media Player en la mitad
 * izquierda y pone a Cuñao en la derecha, para enseñar cómo funciona: ecualizador real, canción identificada por su
 * letra y «¿Sabías que…?» de lo que suena. No simula nada: es la escucha de siempre.
 */
export const DEMO_CUNAO = Object.freeze({
  id: 'cunao-80s',
  action: 'demo-cunao',
  // «Iconic 80s Teen Movie Soundtracks with Videos». Pesa ~1 GB: se usa la dirección que sirve por trozos (206).
  stockId: '1798392764409-4aifdo',
  url: 'https://api.admira.store/stock/asset/1798392764409-4aifdo',
  titulo: 'Iconic 80s Teen Movie Soundtracks with Videos',
  inicio: 32, // «Don't You» empieza sin letra: desde aquí hay voz y Cuñao la reconoce en la primera escucha
});

/** Espera a que «lee» devuelva algo. null si no llega a tiempo. */
export async function esperarA(lee, maxMs = 12000, cadaMs = 120) {
  const fin = Date.now() + maxMs;
  for (;;) {
    const v = lee();
    if (v) return v;
    if (Date.now() >= fin) return null;
    await new Promise((r) => setTimeout(r, cadaMs));
  }
}

/**
 * env: { reproducir(demo), abrirMusicologo(), ventana(sel), snap(), mus(), cunao(), avisar(texto) }
 * El vídeo arranca primero y en el mismo clic: así el navegador deja que suene.
 */
export async function lanzarDemoCunao(env, demo = DEMO_CUNAO) {
  if (!env.reproducir(demo)) { env.avisar('No se pudo abrir el vídeo en el Admira Media Player.'); return false; }
  const snap = env.snap();
  const mitad = (sel, i) => { const w = env.ventana(sel); return !!(w && snap && snap.ajustar(w, 'mitades', i)); };
  mitad('#mpw', 0);
  env.abrirMusicologo(); // es quien escucha; queda abierto detrás de las dos mitades
  const listos = await esperarA(() => env.ventana('#asistMusicologo') && env.mus() && env.cunao());
  if (!listos) { env.avisar('El Musicólogo no ha respondido. Vuelve a lanzar la demo.'); return false; }
  const cunao = env.cunao();
  cunao.abrir();
  mitad('#mpw', 0);
  mitad('#cunaoWin', 1);
  void env.mus().activarFuente('mediaplayer', { forzarEscucha: true });
  return true;
}
