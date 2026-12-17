# Calendario de Win95: partes diarios del equipo de Silicio

Carlos (pt1586u, 13-dic-2026): el parte de cada noche se guarda en admira.live y se abre desde el
**Calendario** de Win95: doble clic en la hora de la barra de tareas, Inicio → Programas → Calendario, o
el enlace directo /windows95/?abrir=calendario (opcional &dia=AAAA-MM-DD).

Al elegir un día se ve su parte con indicadores (contadores, barras de encargos, visitas y tiempo de carga,
máquinas) y las tres mejoras a, b y c. Pulsar una mejora pide confirmación y la deja **elegida**; se puede
deshacer. Elegir solo marca: **no lanza agentes ni crea encargos**.

## Dónde se guarda

KV de admira.live (CONSUMOS_KV o RECORTE_KV, el mismo del panel «Día a día»):

| Clave | Contenido |
| --- | --- |
| win95:calendario:parte:v1:AAAA-MM-DD | el parte de ese día, normalizado, con su campo eleccion |
| win95:calendario:indice:v1 | lista ordenada de días con parte |

La elección también se refleja en el panel «Día a día» (documento consejo:objetivos-abc:v1, proyecto
dia-a-dia, campo elegida = { letra, fecha, para, titulo, por, actualizado }). Solo se refleja cuando el
parte elegido es el último guardado (sus a/b/c son las del panel). El globo de Carlos en la mesa pinta
«✓ elegida por Carlos» en esa letra hasta que el titular reescriba ese hueco.

## Escritura para la rutina nocturna

- **URL:** POST https://www.admira.live/api/win95/calendario/parte
- **Auth:** cabecera X-Council-Token (o Authorization: Bearer) con el token del Consejo, el mismo de
  POST /api/consejo/objetivos-abc. En la caja de Grok Bot está en ~/.config/admira/consumos-lecturas.token
  (en la bóveda, TOKEN_CONSEJO_SILICIO). No se imprime ni se pega en ningún sitio.
- **Cuerpo:** JSON del parte (abajo). Si ya hay parte ese día se sustituye, pero se conserva la mejora que
  Carlos hubiera elegido.
- **Respuesta:** { ok, fecha, nuevo, eleccionConservada, resumen: { kpis, agentes, webs, maquinas, mejoras }, dias }.
  Errores: 401 sin token o token malo, 400 JSON o fecha mal, 503 si el servidor no tiene token o almacén.
- **Comprobar:** GET https://www.admira.live/api/win95/calendario/parte?dia=AAAA-MM-DD con el mismo token.

Desde la caja:

    curl -sS -X POST https://www.admira.live/api/win95/calendario/parte \
      -H "Content-Type: application/json" \
      -H "X-Council-Token: $(tr -d '\n\r ' < ~/.config/admira/consumos-lecturas.token)" \
      --data @parte-AAAA-MM-DD.json

### JSON del parte

Todos los campos son opcionales salvo fecha (y al menos resumen, kpis, agentes, webs o mejoras).
Los tonos son bien, aviso, mal o normal. Una cifra que falta va como null y se pinta «sin dato».

    {
      "fecha": "2026-12-12",
      "titulo": "Parte del 12-dic",
      "resumen": "Día de poca operación: ...",
      "kpis": [ { "valor": "18", "etiqueta": "encargos nuevos", "detalle": "del #8205 al #8222" } ],
      "encargos": [ { "agente": "Trinity", "maquina": "MacStudio", "abiertos": 37, "bloqueados": 22, "detalle": "..." } ],
      "agentes": [ { "agente": "Jobs", "estado": "Cerró encargos", "tono": "bien", "texto": "Qué hizo ese día" } ],
      "parado": [ { "ref": "#8222", "titulo": "Player Android 1.2.1", "detalle": "...", "estado": "Bloqueado", "tono": "mal" } ],
      "webs": [ { "web": "admira.tv", "visitas": 165, "paginas": 167, "carga": 1.47, "nota": "El día anterior, 762 visitas" } ],
      "maquinas": [ { "nombre": "Mac mini", "estado": "En línea", "tono": "bien", "nota": "Morfeo, Oráculo..." } ],
      "entregado": [ "Lo que publicó Jobs ese día" ],
      "mejoras": {
        "para": "2026-12-13",
        "a": { "titulo": "Cerrar el player del Fold con la 1.2.2", "detalle": "...", "quien": "Woz con Trinity" },
        "b": { "titulo": "...", "detalle": "...", "quien": "Jobs" },
        "c": { "titulo": "...", "detalle": "...", "quien": "Woz" }
      },
      "enlace": "https://cursor.com/canvas/... (la página con gráficos, opcional)"
    }

Límites: hasta 8 contadores, 30 agentes, 20 webs, 30 máquinas; mejoras con título de 160 caracteres y
detalle de 280 (lo mismo que admite el panel «Día a día»). Parte completo, menos de 96 KB.

**Sin cifras de consumo ni de uso.** El servidor quita cualquier frase con porcentaje, o con tokens,
consumo, cuota, suscripción o uso junto a una cifra, y descarta los contadores de ese tipo. Mejor no
mandarlas.

## Lectura (con la sesión de admira.live)

- GET /api/win95/calendario?mes=AAAA-MM → { ok, mes, dias: [{ fecha, titulo, eleccion, kpi }], ultimo, total }
- GET /api/win95/calendario?dia=AAAA-MM-DD → { ok, fecha, parte, panel: { ultimo, elegida }, ultimo }
- POST /api/win95/calendario { accion: "elegir", fecha, letra } o { accion: "deshacer", fecha } — solo
  sesión de persona y mismo origen; devuelve { ok, eleccion, anterior, panel: { reflejado }, lanzado: false }.

## Columnas ajustables y «Misiones del día» (Carlos pt1587u, 13-dic-2026)

- Entre la columna izquierda (mes, leyenda y misiones) y el parte de la derecha hay un separador vertical
  de estilo Win95. Se arrastra con el ratón o con el dedo para hacer la columna izquierda más estrecha
  (mínimo 130 px) o más ancha (máximo 520 px, dejando siempre al menos 220 px al parte). El ancho se guarda
  en el navegador (localStorage, clave win95-calendario-ancho-izq). Doble clic en el separador vuelve al
  ancho normal (176 px). Con el separador enfocado, las flechas izquierda y derecha también lo mueven.
- En las tablas del parte («Qué hizo cada agente», «Lo que está parado», webs y máquinas) se puede arrastrar
  el borde derecho de cada cabecera para cambiar el ancho de esa columna; la de al lado se ajusta y la tabla
  sigue ocupando el ancho del parte, sin cortes. Se guarda en localStorage (win95-calendario-columnas).
  Doble clic en el borde devuelve la tabla a su ancho automático.
- Debajo de la leyenda («13 hoy») está «Misiones del día»: los encargos cerrados o entregados el día elegido.
  Cada línea lleva número, título corto, quién y la hora si se conoce. Al pulsar una línea, el parte de la
  derecha baja hasta ese encargo y lo marca. Si no hay ninguna: «Sin misiones registradas ese día».

### Campo opcional «misiones»

    "misiones": [
      { "numero": "#8208", "titulo": "Mejoras de AdmiraNeXT", "quien": "Lucas", "hora": "" },
      { "numero": "#8213 a #8221", "titulo": "Chat contestado", "quien": "Jobs", "hora": "14:44–21:06" },
      { "numero": "r565", "titulo": "Los 3 ficheros del consejero en cada idea", "quien": "Jobs", "hora": "" }
    ]

Hasta 60 misiones; titulo hasta 160 caracteres, numero hasta 24, quien hasta 60, hora hasta 24. También
vale una lista de textos. Si el parte no trae «misiones» (partes antiguos), el calendario las deduce del
propio parte: de lo que dice cada agente («Cerró #8207, …», «Niobe, que cerró #8203 y #8204 (…)»,
«contestados (#8213 a #8221, de 14:44 a 21:06)») y de «entregado». No se inventa nada: si el texto no da
título, pone «Encargo cerrado».

## Resúmenes por semana, mes y trimestre (Carlos pt1588u, 13-dic-2026)

Carlos pidió resúmenes «semanales, mensuales y cuatrimestrales» y nombró Q1, Q2 y Q3: son trimestres
naturales, y en la ventana se rotulan «Trimestre Q1» … «Trimestre Q4» (Q1 enero–marzo, Q2 abril–junio,
Q3 julio–septiembre, Q4 octubre–diciembre).

Arriba de la ventana hay cuatro pestañas: **Día**, **Semana**, **Mes** y **Trimestre**.

### Una sola fila de navegación (Carlos pt1589u, 13-dic-2026)

Para ganar espacio, la fila de pestañas de arriba y la fila de navegación se unen en una sola, de
izquierda a derecha: **◀** estrecha pegada al borde izquierdo, los modos **Día**, **Semana**, **Mes** y
**Trimestre** (Día es el de por defecto y el activo se ve pulsado), el título del periodo en el centro,
**Hoy** y **▶** estrecha pegada al borde derecho. Se quita el botón «Último parte», porque Hoy ya lleva
siempre al día de hoy. Las flechas avanzan o retroceden un día, una semana, un mes o un trimestre según
el modo activo. Si la ventana es estrecha, el título se acorta (por ejemplo «Q4 2026») y, si aún no
cabe, se recorta con puntos suspensivos.
- **Semana:** la rejilla añade a la izquierda el número de semana (semanas ISO, de lunes a domingo). Se
  pulsa el número o cualquier día de esa semana. Las flechas ◀ ▶ pasan a la semana anterior o siguiente.
- **Mes:** se pulsa el título del mes (subrayado de puntos). Las flechas cambian de mes, así que se puede
  ver marzo, junio o cualquier otro.
- **Trimestre:** la columna izquierda muestra el año con ◀ ▶ y los botones Trimestre Q1, Q2, Q3 y Q4.
- En la columna izquierda, «Misiones de la semana / del mes / del trimestre» lista las misiones del periodo;
  al pulsar una, el resumen de la derecha baja hasta ella.

### Qué muestra el resumen
Se calcula con reglas fijas sumando los partes diarios guardados del periodo. Sin IA y sin coste.
- Días con parte sobre días del periodo; encargos nuevos y cerrados (suma de los contadores de cada parte;
  «sin dato» si ningún parte los trae); número de misiones.
- Barras de misiones por día (semana), por semana (mes) o por mes (trimestre).
- Qué hizo cada agente: número de misiones y la lista, por autor.
- Todas las misiones del periodo, agrupadas por día (semana) o por semana (mes y trimestre), con el campo
  «misiones» o deducidas del parte si es antiguo.
- Mejoras propuestas en cada parte y cuál eligió Carlos.
- Webs: visitas sumadas y media por día con dato, solo con datos leídos; «sin dato» donde no los hay.
- Lo que seguía parado al final del periodo: la lista «parado» del último parte del periodo.
- **Historial de versiones y encargos del periodo**: publicaciones de admira.live (/releases.json, desde el
  21-nov-2026) y cambios guardados en el repositorio (/calendario-historial.json, desde el 21-mar-2026).
  Sirve para marzo, junio o los trimestres Q1 a Q3, que no tienen partes. Si no hay ni partes ni historial:
  «Sin partes guardados en este periodo».
- Sin cifras de consumo.

### De dónde salen los datos
Se usa un endpoint de lectura agregado, **GET /api/win95/calendario/resumen**, en vez de que el navegador
lea el índice y cada parte: un trimestre son hasta 92 días, y así el navegador hace una sola petición y el
servidor lee solo los partes del periodo (los días del índice que caen dentro). Misma protección que
/api/win95/calendario: sesión de admira.live o token del Consejo. Solo lectura.
- tipo=semana con dia=AAAA-MM-DD, o con semana=AAAA-Wss
- tipo=mes con mes=AAAA-MM
- tipo=trimestre con anio=AAAA y q=1, 2, 3 o 4

/calendario-historial.json lo genera deploy.sh en cada publicación con tools/calendario-historial.mjs a
partir del historial de git (sin fusiones). Quita correos, direcciones de red y cadenas que parezcan claves,
y las frases con cifras de consumo. No se guarda en el repositorio.


## Diario por horas (Carlos pt1592u, 13-dic-2026)

Cualquier día se puede abrir como un diario, hora a hora (00:00–23:59, hora de Madrid). Hoy y los días sin parte
solo muestran el diario; los días con parte llevan además una pestaña «Diario por horas» junto a «Parte del día».

- **Pantalla**: arriba los contadores del día (entradas, versiones, cambios, encargos abiertos·cerrados,
  decisiones de Carlos, primera y última hora), una barra por cada hora (en rojo la hora actual) que se pulsa para
  saltar a ella, y debajo la línea de tiempo con la hora exacta, qué pasó en español claro, quién y el enlace (PR).
  Hoy lleva «● en vivo» y se refresca sola cada 3 minutos. En la columna izquierda, «Diario del día» lista las entradas
  (si el parte tiene misiones, se siguen viendo las del parte). En la rejilla, los días con diario y sin parte llevan una
  marca de puntos verdes; los días con parte, la barra azul de siempre.
- **GET /api/win95/calendario/diario?dia=AAAA-MM-DD** (solo lectura; sesión de admira.live o token del Consejo;
  cabecera cache-control: private, max-age=60). Devuelve entradas { ts, hora, tipo, titulo, quien, ref, url, detalle,
  version }, horas[24], contadores, primera/ultima, fuentes y avisos. **GET /api/win95/calendario?mes=** añade
  actividad { fecha: nº de entradas } para marcar la rejilla.
- **Fuentes (todas reales y con hora; sin hora, no hay entrada)**:
  1. Versiones publicadas: /releases.json (hora de publicación y quién).
  2. Cambios de GitHub con hora de fusión: /calendario-cambios.json (lo genera deploy.sh con
     tools/calendario-cambios.mjs a partir de git, primer padre de main) + los PR recientes de la lib de PRs
     (consejo-prs-lib.mjs, 8 minutos de caché) para lo fusionado después de la última publicación.
  3. Encargos abiertos y cerrados de la bandeja pública de encargos (misma lectura que /api/consejo/comunicaciones,
     memoria de 60 s). Las conversaciones solo salen como «Conversación con X», sin contenido. La bandeja solo guarda
     los encargos más recientes de cada persona: de días muy antiguos no hay encargos.
  4. Mejoras que Carlos eligió en el Calendario (hora de la elección guardada).
  5. Misiones con hora del parte de ese día (si no repiten un encargo ya listado).
  **No entran**: el diario horario de los agentes (/diario, es solo vista previa), consumos y cifras de uso, y el
  contenido de las conversaciones.
- **Reglas fijas, sin IA de pago**: una publicación y su PR son UNA entrada (misma versión de git o mismo título); el
  mismo PR en git y en GitHub también; las conversaciones repetidas de una hora se agrupan; los títulos se pasan a una frase
  clara (se quitan «(Carlos pt…)» y «(#123)», «feat:» → «Novedad:», verbos ingleses de arranque → español, y un título que
  sigue en inglés se marca «Cambio técnico: …»). Todo pasa por el filtro de limpieza (sin correos, direcciones de red ni claves).

### Disposición del diario (Carlos pt1593u, 13-dic-2026)
La visión general por horas (contadores compactos, barra por hora y una fila por hora con actividad, más «Todo el día») va en la columna izquierda, bajo el mes, en «Diario del día».
La derecha muestra el detalle: la tabla de la hora elegida (cabecera «Diario por horas · día · 08:00–08:59 · en vivo») o todas las horas seguidas con «Todo el día».
Por defecto se enseña la hora actual si tiene actividad y, si no, la más reciente con actividad. En días con parte, pulsar una hora a la izquierda abre la pestaña del diario con esa hora.
El refresco en vivo conserva la hora elegida y el scroll.

### Ventanas, filtro Silicio / Carbono y fallos del diario (Carlos pt1594u, 13-dic-2026)

**Ventanas.** El escritorio `#desk` tenía `z-index: 2`, y eso crea una capa propia. Las ventanas del escritorio (como el Calendario) quedaban dentro de esa capa y nunca podían pasar por delante de las ventanas colgadas directamente de `#stage` (Admirito, Conversaciones, demos…), aunque su número de orden fuera mayor. Ahora `#desk` no tiene z-index propio (`auto`), también en el tema Matrix, así que todas las ventanas comparten un único orden de primer plano (el contador `Z`, desde 100). Al renumerar cuando el contador pasa de 4000, también se renumeran las ventanas de fuera de `#desk`. La barra de tareas (5000) y el menú Inicio (6000) siguen por encima.

**Filtro Silicio / Carbono.** A la derecha de «Diario del día · N» hay un selector con «Ambos» (por defecto), «Silicio» y «Carbono». Cada entrada lleva `clase` («silicio» o «carbono») y una marca pequeña S o C. El filtro recalcula los contadores, la barra por horas, la lista de horas y el detalle de la derecha con las mismas reglas. La elección se guarda en localStorage (`win95-calendario-filtro`) y se conserva al refrescar en vivo y al recargar.

Reglas fijas de clasificación (sin IA):
- Una mejora elegida en el Calendario la elige Carlos: **Carbono**.
- Un encargo es **Carbono** si lo escribió Carlos en persona: quien lo pidió es «Carlos» a secas, o viene del chat de admira.live (`chat/…`). Si lo escribió un agente, aunque diga «por orden de Carlos», es **Silicio**. Una conversación entre agentes también es Silicio.
- Versiones y cambios: si el autor lleva «bot» o «grok» («Carlos Silva (Grok Bot)»), lo hizo el asistente: **Silicio**, con la etiqueta «Grok Bot por Carlos» cuando el autor nombra a Carlos. Si el autor es «Carlos Silva» o «Carlos Silva Santin» a secas (por ejemplo, un PR que fusionó él), es **Carbono**. Cualquier otro autor (consejeros, bots, PortAventuraNeXT, DisneyGrokBot…) es **Silicio**.

**Fallos corregidos.**
- La caja «primera→última» salía cortada («00:04→14:0») porque cada celda ocupaba una columna estrecha con puntos suspensivos. Ahora ocupa dos columnas y se lee entera.
- El contador de «cambios» saltaba entre 4 y 23: solo contaba las entradas de tipo «cambio», y una versión publicada que no se había unido a su PR quedaba como «version» y no contaba. Ahora una versión publicada que no casa por sha ni por título se une al cambio sin versión más cercano (entre 1 minuto antes y 25 minutos después), y además toda versión publicada cuenta como cambio. Así cambios y versiones no dependen de que se lea GitHub.
- El tipo de las filas era «Publicada» o «Cambio» según si la versión se había unido. Ahora todo cambio o versión se muestra como «Cambio».

### Botón «Hoy» y proyectos trabajados (Carlos pt1595u, 13-dic-2026)

**«Hoy»** (el botón de arriba a la derecha, cuyo texto de ayuda es «Ir a hoy»): pase lo que pase, cambia a la vista Día, marca la pestaña «Día», selecciona hoy y enseña el diario de hoy en vivo con la hora por defecto. Vale desde Semana, Mes o Trimestre y desde otro mes o año. Antes, si estabas en Semana, Mes o Trimestre, «Hoy» se quedaba en esa vista y solo movía el periodo a hoy.

**Proyectos trabajados.** Cada entrada del diario lleva `proyectos` (uno o varios). En la izquierda, cada fila de hora dice «N entradas · M proyectos» y debajo van las etiquetas de los proyectos; «Todo el día · N entradas · M proyectos» y un contador «proyectos» en la cabecera dan el total del día. En la derecha, la cabecera de la hora lleva el número y las etiquetas, y cada entrada su etiqueta. El filtro Silicio / Carbono también recalcula los proyectos.

Reglas fijas, sin IA, en este orden:
1. **Título.** Si el título tiene prefijo («XpaceOS: …», «Mac 1984 · …», «Admirito: …») mandan los proyectos del prefijo, y del resto se suman los que nombra, salvo referencias de lugar («entre la bandeja de entrada e ICQGram» no cuenta ICQGram). Sin prefijo, se mira todo el título. Nombres: Calendario, Admirito, Mac 1984 (también «Mac pequeño» e «Ideas del Consejo»), ICQGram, Stock (también «Importador»), PortAventuraNeXT, admira.tv, admira.studio, admira.store, admira.app, admira.biz, admira.live, Winamp, Alsea, Napster, Netscape y Win95 (Win95, Windows 95, XpaceOS). «Win95» solo cuenta si es el proyecto: en «Win95 Calendario» o «Calendario de Win95» cuenta el Calendario; en «XpaceOS: … y Calendario» cuentan Win95 y Calendario.
2. **Si el título no dice nada:** el nombre de la rama y después los ficheros tocados. Para eso, `tools/calendario-cambios.mjs` guarda en calendario-cambios.json la rama y los ficheros de cada cambio (como mucho 40). Los ficheros `mac-idea*` y `win95-idea*` son Mac 1984, `*admirito*` Admirito, `win95-calendario*` Calendario, `*pedido*` Stock, etc. Si solo se toca `windows95/`, es Win95.
3. **Encargos y misiones:** el proyecto que nombra el encargo; si no, el consejero que lo tiene (Walt → PortAventuraNeXT). Si no hay nada, «Otros».
Si un cambio toca dos proyectos, cuentan los dos. Los proyectos distintos se cuentan una vez por hora y por día.

### Proyecto pulsado y columna izquierda compacta (Carlos pt1596u, 13-dic-2026)

Cada etiqueta de proyecto se puede pulsar: las de las filas por hora de la izquierda, las del encabezado de la hora en la derecha y las de cada entrada. Al pulsarla, la derecha muestra «Proyecto X · día»: todas las entradas de ese día de ese proyecto, de todas las horas, en orden cronológico, con la misma tabla y respetando el filtro Ambos / Silicio / Carbono. Lleva el contador «N entradas de todo el día», «◀ Volver a las HH:00» (vuelve a la hora que se estaba viendo) y «Todo el día». La etiqueta del proyecto abierto queda resaltada en azul. Funciona también en días pasados con diario, y la vista de proyecto se mantiene en el refresco en vivo. Pulsar una hora o «Todo el día» sale de la vista de proyecto.

Columna izquierda: la leyenda va en una sola línea con iconos pequeños («con parte», «con diario», «elegiste», «hoy», cada uno con su texto completo al pasar el ratón). Los contadores van en una fila densa con abreviaturas y texto completo al pasar el ratón: entr. (entradas), vers. (versiones), camb. (cambios), enc. (encargos abiertos · cerrados), dec. (decisiones), proy. (proyectos); la franja primera→última va en la misma fila si cabe. En el encabezado de la hora de la derecha, «HH:00 · N entradas · M proyectos» ya no se parte en varias líneas.

### Título sin fecha repetida y proyectos del día junto a «Todo el día» (Carlos pt1597u, 13-dic-2026)
La fecha ya está en la barra de navegación, así que el título del panel derecho ya no la repite: «Diario por horas · 15:00–15:59 ● en vivo», «Diario por horas · todo el día» y «Proyecto X».
Junto al botón «Todo el día» (debajo si no caben al lado) van las etiquetas pulsables de todos los proyectos trabajados ese día, cada una con su número de entradas, con el mismo estilo que las del desglose por horas. Al pulsar una se abre la vista de proyecto del día y la etiqueta activa queda resaltada. Siguen el filtro Ambos / Silicio / Carbono, se refrescan con el modo en vivo y salen también en días pasados y en la vista de proyecto.

### Bitácora: el Calendario como repositorio de trabajo (Carlos pt69u, 13-dic-2026)
Además de las fuentes automáticas, agentes y consejeros anotan en el Calendario lo que hacen (resumen, estado y siguiente paso) y cualquiera puede leer un «contexto para retomar». Ver [calendario-repositorio.md](calendario-repositorio.md).
