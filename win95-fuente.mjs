// #8052 (1-dic-2026): WinAmp y Media Player salieron de windows95/index.html a windows95/apps/.
// Los tests que leen el código del escritorio usan esta fuente: index.html + los módulos de apps,
// para que sigan encontrando las funciones tanto si están en el escritorio como en su módulo.
// Los módulos van primero: así indexOf('function X(){') encuentra la función de verdad y no el
// puente de una línea que index.html deja con el mismo nombre.
import { readFileSync } from 'node:fs';
export const WIN95_APPS = ['windows95/apps/winamp.js', 'windows95/apps/mediaplayer.js', 'windows95/apps/winamp.css', 'windows95/apps/mediaplayer.css'];
export function win95Fuente() {
  return [...WIN95_APPS, 'windows95/index.html']
    .map((p) => readFileSync(new URL('./' + p, import.meta.url), 'utf8'))
    .join('\n');
}
