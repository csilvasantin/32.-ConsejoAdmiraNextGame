/* VOCES DEL CONSEJO (Lasseter · CCO, 11-11-2026, misión de Carlos):
 * una voz propia y estable para cada uno de los 16 consejeros.
 *
 * Motor preferido (16-11-2026, Carlos: «utiliza las voces de GrokBot»):
 * Grok TTS (xAI) vía /api/consejo/tts, una voz distinta por consejero, en
 * español. Si el endpoint falla, se cae a la síntesis del navegador (Web Speech
 * API) sin bloquear la escena. NO se clona ni se imita la voz real de nadie.
 *
 * Motor de reserva: la síntesis de voz del propio navegador. Cada consejero
 * recibe una voz de serie distinta del sistema (macOS, Chrome, Edge, Windows,
 * Android…) más su tono y su ritmo.
 *
 * Orden de resolución de la voz de un consejero:
 *   1. personalización LOCAL de este navegador  (localStorage admira_voces_v1)
 *   2. personalización COMPARTIDA del equipo   (api.yokup.com /prefs/customize → customize.voices)
 *   3. CASTING de serie (abajo): lista de voces preferidas por nombre
 * Si no está la voz propia del consejero (ninguna de su lista preferida, ni una
 * personalización existente), NO se habla: nunca se usa la voz genérica del sistema.
 * 12-11-2026, Carlos: «no sigue hablando el sistema, solo consejeros». Al salir
 * de la página (pagehide / beforeunload / visibility hidden) se cancela la síntesis.
 *
 * Uso (script clásico, también importable desde node:test):
 *   AdmiraVoces.speak("Steve Jobs", "texto", { onstart, onend, onerror, onboundary })
 *   AdmiraVoces.preview("steve-jobs")        → frase de prueba con su voz
 *   AdmiraVoces.stop()
 *   AdmiraVoces.profile("Walt Disney")      → { voice, rate, pitch, lang, … }
 *   AdmiraVoces.portadaOn()                  → ¿locutar las respuestas en la portada?
 *
 * MODO DE VOZ «Real / Robot» (12-dic-2026, Carlos t35u/t36u), global y por consejero, recordado en este navegador:
 *   · Real  (por defecto) → voz Grok vía /api/consejo/tts con modo:"real" (el servidor usa el clon del consejero si
 *     tiene uno activo con consentimiento; si no, su voz de serie de Grok; si xAI falla, cae a la voz del navegador).
 *   · Robot → la voz del navegador (speechSynthesis), el robot de siempre, sin llamar al servidor.
 *   localStorage: admira_voz_modo (global) y admira_voz_modo_<slug> (por consejero; vacío = el global).
 *   AdmiraVoces.modoGlobal() · setModoGlobal(m) · modoPropio(p) · setModoDe(p, m|null) · modoDe(p) · motorDe(p)
 *   opts.modo en speak() fuerza el modo en esa locución. onstart(perfil, info): info = { motor:"grok"|"navegador", audio, duracionMs }.
 *
 * IDIOMA DE LOS CONSEJEROS «es / en» (12-dic-2026, Carlos t42u; el selector lo construye Jobs, aquí solo la voz):
 *   localStorage admira_idioma_consejeros = 'es' | 'en' (por defecto 'es'); al cambiar, window dispara
 *   CustomEvent('admira:idioma', { detail: { idioma } }). Para pruebas, ?lang=en|es en la URL manda sobre el ajuste.
 *   · Real  → se manda lang «en-US» / «es-ES» a /api/consejo/tts (Grok, o el clon de Carlos en el Mac Studio, en ambos idiomas).
 *   · Robot → voz del navegador en inglés (en-US antes que en-GB, del género del consejero) o en español (es-ES).
 *   opts.lang en speak() manda sobre el ajuste (p. ej. escena 0, que lleva su propio idioma).
 *   AdmiraVoces.idioma() · onIdioma(fn(idioma)) · IDIOMAS. El idioma se lee en cada locución: un cambio vale desde la siguiente.
 */
(function (root) {
  "use strict";

  var LS_KEY = "admira_voces_v1";
  var LS_PORTADA = "admira_voces_portada";
  var LS_MODO = "admira_voz_modo";   // + "_<slug>" por consejero
  var LS_IDIOMA = "admira_idioma_consejeros";   // 'es' | 'en' (por defecto 'es')
  var SHARED_URL = "https://api.yokup.com/prefs/customize";

  function slug(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  function plain(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  // ── CASTING DE SERIE ────────────────────────────────────────────────────────
  // prefer: fragmentos del NOMBRE de voz, en orden. Cubren macOS (Jorge, Mónica,
  // Eddy, Reed, Rocko, Grandpa, Shelley, Sandy, Flo, Juan, Paulina, Diego…),
  // Edge/Windows (Microsoft Álvaro/Elvira Online (Natural), Pablo, Helena, Laura…)
  // y Chrome (Google español). La parte de idioma se comprueba con «lang».
  var CASTING = [
    // ── Leyendas ──
    // Carlos, 18-12-2026 11:55 (t557u): la única mujer del Consejo es Mira; Jobs (hombre) habla SIEMPRE con voz masculina.
    // Se retira la voz femenina provisional del 12-11-2026. Nunca Eddy.
    { persona: "Steve Jobs", role: "CEO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 0.95, pitch: 1.05,
      prefer: ["Jorge", "Diego", "Alvaro", "Juan", "Pablo", "Gonzalo", "Tomas", "Rocko", "Grandpa", "Reed"],
      prioridad: 2,
      timbre: "Voz masculina (Jorge), como todos los consejeros salvo Mira.",
      frase: "Hola, soy Steve Jobs. Menos ruido y más foco: ¿qué vamos a crear hoy?" },
    { persona: "Steve Wozniak", role: "CTO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 1.06, pitch: 1.14,
      prefer: ["Pablo", "Juan", "Reed", "Alonso", "Gonzalo"],
      timbre: "Cálido y juguetón, un punto agudo; el ingeniero que se ríe construyendo.",
      frase: "¡Hola! Soy Woz. Si es elegante por dentro, lo demás llega solo. ¿Qué construimos?" },
    { persona: "Warren Buffett", role: "CFO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 0.86, pitch: 0.84,
      prefer: ["Lorenzo", "Jorge", "Diego", "Grandpa"],
      timbre: "Mayor, pausado y campechano; grave y con paciencia.",
      frase: "Soy Warren Buffett. El tiempo es amigo del buen negocio. ¿Dónde ponemos el capital?" },
    { persona: "Walt Disney", role: "CCO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 0.94, pitch: 1.04,
      prefer: ["Grandpa", "Rocko", "Alvaro", "Jorge"],
      timbre: "Abuelo cuentacuentos: cálido, envolvente, sonrisa en la voz.",
      frase: "Hola, soy Walt Disney. Si puedes soñarlo, puedes hacerlo. ¿Qué historia contamos?" },
    { persona: "Dieter Rams", role: "CDO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 0.88, pitch: 0.94,
      prefer: ["Eddy", "Pablo", "Jorge", "Alvaro"],
      timbre: "Seco, sobrio y exacto; pocas palabras, cada una en su sitio.",
      frase: "Soy Dieter Rams. Menos, pero mejor." },
    { persona: "George Lucas", role: "CSO", gen: "leyendas", genero: "m", lang: "es-ES", rate: 0.9, pitch: 0.78,
      prefer: ["Rocko", "Alvaro", "Jorge", "Diego"],
      timbre: "Grave y narrativo; el que abre la saga en una galaxia muy lejana.",
      frase: "Soy George Lucas. Un buen relato sobrevive a todo. ¿Cuál es el mito que contamos?" },
    // ── Coetáneos ──
    { persona: "Elon Musk", role: "CEO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 1.2, pitch: 1.3,
      prefer: ["Reed", "Gonzalo", "Eddy", "Tomas", "Juan", "Diego"], prioridad: 3, evita: ["steve-jobs"],
      timbre: "Rápido y agudo, ideas que se atropellan: nunca suena como Jobs.",
      frase: "Soy Elon. Pensemos desde los primeros principios. ¿Qué límite rompemos?" },
    { persona: "Jensen Huang", role: "CTO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 1.1, pitch: 1.08,
      prefer: ["Jorge", "Juan", "Tomas", "Eddy"],
      timbre: "Enérgico y entusiasta; el keynote que nunca baja el ritmo.",
      frase: "¡Soy Jensen! Cuanto más cómputo, más lejos llegamos. ¿Qué escalamos?" },
    { persona: "Mira Murati", role: "COO", gen: "coetaneos", genero: "f", lang: "es-ES", rate: 1.04, pitch: 1.0,
      prefer: ["Monica", "Paulina", "Elvira", "Laura", "Helena", "Ximena", "Lucia", "Shelley"],
      prioridad: 1,
      timbre: "Firme y precisa; investigadora que convierte el modelo en producto.",
      frase: "Soy Mira Murati. La inteligencia se construye con rigor. ¿Qué vamos a entrenar y hasta dónde?" },
    { persona: "John Lasseter", role: "CCO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 1.08, pitch: 1.16,
      prefer: ["Eddy", "Reed", "Tomas", "Juan"],
      timbre: "Entusiasta y cálido; camisa hawaiana en la voz.",
      frase: "¡Hola! Soy John Lasseter. El arte humaniza la tecnología. ¿Qué vamos a emocionar?" },
    { persona: "Jony Ive", role: "CDO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 0.86, pitch: 1.0,
      prefer: ["Pablo", "Jorge", "Alvaro", "Eddy"],
      timbre: "Suave y lento, casi en confidencia; cuidado en cada sílaba.",
      frase: "Soy Jony Ive. El cuidado se nota en lo que no se ve." },
    // Carlos Silva ocupa la silla CXO de Coetáneos desde el 10-dic-2026. En modo Real habla con SU voz clonada (servidor
    // del Mac Studio, 12-dic-2026) y, si no responde, con la voz Grok «rex»; estos parámetros son el respaldo del navegador.
    { persona: "Carlos Silva", role: "CXO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 1.02, pitch: 1.06,
      prefer: ["Diego", "Lorenzo", "Tomas", "Juan"],
      timbre: "Provisional: voz masculina de reserva del navegador; con el servidor, voz Grok «rex» (clara y segura).",
      frase: "Soy Carlos Silva, presidente del Consejo de Silicio. ¿Qué experiencia construimos?" },
    { persona: "Ryan Reynolds", role: "CSO", gen: "coetaneos", genero: "m", lang: "es-ES", rate: 1.12, pitch: 1.04,
      prefer: ["Alonso", "Carlos", "Juan", "Reed"],
      timbre: "Ágil e irónico; remata cada frase con un guiño.",
      frase: "Soy Ryan Reynolds. Si no es memorable, no existe. ¿Cómo lo hacemos viral?" },
  ];
  // Frases de prueba en inglés (preview con idioma «en»).
  var FRASES_EN = {
    "steve-jobs": "Hi, I'm Steve Jobs. Less noise, more focus: what shall we create today?",
    "steve-wozniak": "Hi! I'm Woz. If it's elegant on the inside, the rest follows. What shall we build?",
    "warren-buffett": "I'm Warren Buffett. Time is the friend of a good business. Where do we put the capital?",
    "walt-disney": "Hello, I'm Walt Disney. If you can dream it, you can do it. Which story do we tell?",
    "dieter-rams": "I'm Dieter Rams. Less, but better.",
    "george-lucas": "I'm George Lucas. A good story outlives everything. Which myth do we tell?",
    "elon-musk": "I'm Elon. Let's think from first principles. Which limit do we break?",
    "jensen-huang": "I'm Jensen! The more compute, the further we go. What do we scale?",
    "mira-murati": "I'm Mira Murati. Intelligence is built with rigor. What do we train, and how far do we go?",
    "john-lasseter": "Hi! I'm John Lasseter. Art humanizes technology. What shall we move people with?",
    "jony-ive": "I'm Jony Ive. Care shows in what you can't see.",
    "carlos-silva": "I'm Carlos Silva, chairman of the Silicon Council. What experience do we build?",
    "ryan-reynolds": "I'm Ryan Reynolds. If it isn't memorable, it doesn't exist. How do we make it go viral?"
  };
  var BY_SLUG = {};
  CASTING.forEach(function (c) { c.slug = slug(c.persona); BY_SLUG[c.slug] = c; });
  // Carlos 24-11-2026: Mira es la única mujer; Trinity y el nombre de pila apuntan a ella.
  [["mira", "mira-murati"], ["murati", "mira-murati"], ["trinity", "mira-murati"]].forEach(function (par) {
    if (!BY_SLUG[par[0]]) BY_SLUG[par[0]] = BY_SLUG[par[1]];
  });

  // Nombres de voces de serie habituales, para adivinar el género (tests y
  // para no mezclar Jobs/Murati con una voz masculina de su propia lista).
  var FEMENINAS = ["monica", "paulina", "elvira", "laura", "helena", "ximena", "dalia", "elena", "salome",
    "paloma", "catalina", "sabina", "shelley", "sandy", "flo", "grandma", "marisol",
    "lucia", "conchita", "penelope", "mia", "lupe", "abril", "irene", "estrella", "triz", "vera",
    // catalán (voz del navegador en el idioma «ca»): Windows «Microsoft Herena», macOS/iOS «Montserrat»
    "herena", "montserrat", "joana", "alba",
    // inglés (voz del navegador en el idioma «en»)
    "samantha", "victoria", "karen", "moira", "tessa", "fiona", "zira", "hazel", "susan", "allison", "ava", "serena",
    "kate", "libby", "sonia", "jenny", "aria", "female"];
  var MASCULINAS = ["jorge", "juan", "diego", "carlos", "alvaro", "pablo", "eddy", "reed", "rocko",
    "grandpa", "gonzalo", "tomas", "alonso", "lorenzo", "sebastian", "alex", "mateo", "manuel",
    "enrique", "miguel", "andres", "raul", "dario", "arnau", "jordi", "sergio",
    "daniel", "fred", "david", "mark", "george", "arthur", "oliver", "rishi", "james", "aaron", "guy", "ryan", "thomas", "male"];
  function generoDe(v) {
    var n = plain(v && v.name);
    for (var i = 0; i < FEMENINAS.length; i++) if (n.indexOf(FEMENINAS[i]) >= 0) return "f";
    for (var j = 0; j < MASCULINAS.length; j++) if (n.indexOf(MASCULINAS[j]) >= 0) return "m";
    return "";
  }
  function vozFemeninaEs(v) {
    return !!(v && generoDe(v) === "f" && /^es([-_]|$)/i.test(v.lang || ""));
  }
  function esMira(persona) {
    var c = casting(persona);
    return !!(c && c.slug === "mira-murati");
  }

  // ── Voces del navegador ─────────────────────────────────────────────────────
  var synth = root.speechSynthesis || null;
  var voices = [];
  var listeners = [];
  function loadVoices() {
    try { voices = synth ? (synth.getVoices() || []) : []; } catch (e) { voices = []; }
    return voices;
  }
  // Al cargar una versión nueva, corta cualquier cola en curso (voz del sistema incluida).
  if (synth) {
    try { synth.cancel(); } catch (e) {}
    loadVoices();
    try {
      var prev = synth.onvoiceschanged;
      synth.onvoiceschanged = function (ev) {
        loadVoices(); resolved = null;
        listeners.forEach(function (fn) { try { fn(voices); } catch (e) {} });
        if (typeof prev === "function") try { prev.call(synth, ev); } catch (e) {}
      };
    } catch (e) {}
  }
  function onVoices(fn) { listeners.push(fn); }
  function setVoicesForTest(list) { voices = list || []; resolved = null; }
  function spanish(list) { return list.filter(function (v) { return /^es([-_]|$)/i.test(v.lang || ""); }); }
  function findByName(list, name) {
    if (!name) return null;
    for (var i = 0; i < list.length; i++) if (list[i].voiceURI === name || list[i].name === name) return list[i];
    return null;
  }
  // primera voz cuyo nombre contiene el fragmento; misma variante de idioma antes
  function findPreferred(list, frag, lang) {
    var f = plain(frag), base = String(lang || "es-ES").toLowerCase().replace("_", "-");
    var hits = list.filter(function (v) { return plain(v.name).indexOf(f) >= 0; });
    if (!hits.length) return null;
    hits.sort(function (a, b) {
      function score(v) {
        var l = String(v.lang || "").toLowerCase().replace("_", "-"), n = plain(v.name);
        return (l === base ? 0 : 2) + (/natural|enhanced|mejorad|premium/.test(n) ? 0 : 1);
      }
      return score(a) - score(b);
    });
    return hits[0];
  }

  // Reparto de serie para TODA la mesa a la vez: así, en el respaldo, dos
  // consejeros no caen en la misma voz mientras queden voces libres.
  var resolved = null;
  function resolveAll() {
    if (resolved) return resolved;
    var all = voices.slice(), es = spanish(all), pool = es.length ? es : all;
    var used = {}, out = {};
    // Solo voces de la lista preferida de cada consejero (nunca un respaldo genérico).
    // Por RONDAS: primero la 1.ª preferencia de cada uno, luego la 2.ª… Así la voz
    // «de firma» de un consejero no se la lleva otro que la tenía de 3.ª opción.
    // Jobs y Elon (los de /hola) eligen antes que nadie, cada uno su lista completa:
    // así Jobs no acaba en una voz de reserva (p. ej. Eddy es-MX) porque otro se
    // llevó su grave «de firma» en la 1.ª ronda.
    CASTING.filter(function (c) { return c.prioridad; })
      .sort(function (a, b) { return a.prioridad - b.prioridad; })
      .forEach(function (c) {
        for (var i = 0; i < c.prefer.length && !out[c.slug]; i++) {
          var cand = findPreferred(pool, c.prefer[i], c.lang);
          if (cand && !used[cand.voiceURI || cand.name]) { used[cand.voiceURI || cand.name] = 1; out[c.slug] = { voice: cand, via: "casting" }; }
        }
      });
    var rondas = Math.max.apply(null, CASTING.map(function (c) { return c.prefer.length; }));
    for (var r = 0; r < rondas; r++) {
      CASTING.forEach(function (c) {
        if (out[c.slug] || !c.prefer[r]) return;
        var cand = findPreferred(pool, c.prefer[r], c.lang);
        if (cand && !used[cand.voiceURI || cand.name]) {
          used[cand.voiceURI || cand.name] = 1;
          out[c.slug] = { voice: cand, via: "casting" };
        }
      });
    }
    CASTING.forEach(function (c) {
      if (out[c.slug]) return;
      // Sin una preferida libre: se puede compartir una de SU lista, nunca una voz genérica.
      var mejor = null;
      for (var i = 0; i < c.prefer.length; i++) {
        var pref = findPreferred(pool, c.prefer[i], c.lang);
        if (pref && (!mejor || (used[pref.voiceURI || pref.name] || 0) < (used[mejor.voiceURI || mejor.name] || 0))) mejor = pref;
      }
      if (mejor) {
        var kp = mejor.voiceURI || mejor.name;
        used[kp] = (used[kp] || 0) + 1;
        out[c.slug] = { voice: mejor, via: "casting" };
        return;
      }
      out[c.slug] = { voice: null, via: "sin-voces" };
    });
    // «evita»: Elon nunca con la misma voz que Jobs mientras exista otra voz en español.
    CASTING.forEach(function (c) {
      (c.evita || []).forEach(function (otro) {
        var a = out[c.slug], b = out[otro];
        if (!a || !b || !a.voice || !b.voice || (a.voice.voiceURI || a.voice.name) !== (b.voice.voiceURI || b.voice.name)) return;
        var prohibida = b.voice.voiceURI || b.voice.name;
        var resto = pool.filter(function (v) { return (v.voiceURI || v.name) !== prohibida; });
        if (!resto.length) return;
        var pref = null;
        for (var i = 0; i < c.prefer.length && !pref; i++) pref = findPreferred(resto, c.prefer[i], c.lang);
        if (pref) out[c.slug] = { voice: pref, via: "casting" };
      });
    });
    // Mira solo habla con voz femenina en español. Si no hay ninguna, no se le asigna voz.
    (function asegurarMiraFemenina() {
      var c = BY_SLUG["mira-murati"];
      if (!c) return;
      var a = out[c.slug];
      if (a && vozFemeninaEs(a.voice)) return;
      var candidatas = pool.filter(function (v) { return vozFemeninaEs(v); });
      candidatas.sort(function (x, y) {
        function score(v) {
          var l = String(v.lang || "").toLowerCase().replace("_", "-");
          var ocupada = used[v.voiceURI || v.name] ? 1 : 0;
          return (l === "es-es" ? 0 : 2) + ocupada;
        }
        return score(x) - score(y);
      });
      if (candidatas[0]) {
        var k = candidatas[0].voiceURI || candidatas[0].name;
        used[k] = (used[k] || 0) + 1;
        out[c.slug] = { voice: candidatas[0], via: "casting" };
      } else {
        out[c.slug] = { voice: null, via: "sin-voces" };
      }
    })();
    resolved = out;
    return out;
  }

  // ── Personalización (local + compartida) ───────────────────────────────────
  var shared = {};
  function readLocal() {
    try { var d = JSON.parse(root.localStorage.getItem(LS_KEY) || "{}"); return d && typeof d === "object" ? d : {}; }
    catch (e) { return {}; }
  }
  function writeLocal(d) { try { root.localStorage.setItem(LS_KEY, JSON.stringify(d || {})); } catch (e) {} }
  // PROVISIONAL: la voz femenina de Jobs gana sobre personalizaciones anteriores
  // (Jorge en localStorage admira_voces_v1 o api.yokup.com/prefs/customize).
  // Una personalización NUEVA, hecha ya con este sello (p. ej. en /voces), sí se respeta.
  // El resto de consejeros no se toca.
  var JOBS_SLUG = "steve-jobs";
  var JOBS_SELLO = "femenina-provisional-20261112";
  function clean(o) {
    var r = {};
    if (!o || typeof o !== "object") return r;
    if (typeof o.voice === "string" && o.voice) r.voice = o.voice.slice(0, 200);
    if (isFinite(o.rate)) r.rate = clamp(+o.rate, 0.5, 2);
    if (isFinite(o.pitch)) r.pitch = clamp(+o.pitch, 0, 2);
    if (typeof o.sello === "string" && o.sello) r.sello = o.sello.slice(0, 80);
    return r;
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function override(key) {
    var local = readLocal()[key], sh = shared[key];
    var r = {};
    [sh, local].forEach(function (o) { var c = clean(o); for (var k in c) r[k] = c[k]; });
    if (key === JOBS_SLUG && r.sello !== JOBS_SELLO) return {};
    return r;
  }
  function setOverride(persona, data) {
    var key = slug(persona), d = readLocal();
    var c = clean(data);
    if (key === JOBS_SLUG && (c.voice || c.rate != null || c.pitch != null)) c.sello = JOBS_SELLO;
    if (c.voice || c.rate != null || c.pitch != null) d[key] = c; else delete d[key];
    writeLocal(d);
  }
  function resetOverride(persona) { var d = readLocal(); delete d[slug(persona)]; writeLocal(d); }
  function localOverrides() { return readLocal(); }

  var sharedReady = null;
  function loadShared(fetchImpl) {
    var f = fetchImpl || root.fetch;
    if (!f) return Promise.resolve(shared);
    sharedReady = Promise.resolve(f(SHARED_URL, { cache: "no-store" }))
      .then(function (r) { return r && r.json ? r.json() : r; })
      .then(function (d) {
        var v = d && d.customize && d.customize.voices;
        shared = (v && typeof v === "object") ? v : {};
        return shared;
      })
      .catch(function () { return shared; });
    return sharedReady;
  }
  // Guarda para todo el equipo: lee el doc compartido ENTERO, cambia solo
  // «voices» y lo devuelve tal cual (agentes, máquinas y tablero intactos).
  function saveShared(map, fetchImpl) {
    var f = fetchImpl || root.fetch;
    var limpio = {};
    Object.keys(map || {}).forEach(function (k) {
      if (!BY_SLUG[k]) return;
      var c = clean(map[k]); if (Object.keys(c).length) limpio[k] = c;
    });
    return Promise.resolve(f(SHARED_URL, { cache: "no-store" }))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || d.ok === false || !d.customize || typeof d.customize !== "object") throw new Error("no se pudo leer la personalización compartida");
        var doc = d.customize;
        doc.voices = limpio;
        return f(SHARED_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ customize: doc }) });
      })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || "no se pudo guardar");
        shared = limpio;
        return limpio;
      });
  }

  // ── Perfil final de un consejero ───────────────────────────────────────────
  function casting(persona) { return BY_SLUG[slug(persona)] || null; }
  function profile(persona) {
    var c = casting(persona);
    if (!c) return null;
    var o = override(c.slug);
    var auto = resolveAll()[c.slug] || { voice: null, via: "sin-voces" };
    var v = null, via = auto.via;
    if (o.voice) { v = findByName(voices, o.voice); if (v) via = "personalizada"; }
    if (!v) v = auto.voice;
    // Carlos, 18-12-2026 11:55 (t557u): un consejero hombre nunca sale con una voz femenina del navegador (ni por una
    // personalización guardada): se busca otra voz española masculina o de género desconocido; si no hay, sin voz.
    if (c.slug !== "mira-murati" && v && generoDe(v) === "f") {
      var alt = spanish(voices).filter(function (x) { return generoDe(x) !== "f"; });
      v = alt[0] || null;
      via = v ? "casting" : "sin-voces";
    }
    if (c.slug === "mira-murati" && !vozFemeninaEs(v)) {
      v = vozFemeninaEs(auto.voice) ? auto.voice : null;
      via = v ? auto.via : "sin-voces";
    }
    return {
      persona: c.persona, slug: c.slug, role: c.role, gen: c.gen, genero: c.genero,
      lang: (v && v.lang) || c.lang,
      voice: v, voiceName: v ? v.name : "", via: via,
      rate: o.rate != null ? o.rate : c.rate,
      pitch: o.pitch != null ? o.pitch : c.pitch,
      timbre: c.timbre, frase: c.frase, prefer: c.prefer.slice(),
      custom: !!(o.voice || o.rate != null || o.pitch != null),
    };
  }

  // Trozos ≤ 220 caracteres por frases: Chrome corta las locuciones largas (~15 s).
  function chunks(text, max) {
    max = max || 220;
    var t = String(text || "").replace(/[*_#`>]+/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return [];
    var frases = t.match(/[^.!?…;:]+[.!?…;:]*["»”)]*\s*/g) || [t], out = [], cur = "";
    frases.forEach(function (f) {
      f = f.trim(); if (!f) return;
      while (f.length > max) {
        var cut = f.lastIndexOf(" ", max); if (cut < 40) cut = max;
        if (cur) { out.push(cur); cur = ""; }
        out.push(f.slice(0, cut).trim()); f = f.slice(cut).trim();
      }
      if ((cur + " " + f).trim().length > max) { if (cur) out.push(cur); cur = f; }
      else cur = (cur + " " + f).trim();
    });
    if (cur) out.push(cur);
    return out;
  }

  // ── Idioma de los consejeros (es / ca / en) ────────────────────────────────
  // Catalán (Carlos 18-dic-2026 10:43, pt551u): «podemos añadir el catalan en los consejeros».
  var IDIOMAS = ["es", "ca", "en"];
  var idiomaMem = "";            // último idioma anunciado por el evento admira:idioma (por si localStorage no está disponible)
  var idiomaListeners = [];
  function idiomaValido(v) {
    v = String(v == null ? "" : v).toLowerCase().trim();
    return /^en([-_]|$)/.test(v) ? "en" : /^ca([-_]|$)/.test(v) ? "ca" : /^es([-_]|$)/.test(v) ? "es" : "";
  }
  function idiomaUrl() {
    try {
      var s = root.location && root.location.search;
      return s ? idiomaValido(new URLSearchParams(s).get("lang")) : "";
    } catch (e) { return ""; }
  }
  function idioma() { return idiomaUrl() || idiomaValido(lsGet(LS_IDIOMA)) || idiomaMem || "es"; }
  /** Código BCP-47 de la locución: opts.lang explícito manda; si no, el ajuste → «en-US» / «es-ES». */
  function langDe(opts) {
    var ex = opts && opts.lang, v = idiomaValido(ex);
    if (ex && v) return String(ex);
    var i = idioma();
    return i === "en" ? "en-US" : i === "ca" ? "ca-ES" : "es-ES";
  }
  function alCambiarIdioma(ev) {
    var d = ev && ev.detail, v = idiomaValido(d && d.idioma);
    if (v) idiomaMem = v;
    resolved = null;
    var ahora = idioma();
    idiomaListeners.slice().forEach(function (f) { try { f(ahora); } catch (e) {} });
  }
  function onIdioma(f) { if (typeof f === "function") idiomaListeners.push(f); }
  try {
    if (typeof root.addEventListener === "function") {
      root.addEventListener("admira:idioma", alCambiarIdioma);
      root.addEventListener("storage", function (ev) { if (ev && ev.key === LS_IDIOMA) alCambiarIdioma(null); });
    }
  } catch (e) {}
  // Voz del navegador en inglés para un consejero: en-US antes que en-GB, mejor calidad primero, del género del
  // consejero (si se conoce) y repartida por orden de mesa para que dos consejeros no suenen igual mientras haya voces.
  function vozInglesa(p) {
    var en = [];
    en = (voices || []).filter(function (v) { return /^en([-_]|$)/i.test(v.lang || ""); });
    if (!en.length) return null;
    var g = p && p.genero ? p.genero : "";
    var mismo = g ? en.filter(function (v) { return generoDe(v) === g; }) : [];
    var pool = mismo;
    // Carlos, 18-12-2026 11:55 (t557u): un consejero hombre NUNCA habla con voz femenina; si no hay masculina ni de género
    // desconocido, no hay voz (solo texto). Mira solo con voz femenina.
    var mira = !!(p && p.slug === "mira-murati");
    if (mira) g = "f";
    if (mira) pool = en.filter(function (v) { return generoDe(v) === "f"; });
    else if (!pool.length) pool = en.filter(function (v) { return generoDe(v) !== "f"; });
    if (!pool.length) return null;
    function score(v) {
      var l = String(v.lang || "").toLowerCase().replace("_", "-"), n = plain(v.name);
      return (l === "en-us" ? 0 : l === "en-gb" ? 1 : 2) * 2 + (/natural|enhanced|premium|neural/.test(n) ? 0 : 1);
    }
    pool = pool.slice().sort(function (a, b) { return score(a) - score(b) || (a.name < b.name ? -1 : 1); });
    var mejores = pool.filter(function (v) { return score(v) <= 3; });   // en-US y en-GB
    if (!mejores.length) mejores = pool;
    var orden = 0;
    for (var i = 0; i < CASTING.length; i++) {
      if (CASTING[i].slug === (p && p.slug)) break;
      if (CASTING[i].genero === g) orden++;
    }
    return mejores[orden % mejores.length];
  }

  // Voz del navegador en catalán (respaldo si Grok TTS falla o en modo Robot): solo voces ca-*.
  // Carlos, 18-12-2026 11:55 (t557u): «en catalan solo suena una voz femenina» → los consejeros hombres NUNCA usan una voz
  // femenina (Microsoft Herena, Montserrat, Joana, Alba…): si solo hay femeninas, devuelve null y salen en solo texto.
  // Mira (la única mujer) solo habla con voz femenina catalana.
  function vozCatalana(p) {
    var ca = (voices || []).filter(function (v) { return /^ca([-_]|$)/i.test(v.lang || ""); });
    if (!ca.length) return null;
    var mira = !!(p && p.slug === "mira-murati");
    var g = mira ? "f" : "m";
    var mismo = ca.filter(function (v) { return generoDe(v) === g; });
    var pool = mismo.length ? mismo : (mira ? [] : ca.filter(function (v) { return !generoDe(v); }));
    if (!pool.length) return null;
    pool = pool.slice().sort(function (a, b) { return (/natural|enhanced|premium|neural/.test(plain(a.name)) ? 0 : 1) - (/natural|enhanced|premium|neural/.test(plain(b.name)) ? 0 : 1) || (a.name < b.name ? -1 : 1); });
    var orden = 0;
    for (var i = 0; i < CASTING.length; i++) {
      if (CASTING[i].slug === (p && p.slug)) break;
      if (CASTING[i].genero === g) orden++;
    }
    return pool[orden % pool.length];
  }

  // ── Modo de voz Real / Robot ───────────────────────────────────────────────
  var MODOS = ["real", "robot"];
  var modoListeners = [];
  function modoValido(m) { m = String(m == null ? "" : m).toLowerCase(); return MODOS.indexOf(m) >= 0 ? m : ""; }
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function modoGlobal() { return modoValido(lsGet(LS_MODO)) || "real"; }
  function claveModo(persona) { var c = BY_SLUG[slug(persona)]; return LS_MODO + "_" + (c ? c.slug : slug(persona)); }
  function modoPropio(persona) { return modoValido(lsGet(claveModo(persona))); }   // "" = el global
  function modoDe(persona) { return modoPropio(persona) || modoGlobal(); }
  function avisarModo() { modoListeners.slice().forEach(function (f) { try { f(); } catch (e) {} }); }
  function setModoGlobal(m) {
    var v = modoValido(m);
    try { if (v && v !== "real") root.localStorage.setItem(LS_MODO, v); else root.localStorage.removeItem(LS_MODO); } catch (e) {}
    avisarModo();
    return modoGlobal();
  }
  function setModoDe(persona, m) {
    var v = modoValido(m), k = claveModo(persona);
    try { if (v) root.localStorage.setItem(k, v); else root.localStorage.removeItem(k); } catch (e) {}
    avisarModo();
    return modoDe(persona);
  }
  function onModo(f) { if (typeof f === "function") modoListeners.push(f); }
  function motorDe(persona) { return modoDe(persona) === "robot" ? "navegador" : (puedeGrok() ? "grok" : "navegador"); }

  var current = null;
  var currentAudio = null;
  var currentAbort = null;
  function hayLocucion() {
    try {
      if (currentAudio && !currentAudio.paused && !currentAudio.ended) return true;
    } catch (e) {}
    try { return !!(synth && (synth.speaking || synth.pending)); } catch (e) { return false; }
  }
  function pararAudio() {
    var a = currentAudio; currentAudio = null;
    if (!a) return;
    try { a.onended = null; a.onerror = null; a.onplay = null; a.pause(); } catch (e) {}
    try { if (a.src && a.src.indexOf("blob:") === 0) URL.revokeObjectURL(a.src); } catch (e) {}
  }
  var labiosQuien = null;
  function labios(accion, persona, extra) {
    try {
      if (!root.dispatchEvent || typeof root.CustomEvent !== "function") return;
      var d = { accion: accion, persona: persona };
      for (var k in (extra || {})) if (Object.prototype.hasOwnProperty.call(extra, k)) d[k] = extra[k];
      root.dispatchEvent(new root.CustomEvent("admira:labios", { detail: d }));
    } catch (e) {}
  }
  function stop() {
    if (labiosQuien) { var lq = labiosQuien; labiosQuien = null; labios("calla", lq); }
    current = null;
    pararAudio();
    try { if (currentAbort) currentAbort.abort(); } catch (e) {}
    currentAbort = null;
    try { if (synth) synth.cancel(); } catch (e) {}
  }
  function puedeGrok() {
    // En tests de node no hay document: se conserva el motor del navegador.
    return !!(root.document && typeof root.fetch === "function" && root.Audio);
  }
  function ttsUrl() {
    try {
      if (root.location && root.location.origin && root.location.protocol !== "file:") {
        return root.location.origin + "/api/consejo/tts";
      }
    } catch (e) {}
    return "/api/consejo/tts";
  }
  // La voz real de Carlos se genera en el Mac Studio (~2,5× tiempo real, 12-dic-2026): se le espera más que a xAI
  // (el servidor corta al Mac a los 22 s como mucho y entonces responde con la voz de serie).
  var TTS_ESPERA_LENTA = { "carlos-silva": 26000 };
  function hablarGrok(persona, texto, opts, token) {
    var ac = typeof root.AbortController === "function" ? new root.AbortController() : null;
    var c = casting(persona);
    var espera = (c && TTS_ESPERA_LENTA[c.slug]) || 8000;
    var to = root.setTimeout(function () { try { if (ac) ac.abort(); } catch (e) {} }, espera);
    currentAbort = ac;
    var cuerpo = { persona: persona, text: texto, lang: langDe(opts), modo: "real" };  // Escena 0 (Carlos 19-11): opts.lang "en-US" para voces en inglés
    return root.fetch(ttsUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: ac ? ac.signal : undefined,
    }).then(function (r) {
      if (current !== token) return null;
      if (!r.ok) throw new Error("tts " + r.status);
      return r.blob();
    }).then(function (blob) {
      root.clearTimeout(to);
      if (current !== token || !blob || !blob.size) throw new Error("audio vacío");
      if (!/^audio\//.test(blob.type || "audio/mpeg") && blob.size < 200) throw new Error("no audio");
      return new Promise(function (resolve, reject) {
        var a = new root.Audio();
        currentAudio = a;
        var url = URL.createObjectURL(blob);
        a.src = url;
        a.onplay = function () {
          if (current === token && opts.onstart) {
            var dur = isFinite(a.duration) && a.duration > 0 ? Math.round(a.duration * 1000) : 0;
            opts.onstart(profile(persona), { motor: "grok", audio: a, duracionMs: dur });
          }
        };
        a.onended = function () {
          if (currentAudio === a) currentAudio = null;
          try { URL.revokeObjectURL(url); } catch (e) {}
          if (current !== token) return resolve();
          current = null;
          if (opts.onend) opts.onend();
          resolve();
        };
        a.onerror = function (e) {
          if (currentAudio === a) currentAudio = null;
          try { URL.revokeObjectURL(url); } catch (err) {}
          reject(e || new Error("audio"));
        };
        var play = a.play();
        if (play && typeof play.catch === "function") play.catch(reject);
      });
    }).catch(function () {
      root.clearTimeout(to);
      if (current !== token) return;
      pararAudio();
      hablarNavegador(persona, texto, opts, token);
    });
  }
  function hablarNavegador(persona, text, opts, tokenYa) {
    var p = profile(persona);
    if (!synth || !root.SpeechSynthesisUtterance) { if (opts.onerror) opts.onerror(new Error("sin síntesis de voz")); return false; }
    var trozos = chunks(text, opts.max);
    var lang = langDe(opts), enIngles = /^en/i.test(lang), enCatalan = /^ca/i.test(lang);
    var vozEn = enIngles ? vozInglesa(p) : null;
    var vozCa = enCatalan ? vozCatalana(p) : null;
    // En inglés, si no hay voz inglesa permitida (masculina para los hombres, femenina para Mira) no se deja elegir al
    // navegador: podría sonar una voz femenina. Sin voz → solo texto.
    if (!p || (enCatalan ? !vozCa : enIngles ? !vozEn : !p.voice) || !trozos.length) {
      if (opts.onerror) opts.onerror(new Error("sin voz del consejero"));
      return false;
    }
    var token = tokenYa || {};
    if (!tokenYa) {
      if (current || hayLocucion()) stop();
      current = token;
    } else {
      current = tokenYa;
    }
    var i = 0, started = false;
    function next() {
      if (current !== token) return;
      if (i >= trozos.length) { current = null; if (opts.onend) opts.onend(); return; }
      var trozo = trozos[i];
      var offset = 0, k;
      for (k = 0; k < i; k++) offset += trozos[k].length + 1;
      i++;
      var u = new root.SpeechSynthesisUtterance(trozo);
      u.voice = enCatalan ? vozCa : enIngles ? vozEn : p.voice;
      u.lang = enCatalan ? ((vozCa && vozCa.lang) || "ca-ES") : enIngles ? (vozEn && vozEn.lang) || lang : (p.lang || "es-ES");
      u.rate = p.rate; u.pitch = p.pitch;
      if (opts.volume != null) u.volume = opts.volume;
      u.onstart = function () { if (!started) { started = true; if (opts.onstart) opts.onstart(p, { motor: "navegador" }); } };
      u.onboundary = function (e) {
        if (current !== token) return;
        if (typeof opts.onboundary !== "function") return;
        var ev = e || {};
        var local = Number(ev.charIndex) || 0;
        opts.onboundary({
          name: ev.name || "word",
          charIndex: local + offset,
          charIndexLocal: local,
          chunkIndex: i - 1,
          chunkText: trozo,
          persona: p
        }, ev);
      };
      u.onend = next;
      u.onerror = function (e) {
        if (current !== token) return;
        current = null;
        if (opts.onerror) opts.onerror(e); else if (opts.onend) opts.onend();
      };
      synth.speak(u);
    }
    next();
    return true;
  }
  function speak(persona, text, opts) {
    var o0 = opts || {}; opts = {};
    for (var k0 in o0) if (Object.prototype.hasOwnProperty.call(o0, k0)) opts[k0] = o0[k0];
    opts.lang = langDe(o0);   // el idioma se fija una vez por locución (opts.lang explícito o el ajuste del consejo)
    var c0 = casting(persona);
    var modo = modoValido(opts.modo) || modoDe(c0 ? c0.persona : persona);
    // Catalán (Carlos 18-dic-2026 11:20, t553u: «en catalan no suena»): Grok TTS lo lee con language «auto» en el servidor,
    // así que el catalán pide /api/consejo/tts igual que ES y EN; si falla, hablarGrok cae a la voz ca-* del navegador
    // (o solo texto si no hay; Mira solo con voz femenina).
    var usaGrok = modo !== "robot" && puedeGrok();
    var trozos = chunks(text, opts.max || (usaGrok ? 1200 : 220));
    if (!trozos.length) {
      if (opts.onerror) opts.onerror(new Error("texto vacío"));
      return false;
    }
    var c = casting(persona);
    var quien = c ? c.persona : persona;
    // Carlo Bonomi (invitado de Escena 0) no está en el CASTING de los 16,
    // pero sí tiene voz Grok en el servidor.
    if (!c && !usaGrok) {
      if (opts.onerror) opts.onerror(new Error("persona desconocida"));
      return false;
    }
    if (current || hayLocucion()) stop();
    else current = null;
    var token = {}; current = token;
    var texto = trozos.join(" ");
    // Labios (Carlos 17-12-2026 pt1350u): cada locución avisa a la cara del consejero que esté en pantalla
    // (home, Sala de voz, ficha…) para que articule los visemas al ritmo real del audio.
    labiosQuien = quien;
    var ls0 = opts.onstart, le0 = opts.onend, lr0 = opts.onerror, lb0 = opts.onboundary, lLang = opts.lang;
    opts.onstart = function (p, info) {
      labios("habla", quien, { texto: texto, duracionMs: (info && info.duracionMs) || 0, lang: lLang, rate: (p && p.rate) || 1, motor: info && info.motor });
      if (ls0) return ls0.apply(this, arguments);
    };
    opts.onend = function () { if (labiosQuien === quien) labios("calla", quien); if (le0) return le0.apply(this, arguments); };
    // sin onerror propio se conserva el comportamiento de siempre (onend o nada); el «calla» llega por onend o stop()
    if (lr0) opts.onerror = function () { if (labiosQuien === quien) labios("calla", quien); return lr0.apply(this, arguments); };
    opts.onboundary = function (ev) {
      if (ev && ev.name !== "sentence") labios("palabra", quien, { texto: texto, charIndex: ev.charIndex || 0, lang: lLang, rate: (ev.persona && ev.persona.rate) || 1 });
      if (lb0) return lb0.apply(this, arguments);
    };
    if (usaGrok) {
      hablarGrok(quien, texto, opts, token);
      return true;
    }
    return hablarNavegador(quien, texto, opts, token);
  }
  function preview(persona, opts) {
    var c = casting(persona); if (!c) return false;
    var en = /^en/i.test(langDe(opts)) && FRASES_EN[c.slug];
    return speak(c.persona, en || c.frase, opts);
  }
  function speaking() { return !!current; }
  function supported() { return puedeGrok() || !!(synth && root.SpeechSynthesisUtterance); }
  function available() { return voices.slice(); }

  function portadaOn() { try { return root.localStorage.getItem(LS_PORTADA) === "1"; } catch (e) { return false; } }
  function setPortada(on) { try { root.localStorage.setItem(LS_PORTADA, on ? "1" : "0"); } catch (e) {} }

  function pararAlSalir() { stop(); }
  function instalarParadaAlSalir(target) {
    target = target || root;
    if (!target || typeof target.addEventListener !== "function") return false;
    target.addEventListener("pagehide", pararAlSalir, true);
    target.addEventListener("beforeunload", pararAlSalir, true);
    var doc = target.document || root.document;
    if (doc && typeof doc.addEventListener === "function") {
      doc.addEventListener("visibilitychange", function () {
        if (doc.hidden || doc.visibilityState === "hidden") pararAlSalir();
      }, true);
    }
    return true;
  }
  instalarParadaAlSalir(root);

  var api = {
    CASTING: CASTING, slug: slug, casting: casting, profile: profile, speak: speak, preview: preview,
    stop: stop, speaking: speaking, supported: supported, available: available, spanish: function () { return spanish(voices); },
    onVoices: onVoices, loadShared: loadShared, saveShared: saveShared, ready: function () { return sharedReady || Promise.resolve(shared); },
    setOverride: setOverride, resetOverride: resetOverride, localOverrides: localOverrides,
    sharedOverrides: function () { return JSON.parse(JSON.stringify(shared)); },
    portadaOn: portadaOn, setPortada: setPortada, chunks: chunks, generoDe: generoDe,
    esMira: esMira, esVozFemenina: vozFemeninaEs,
    puedeHablar: function (persona, opts) {
      // Idioma pedido (opts.lang) o el ajuste del consejo; modo pedido (opts.modo) o modoDe(persona).
      // En catalán, con Grok disponible habla Grok TTS (language «auto»); en modo Robot (Better) o sin Grok
      // solo cuenta una voz del navegador que respete la regla estricta de género.
      if (!casting(persona)) return false;
      var modoEff = modoValido(opts && opts.modo) || modoDe(persona);
      var idiEff = idiomaValido(opts && opts.lang ? opts.lang : "") || idioma();
      var grok = modoEff !== "robot" && puedeGrok();   // en modo Robot solo cuenta la voz del navegador
      if (idiEff === "ca") {
        if (grok) return true;
        return !!vozCatalana(profile(persona) || casting(persona));
      }
      if (idiEff === "en") {
        if (grok) return true;
        var pe = profile(persona);
        return !!(pe && vozInglesa(pe));
      }
      if (casting(persona).slug === "mira-murati") {
        if (grok) return true;
        var pm = profile(persona);
        return vozFemeninaEs(pm && pm.voice);
      }
      if (grok) return true;
      var p = profile(persona);
      return !!(p && p.voice);
    },
    motor: function (persona) { return persona ? motorDe(persona) : (modoGlobal() === "robot" ? "navegador" : (puedeGrok() ? "grok" : "navegador")); },
    IDIOMAS: IDIOMAS, idioma: idioma, _vozCatalana: vozCatalana, onIdioma: onIdioma, _vozInglesa: vozInglesa,
    MODOS: MODOS, modoGlobal: modoGlobal, setModoGlobal: setModoGlobal, modoPropio: modoPropio, setModoDe: setModoDe,
    modoDe: modoDe, motorDe: motorDe, onModo: onModo,
    _instalarParadaAlSalir: instalarParadaAlSalir, _pararAlSalir: pararAlSalir,
    _setVoicesForTest: setVoicesForTest, JOBS_SELLO: JOBS_SELLO,
  };
  root.AdmiraVoces = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  // la personalización compartida se pide una vez al cargar (GET abierto)
  if (root.document && root.fetch) loadShared();
})(typeof window !== "undefined" ? window : globalThis);
