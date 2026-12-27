/**
 * El Musicólogo · «Cuñao» (24-12-2026, Carlos: «el boton de cuñao (que es el tipico sabias que) en castellano sobre la
 * canción que esta sonando (video de 30 segundos en bucle…)»).
 *
 * Lógica pura (sin DOM) compartida por el endpoint /api/musicologo/cunao y la ventana de vídeo Cuñao:
 *   - estructura fija del reel: 30 segundos exactos en 4 escenas (0–7, 7–15, 15–23, 23–30);
 *   - base curada de datos reales y verificables de clásicos de los 80/90 y de Navidad (respaldo si Grok no responde);
 *   - prompt estricto para Grok (no inventar datos) y validación de su respuesta JSON;
 *   - dato genérico prudente cuando no hay nada curado ni Grok (nunca se inventan hechos concretos).
 */

export const DURACION_CUNAO = 30;
export const TRAMOS_CUNAO = Object.freeze([
  Object.freeze({ inicioSeg: 0, finSeg: 7, etiqueta: "¿SABÍAS QUE…?" }),
  Object.freeze({ inicioSeg: 7, finSeg: 15, etiqueta: "EL VIDEOCLIP" }),
  Object.freeze({ inicioSeg: 15, finSeg: 23, etiqueta: "LA LETRA" }),
  Object.freeze({ inicioSeg: 23, finSeg: 30, etiqueta: "DATO DE CUÑAO" }),
]);
export const TEMAS_CUNAO = Object.freeze(["videoclip", "letra", "grupo"]);
export const PREFIJO_KV_CUNAO = "musicologo:cunao:v1:";

export function normalizarTexto(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(feat|ft|featuring)\b.*$/g, " ")
    .replace(/\((?:official|oficial|video|vídeo|music|lyric|lyrics|hd|4k|remaster(?:ed)?|audio|visuali[sz]er)[^)]*\)/g, " ")
    .replace(/\[(?:official|oficial|video|vídeo|music|lyric|lyrics|hd|4k|remaster(?:ed)?|audio|visuali[sz]er)[^\]]*\]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function claveCancionCunao(titulo, artista) {
  const t = normalizarTexto(titulo);
  const a = normalizarTexto(artista).replace(/^the /, "");
  return (a ? a + "--" : "") + t;
}

/** Quita de un título de vídeo lo que no es el nombre de la canción. */
export function limpiarTituloCancion(titulo) {
  return String(titulo || "")
    .replace(/\((?:official|oficial)[^)]*\)/gi, "")
    .replace(/\[(?:official|oficial)[^\]]*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function dato(id, tema, titular, escenas, resumenVoz) {
  return {
    id,
    tema,
    titular,
    escenas: TRAMOS_CUNAO.map((t, i) => ({ inicioSeg: t.inicioSeg, finSeg: t.finSeg, etiqueta: escenas[i][0] || t.etiqueta, texto: escenas[i][1] })),
    resumenVoz,
  };
}

/**
 * Base curada: cada dato es real y comprobable (fechas de publicación, autores, directores, localizaciones, posiciones
 * en listas). Varios datos por canción para que «Otro dato» pueda cambiar de curiosidad sin repetir.
 */
export const CURIOSIDADES_CURADAS = [
  {
    claves: ["wham -- last christmas", "last christmas", "wham -- last christmas official video"],
    artista: "wham", titulo: "last christmas",
    datos: [
      dato("lc-1", "videoclip", "¿Sabías que «Last Christmas» se rodó en los Alpes suizos?", [
        ["¿SABÍAS QUE…?", "El videoclip de «Last Christmas» se rodó en Saas-Fee, un pueblo de los Alpes suizos, en 1984."],
        ["EL VIDEOCLIP", "Wham! viajó hasta allí para grabar las escenas de nieve, el refugio de montaña y el paseo en trineo que todos recordamos."],
        ["EL GRUPO", "George Michael escribió y produjo la canción, y fue número 2 en el Reino Unido en la Navidad de 1984."],
        ["DATO DE CUÑAO", "Y lo mejor: ¡tardó 36 años en llegar al número 1 británico! Lo consiguió por fin en enero de 2021."],
      ], "¿Sabías que el videoclip de «Last Christmas», de Wham!, se rodó en Saas-Fee, en los Alpes suizos? La canción, escrita y producida por George Michael, fue número 2 en el Reino Unido en la Navidad de 1984 y no llegó al número 1 hasta enero de 2021, ¡36 años después!"),
      dato("lc-2", "grupo", "¿Sabías que «Last Christmas» se publicó junto a otra canción?", [
        ["¿SABÍAS QUE…?", "«Last Christmas» salió en diciembre de 1984 como sencillo de doble cara A, compartiendo single con «Everything She Wants»."],
        ["LA LISTA", "Esa Navidad se quedó en el número 2 del Reino Unido, justo por detrás de «Do They Know It's Christmas?» de Band Aid."],
        ["EL GRUPO", "Wham! lo formaban George Michael y Andrew Ridgeley, y el dúo se separó en 1986 tras su gira de despedida."],
        ["DATO DE CUÑAO", "Así que ya puedes soltarlo en la cena de Nochebuena: el villancico pop más famoso de los 80 nunca fue número 1… hasta 2021."],
      ], "¿Sabías que «Last Christmas» salió en 1984 como sencillo de doble cara A junto a «Everything She Wants»? Esa Navidad fue número 2 en el Reino Unido, por detrás de Band Aid, y no alcanzó el número 1 hasta 2021."),
    ],
  },
  {
    claves: ["mariah carey -- all i want for christmas is you", "all i want for christmas is you"],
    artista: "mariah carey", titulo: "all i want for christmas is you",
    datos: [
      dato("aw-1", "grupo", "¿Sabías que Mariah grabó su villancico en pleno verano?", [
        ["¿SABÍAS QUE…?", "Mariah Carey grabó «All I Want for Christmas Is You» en agosto de 1993, con el calor del verano."],
        ["LA CANCIÓN", "La compuso junto a Walter Afanasieff y la publicó en octubre de 1994 dentro de su álbum «Merry Christmas»."],
        ["EL ESTILO", "Suena a los grupos femeninos de los años 60, con campanillas, y Mariah toca el piano en la grabación."],
        ["DATO DE CUÑAO", "Con los años se ha convertido en uno de los villancicos más escuchados del mundo. ¡Y nació en agosto!"],
      ], "¿Sabías que Mariah Carey grabó «All I Want for Christmas Is You» en agosto de 1993? La compuso con Walter Afanasieff y la publicó en 1994 en su álbum «Merry Christmas»."),
    ],
  },
  {
    claves: ["backstreet boys -- everybody", "backstreet boys -- everybody backstreet s back", "everybody backstreet s back"],
    artista: "backstreet boys", titulo: "everybody",
    datos: [
      dato("bsb-1", "videoclip", "¿Sabías que el vídeo de «Everybody» es una parodia de las pelis de terror?", [
        ["¿SABÍAS QUE…?", "El videoclip de «Everybody (Backstreet's Back)» convierte a los Backstreet Boys en monstruos de película de terror."],
        ["EL VIDEOCLIP", "Lo dirigió Joseph Kahn en 1997 y está ambientado en una mansión encantada llena de sustos de serie B."],
        ["EL GRUPO", "Aparecen como vampiro, hombre lobo, momia y otros personajes clásicos del cine de miedo, entre risas y bailes."],
        ["DATO DE CUÑAO", "Por eso el «¡Everybody!» del principio suena como el grito de una peli de terror de los 50."],
      ], "¿Sabías que el videoclip de «Everybody (Backstreet's Back)» es una parodia de las películas de terror? Lo dirigió Joseph Kahn en 1997 y los Backstreet Boys aparecen como monstruos clásicos en una mansión encantada."),
    ],
  },
  {
    claves: ["omd -- if you leave", "orchestral manoeuvres in the dark -- if you leave", "if you leave"],
    artista: "omd", titulo: "if you leave",
    datos: [
      dato("omd-1", "grupo", "¿Sabías que «If You Leave» se escribió a toda prisa para una película?", [
        ["¿SABÍAS QUE…?", "OMD compuso «If You Leave» para la película «Pretty in Pink», de 1986."],
        ["LA PELÍCULA", "El director, John Hughes, no quedó contento con la primera canción que el grupo había preparado y les pidió otra."],
        ["EL GRUPO", "Orchestral Manoeuvres in the Dark la escribió y grabó en muy poco tiempo, en menos de un par de días."],
        ["DATO DE CUÑAO", "Y acabó siendo uno de los mayores éxitos de OMD en Estados Unidos. ¡Las prisas a veces salen bien!"],
      ], "¿Sabías que OMD compuso «If You Leave» a toda prisa para la película «Pretty in Pink», de 1986, porque John Hughes rechazó su primera propuesta? Se convirtió en uno de sus mayores éxitos en Estados Unidos."),
    ],
  },
  {
    claves: ["madonna -- crazy for you", "crazy for you"],
    artista: "madonna", titulo: "crazy for you",
    datos: [
      dato("mad-1", "grupo", "¿Sabías que «Crazy for You» también nació para el cine?", [
        ["¿SABÍAS QUE…?", "«Crazy for You», de Madonna, se grabó para la banda sonora de la película «Vision Quest», de 1985."],
        ["LA CANCIÓN", "Es una balada escrita por John Bettis y Jon Lind, muy distinta de los temas bailables de sus primeros discos."],
        ["LAS LISTAS", "Llegó al número 1 de la lista Billboard Hot 100 en Estados Unidos en 1985."],
        ["DATO DE CUÑAO", "Fue su segundo número 1 en Estados Unidos, justo después de «Like a Virgin»."],
      ], "¿Sabías que «Crazy for You», de Madonna, se grabó para la banda sonora de «Vision Quest», de 1985? Es una balada que llegó al número 1 de Billboard en Estados Unidos, su segundo número 1 allí."),
    ],
  },
  {
    claves: ["public enemy -- fight the power", "fight the power"],
    artista: "public enemy", titulo: "fight the power",
    datos: [
      dato("pe-1", "videoclip", "¿Sabías que «Fight the Power» fue un encargo de Spike Lee?", [
        ["¿SABÍAS QUE…?", "Spike Lee encargó «Fight the Power» a Public Enemy para su película «Do the Right Thing», de 1989."],
        ["EL VIDEOCLIP", "El vídeo, dirigido por Spike Lee, se rodó en Brooklyn y muestra una marcha multitudinaria por las calles del barrio."],
        ["EL GRUPO", "Public Enemy mezcló samples, sirenas y consignas para crear uno de los himnos del hip hop político."],
        ["DATO DE CUÑAO", "La canción suena en los títulos de crédito iniciales de la película, con Rosie Pérez bailando."],
      ], "¿Sabías que Spike Lee encargó «Fight the Power» a Public Enemy para su película «Do the Right Thing», de 1989? El videoclip, dirigido por él mismo, se rodó en Brooklyn con una gran marcha por las calles."),
    ],
  },
  {
    claves: ["peter gabriel -- in your eyes", "in your eyes"],
    artista: "peter gabriel", titulo: "in your eyes",
    datos: [
      dato("pg-1", "letra", "¿Sabías que «In Your Eyes» tiene la escena del radiocasete más famosa del cine?", [
        ["¿SABÍAS QUE…?", "«In Your Eyes», de Peter Gabriel, es la canción que suena en la mítica escena del radiocasete de «Say Anything…» (1989)."],
        ["LA PELÍCULA", "John Cusack levanta el radiocasete bajo la ventana de Ione Skye para pedirle perdón con esta canción."],
        ["LA CANCIÓN", "Peter Gabriel la publicó en 1986 en su álbum «So», con la voz de Youssou N'Dour en los coros."],
        ["DATO DE CUÑAO", "Ojo al dato: esa escena no sale en el videoclip oficial de la canción, aunque mucha gente lo crea."],
      ], "¿Sabías que «In Your Eyes», de Peter Gabriel, suena en la famosa escena del radiocasete de «Say Anything…»? La canción es de 1986, del álbum «So», y cuenta con los coros de Youssou N'Dour."),
    ],
  },
  // 27-dic-2026: canciones de la demo «Cuñao · Música de los 80», contrastadas con Wikipedia (Grok situaba el vídeo de «Don't You»
  // en el instituto de la película y el de «The Power of Love» en el Café 80's). Los títulos comunes solo valen con su artista.
  {
    claves: ["simple minds--don t you forget about me", "don t you forget about me"],
    artista: "simple minds", titulo: "don t you forget about me",
    datos: [
      dato("sm-1", "grupo", "¿Sabías que Simple Minds no quería grabar «Don't You»?", [
        ["¿SABÍAS QUE…?", "Simple Minds rechazó al principio «Don't You (Forget About Me)»: solo querían grabar canciones suyas."],
        ["EL VIDEOCLIP", "Lo dirigió Daniel Kleinman y se rodó dentro de Knebworth House, una mansión inglesa."],
        ["LA CANCIÓN", "La escribieron Keith Forsey y Steve Schiff para la película «The Breakfast Club», de 1985."],
        ["DATO DE CUÑAO", "Antes dijeron que no Bryan Ferry y Billy Idol. ¡Y fue número 1 en Estados Unidos en mayo de 1985!"],
      ], "¿Sabías que Simple Minds no quería grabar «Don't You (Forget About Me)»? La escribieron Keith Forsey y Steve Schiff para «The Breakfast Club». Antes la rechazaron Bryan Ferry y Billy Idol, y acabó siendo número 1 en Estados Unidos en 1985."),
    ],
  },
  {
    claves: ["huey lewis and the news--the power of love", "huey lewis--the power of love"],
    artista: "huey lewis", titulo: "the power of love",
    datos: [
      dato("hl-1", "grupo", "¿Sabías que Huey Lewis sale en «Regreso al futuro»?", [
        ["¿SABÍAS QUE…?", "Huey Lewis aparece en «Regreso al futuro»: es el juez que le dice a la banda de Marty que toca demasiado alto."],
        ["EL VIDEOCLIP", "El grupo toca en un club y aparece Doc Brown, Christopher Lloyd, con su DeLorean."],
        ["LA CANCIÓN", "Lewis no quería escribir un tema llamado «Back to the Future», y Zemeckis le dejó hacer la canción que quisiera."],
        ["DATO DE CUÑAO", "Lo gracioso es que Marty estaba tocando «The Power of Love»: ¡Huey Lewis rechaza su propia canción!"],
      ], "¿Sabías que Huey Lewis sale en «Regreso al futuro»? Es el juez que echa a la banda de Marty por tocar demasiado alto, ¡y estaban tocando su propia canción, «The Power of Love»! Fue el primer número 1 del grupo en Estados Unidos."),
    ],
  },
  {
    claves: ["spandau ballet--true"],
    artista: "spandau ballet", titulo: "true",
    datos: [
      dato("sb-1", "letra", "¿Sabías que «True» es una declaración de amor en clave?", [
        ["¿SABÍAS QUE…?", "Gary Kemp escribió «True» por lo que sentía por Clare Grogan, la cantante de Altered Images."],
        ["LA LETRA", "Buscó frases en «Lolita», de Nabokov, el libro que ella le había regalado por su cumpleaños."],
        ["EL GUIÑO", "Lo de escuchar a Marvin toda la noche va por Marvin Gaye, a quien Kemp oía mucho entonces."],
        ["DATO DE CUÑAO", "Muy inglesa, sí, pero se grabó en las Bahamas. Y fue número 1 en el Reino Unido en 1983."],
      ], "¿Sabías que «True», de Spandau Ballet, es una declaración de amor? Gary Kemp la escribió por Clare Grogan, la cantante de Altered Images, con frases sacadas de «Lolita», el libro que ella le regaló. Se grabó en las Bahamas y fue número 1 en el Reino Unido en 1983."),
    ],
  },
  {
    claves: ["yello--oh yeah"],
    artista: "yello", titulo: "oh yeah",
    datos: [
      dato("ye-1", "letra", "¿Sabías que «Oh Yeah» casi no tiene letra a propósito?", [
        ["¿SABÍAS QUE…?", "Dieter Meier llevó letra para «Oh Yeah», pero Boris Blank le dijo que era demasiado complicada."],
        ["LA LETRA", "Meier protestó por tener que repetir «Oh yeah» todo el rato, y al final añadieron lo de la luna y el sol."],
        ["LA PELÍCULA", "Se hizo famosa en 1986 con «Todo en un día», la película de Ferris Bueller."],
        ["DATO DE CUÑAO", "¿Te suena de «Los Simpson»? ¡Claro! Es la música de Duffman."],
      ], "¿Sabías que «Oh Yeah», de Yello, casi no tiene letra a propósito? A Boris Blank le pareció complicada la que traía Dieter Meier. Se hizo famosa en 1986 con la película de Ferris Bueller, y es la música de Duffman en «Los Simpson»."),
    ],
  },
  {
    claves: ["kenny loggins--footloose", "footloose"],
    artista: "kenny loggins", titulo: "footloose",
    datos: [
      dato("kl-1", "videoclip", "¿Sabías que Kevin Bacon no bailaba «Footloose» en el almacén?", [
        ["¿SABÍAS QUE…?", "El videoclip de «Footloose» usa el baile de Kevin Bacon en el almacén, pero en la película esa escena lleva otra canción."],
        ["LAS LISTAS", "Pasó tres semanas en el número 1 de Estados Unidos en la primavera de 1984."],
        ["EL CANTANTE", "Fue el único número 1 de Kenny Loggins en la lista Billboard Hot 100."],
        ["DATO DE CUÑAO", "Desde 2018 la conserva la Biblioteca del Congreso de Estados Unidos por su importancia cultural."],
      ], "¿Sabías que en el videoclip de «Footloose» sale el baile de Kevin Bacon en el almacén, pero en la película esa escena lleva otra canción? Fue número 1 en Estados Unidos tres semanas en 1984, el único de Kenny Loggins."),
    ],
  },
];

function coincide(entrada, titulo, artista) {
  const t = normalizarTexto(limpiarTituloCancion(titulo));
  const a = normalizarTexto(artista).replace(/^the /, "");
  const clave = claveCancionCunao(titulo, artista);
  if (entrada.claves.includes(clave) || entrada.claves.includes(t)) return !a || !entrada.artista || a.includes(entrada.artista) || entrada.artista.includes(a) || entrada.claves.includes(t);
  // Título de vídeo «Artista - Canción» sin artista separado.
  if (!a && t.includes(entrada.titulo) && (!entrada.artista || t.includes(entrada.artista))) return true;
  return false;
}

export function curiosidadesCuradas(titulo, artista) {
  const e = CURIOSIDADES_CURADAS.find((x) => coincide(x, titulo, artista));
  return e ? e.datos.map((d) => ({ ...d, escenas: d.escenas.map((s) => ({ ...s })) })) : [];
}

/** Comprueba la estructura exacta: 4 escenas contiguas de 0 a 30 s con texto. */
export function estructuraValida(d) {
  if (!d || !Array.isArray(d.escenas) || d.escenas.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    const s = d.escenas[i], t = TRAMOS_CUNAO[i];
    if (!s || Number(s.inicioSeg) !== t.inicioSeg || Number(s.finSeg) !== t.finSeg) return false;
    if (!String(s.texto || "").trim()) return false;
  }
  return !!String(d.titular || "").trim();
}

const limpiar = (s, max) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

/** Normaliza la respuesta de Grok: acepta JSON o JSON dentro de un bloque de código; devuelve null si no vale. */
export function normalizarRespuestaGrok(texto) {
  let bruto = String(texto || "").trim();
  const m = bruto.match(/\{[\s\S]*\}/);
  if (m) bruto = m[0];
  let d;
  try { d = JSON.parse(bruto); } catch { return null; }
  if (!d || !Array.isArray(d.escenas) || d.escenas.length !== 4) return null;
  const tema = TEMAS_CUNAO.includes(String(d.tema || "").toLowerCase()) ? String(d.tema).toLowerCase() : "grupo";
  let titular = limpiar(d.titular, 140);
  if (!titular) return null;
  if (!/sab[ií]as que/i.test(titular)) titular = "¿Sabías que…? " + titular;
  const escenas = TRAMOS_CUNAO.map((t, i) => {
    const s = d.escenas[i] || {};
    return { inicioSeg: t.inicioSeg, finSeg: t.finSeg, etiqueta: limpiar(s.etiqueta, 28).toUpperCase() || t.etiqueta, texto: limpiar(s.texto, 260) };
  });
  if (escenas.some((s) => s.texto.length < 12)) return null;
  const todo = [titular, ...escenas.map((s) => s.texto)].join(" ");
  // Descarta respuestas que se cuelan en inglés o con marcas de duda.
  if (/\b(did you know|the song|music video|released in)\b/i.test(todo)) return null;
  const resumenVoz = limpiar(d.resumenVoz, 600) || [titular, ...escenas.slice(1).map((s) => s.texto)].join(" ");
  const salida = { tema, titular, escenas, resumenVoz };
  return estructuraValida(salida) ? salida : null;
}

export function promptCunao({ titulo, artista, evitar = [] }) {
  const sistema = [
    "Eres «el cuñao» musical de El Musicólogo: cuentas curiosidades reales, tipo «¿Sabías que…?», con chispa y cercanía.",
    "Escribe SIEMPRE en castellano de España (vosotros, ordenador, vale…), nunca en español de América.",
    "REGLA ESTRICTA: no inventes datos. Usa solo hechos ampliamente conocidos y verificables (año, autores, productores, director y lugar del videoclip, película para la que se hizo, posiciones en listas, anécdotas documentadas).",
    "Si no estás seguro de un dato concreto (cifras, fechas, nombres), no lo uses: cuenta algo más general pero cierto sobre el grupo, el estilo o la época.",
    "No cites letras completas; como mucho una expresión corta.",
    "Responde SOLO con un objeto JSON válido, sin texto alrededor, con esta forma:",
    '{"tema":"videoclip|letra|grupo","titular":"¿Sabías que…?","escenas":[{"etiqueta":"¿SABÍAS QUE…?","texto":"…"},{"etiqueta":"EL VIDEOCLIP","texto":"…"},{"etiqueta":"LA LETRA","texto":"…"},{"etiqueta":"DATO DE CUÑAO","texto":"…"}],"resumenVoz":"2 o 3 frases"}',
    "Son exactamente 4 escenas, pensadas para un vídeo de 30 segundos: escena 1 (0–7 s) el gancho «¿Sabías que…?», escenas 2 y 3 (7–15 s y 15–23 s) el desarrollo, escena 4 (23–30 s) el remate de cuñao.",
    "Cada texto: 1 o 2 frases claras, máximo 220 caracteres.",
  ].join("\n");
  const previos = (evitar || []).filter(Boolean).slice(-6);
  const usuario = "Canción: «" + limpiar(titulo, 160) + "»" + (artista ? " · Artista: " + limpiar(artista, 160) : "") + "."
    + (previos.length ? "\nNo repitas estas curiosidades ya contadas: " + previos.map((x) => "«" + limpiar(x, 140) + "»").join("; ") + ". Cuenta otra distinta." : "");
  return { sistema, usuario };
}

/** Dato prudente cuando no hay nada curado ni Grok: no afirma hechos concretos que puedan ser falsos. */
export function curiosidadGenerica(titulo, artista, indice = 0) {
  const nombre = (artista ? artista + " – " : "") + limpiarTituloCancion(titulo);
  const variantes = [
    dato("gen-1", "grupo", "¿Sabías que cada canción guarda su propia historia?", [
      ["¿SABÍAS QUE…?", "Detrás de «" + nombre + "» hay una historia de estudio, de videoclip y de grupo que merece la pena conocer."],
      ["EL VIDEOCLIP", "Fíjate en el vestuario, los decorados y la época: los videoclips cuentan casi tanto como la propia canción."],
      ["LA LETRA", "Escucha la letra con atención: muchas canciones esconden dedicatorias, guiños o historias personales."],
      ["DATO DE CUÑAO", "Todavía no tengo un dato verificado de esta canción, y prefiero no inventármelo. ¡Pulsa «Otro dato» más tarde!"],
    ], "¿Sabías que detrás de «" + nombre + "» hay una historia de estudio, de videoclip y de grupo? Todavía no tengo un dato verificado de esta canción y prefiero no inventármelo."),
  ];
  return variantes[Math.abs(indice) % variantes.length];
}

/** Elige un dato curado distinto de los que ya se han contado (por titular). */
export function elegirCurada(lista, evitar = [], semilla = 0) {
  if (!lista.length) return null;
  const ev = new Set((evitar || []).map((x) => normalizarTexto(x)));
  const nuevas = lista.filter((d) => !ev.has(normalizarTexto(d.titular)));
  const pool = nuevas.length ? nuevas : lista;
  return pool[Math.abs(semilla) % pool.length];
}

/** Índice de la escena que toca en el segundo t del bucle de 30 s. */
export function escenaEn(t) {
  const s = ((Number(t) || 0) % DURACION_CUNAO + DURACION_CUNAO) % DURACION_CUNAO;
  for (let i = 0; i < TRAMOS_CUNAO.length; i++) if (s < TRAMOS_CUNAO[i].finSeg) return i;
  return TRAMOS_CUNAO.length - 1;
}

export function formatearReloj(seg) {
  const s = Math.max(0, Math.min(DURACION_CUNAO, Math.floor(Number(seg) || 0)));
  return "00:" + String(s).padStart(2, "0");
}

// ---------- Cápsulas en Admira.Store (24-12-2026, Carlos: «los clips que generemos en modo cuñao … lo guardamos en la admira.store dentro de capsulas») ----------
export const STOCK_PUBLISH = "https://api.admira.store/stock/publish";
export const STOCK_INDEX_URL = "https://stock.admira.store/stock/index.json";
export const MOTOR_CAPSULA_CUNAO = "AdmiraNeXT · El Musicólogo · Cuñao";

const slug = (s) => normalizarTexto(s).replace(/\s+/g, "-").slice(0, 80);

/** Referencia estable para no duplicar: misma canción + mismo dato = misma cápsula. */
export function refCapsulaCunao(d) {
  const clave = claveCancionCunao(d.titulo, d.artista) || "cancion";
  const datoId = d.id || slug(d.titular);
  return "musicologo-cunao:" + slug(clave.replace(/--/g, "-")) + ":" + slug(datoId);
}

export function tituloCapsulaCunao(d) {
  return "¿Sabías que…? · " + (d.artista ? d.artista + " – " : "") + limpiarTituloCancion(d.titulo);
}

export function textoCapsulaCunao(d) {
  const nombre = (d.artista ? d.artista + " – " : "") + limpiarTituloCancion(d.titulo);
  const lineas = [tituloCapsulaCunao(d), "", d.titular, ""];
  (d.escenas || []).forEach((s, i) => {
    lineas.push((i + 1) + ". " + (s.etiqueta || TRAMOS_CUNAO[i].etiqueta) + " (" + s.inicioSeg + "–" + s.finSeg + " s)");
    lineas.push(s.texto);
    lineas.push("");
  });
  if (d.resumenVoz) lineas.push("Para contar en voz alta:", d.resumenVoz, "");
  lineas.push("Clip: vídeo de 30 segundos en bucle del modo Cuñao de El Musicólogo (admira.live/windows95), en castellano.");
  if (d.videoId) lineas.push("Videoclip: https://www.youtube.com/watch?v=" + d.videoId);
  lineas.push("Canción: " + nombre);
  if (d.fuente === "grok") lineas.push("Origen del dato: generado por IA, sin contrastar.");
  else if (d.fuente === "curada") lineas.push("Origen del dato: base verificada de El Musicólogo.");
  return lineas.join("\n");
}

function base64Utf8(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Cuerpo para POST api.admira.store/stock/publish con type "capsula" (el tipo «Cápsulas» del desplegable de Admira.Store). */
export function cuerpoCapsulaCunao(d) {
  const ref = refCapsulaCunao(d);
  const nombre = (d.artista ? d.artista + " – " : "") + limpiarTituloCancion(d.titulo);
  return {
    type: "capsula",
    motor: MOTOR_CAPSULA_CUNAO,
    mime: "text/plain; charset=utf-8",
    base64: base64Utf8(textoCapsulaCunao(d)),
    title: tituloCapsulaCunao(d),
    prompt: String(d.titular || "").slice(0, 300),
    comment: JSON.stringify({
      origen: "musicologo-cunao",
      cancion: nombre,
      titulo: limpiarTituloCancion(d.titulo),
      artista: d.artista || "",
      tema: d.tema,
      duracionSeg: DURACION_CUNAO,
      idioma: "es",
      bucle: true,
      escenas: d.escenas,
      resumenVoz: d.resumenVoz || "",
      videoId: d.videoId || "",
      clip: d.videoId ? "https://www.youtube.com/watch?v=" + d.videoId : "",
      fuente: d.fuente || "",
    }),
    tags: ["capsula", "cuñao", "cunao", "sabiasque", "sabias-que", "musicologo", "admiranext", "content-language:es", "duracion:30s", "bucle", "best"],
    quality: "best",
    category: "atraer",
    externalRef: ref,
  };
}

/** ¿Ya existe en el índice del Stock una cápsula con esta referencia (o el mismo título de Cuñao)? */
export function capsulaExistente(items, cuerpo) {
  const lista = Array.isArray(items) ? items : [];
  return lista.find((it) => it && it.type === "capsula" && (it.externalRef === cuerpo.externalRef
    || (it.motor === MOTOR_CAPSULA_CUNAO && it.title === cuerpo.title && String(it.prompt || "") === String(cuerpo.prompt || "")))) || null;
}
