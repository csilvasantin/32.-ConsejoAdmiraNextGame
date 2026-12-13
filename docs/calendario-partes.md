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
