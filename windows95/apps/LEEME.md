# windows95/apps — apps del escritorio Win95 en su propio archivo (#8052)

- `winamp.js` + `winamp.css`: WinAmp (AdmirAmp): reproductor, EQ, lista, visualizador, imán de ventanas, abrir/cerrar y lista.
- `mediaplayer.js` + `mediaplayer.css`: Admira Media Player.

Cómo funcionan: cada `.js` registra una fábrica en `window.Win95Apps`. `windows95/index.html` los carga antes de su
script principal y los instancia en el mismo punto del arranque donde vivía el código (`var __amp=…`, `var __mp=…`),
pasándoles lo que usan del escritorio y recibiendo lo que el escritorio usa de ellos (puentes de una línea con el mismo nombre).

Para cambiar algo del WinAmp o del Media Player, edita su módulo, no `index.html`.
- Una función nueva que solo usa el módulo: va en el módulo y ya está.
- Si el escritorio necesita llamarla: añádela al `return {…}` del final del módulo y deja en `index.html` su puente
  `function X(){ return __amp.X.apply(this,arguments); }` junto a los demás.
- Si el módulo necesita algo nuevo del escritorio: pásalo en el objeto de `__amp=(…)({…})` / `__mp=(…)({…})` y léelo arriba
  del módulo (`var X=__w95.X`). Si el escritorio lo reasigna, pásalo con `get X(){…}, set X(v){…}` y úsalo como `__w95.X`.
- Tests: lee el código con `win95Fuente()` de `win95-fuente.mjs` (módulos + index.html) en vez de solo `index.html`.
