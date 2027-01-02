#!/usr/bin/env bash
# Despliega www.admira.live a Cloudflare Pages (proyecto: admira-live).
# Deploys casi instantáneos (vs 6-20 min de GitHub Pages).
# Uso:  ./deploy.sh
#       ./deploy.sh --skip-bilingual-check   (solo emergencias: omite el control ES/EN)
# Antes de publicar se comprueba Win95 en /win95 (español) y /windows95 (inglés).
# Documentación: docs/win95-control-bilingue.txt
set -euo pipefail
cd "$(dirname "$0")"

# Windows (Git Bash en AdmiraNeXT05, 16-dic-2026): el Python de Windows escribe en cp1252 cuando la salida va a un fichero
# o a una tubería y se paraba al imprimir «✓» (UnicodeEncodeError) antes de publicar. En UTF-8 siempre; en Mac no cambia nada.
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8

# Control bilingüe obligatorio. El único bypass es explícito y queda visible en el registro.
SKIP_BILINGUAL_CHECK=0
for arg in "$@"; do
  case "$arg" in
    --skip-bilingual-check) SKIP_BILINGUAL_CHECK=1 ;;
    --help|-h)
      echo "Uso: ./deploy.sh [--skip-bilingual-check]"
      echo "  --skip-bilingual-check  Solo emergencias: publica sin comprobar Win95 en español e inglés."
      echo "  Prueba local: node tools/win95-bilingue-check.mjs"
      exit 0 ;;
    *)
      echo "✗ Argumento desconocido para deploy.sh: $arg" >&2
      echo "Uso: ./deploy.sh [--skip-bilingual-check]" >&2
      exit 2 ;;
  esac
done

if [ "$SKIP_BILINGUAL_CHECK" = "1" ]; then
  BILINGUAL_CHECK='{"status":"bypassed","flag":"--skip-bilingual-check"}'
else
  BILINGUAL_CHECK='{"status":"passed"}'
fi
export SKIP_BILINGUAL_CHECK BILINGUAL_CHECK


# Auth de Cloudflare (compatible Mac y Windows):
# wrangler pages deploy usa CLOUDFLARE_API_TOKEN solo si está definido y no vacío.
# Un token vacío anula el OAuth y el deploy falla: se retira.
# Si no hay token, se intenta la bóveda local (~/Claude/admira-vault/vault-get.sh) sin imprimir nada.
# Si tampoco hay bóveda, wrangler usa la sesión de `npx wrangler login`.
_admira_cf_auth() {
  if [ "${ADMIRA_DEPLOY_OAUTH_ONLY:-0}" = "1" ]; then
    unset CLOUDFLARE_API_TOKEN
    return 0
  fi
  if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
    return 0
  fi
  unset CLOUDFLARE_API_TOKEN 2>/dev/null || true
  local vault_get="${ADMIRA_VAULT_GET:-$HOME/Claude/admira-vault/vault-get.sh}"
  if [ -x "$vault_get" ]; then
    local tok
    tok="$("$vault_get" CLOUDFLARE_API_TOKEN 2>/dev/null || true)"
    if [ -n "$tok" ]; then
      export CLOUDFLARE_API_TOKEN="$tok"
    fi
    unset tok
  fi
  if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
    unset CLOUDFLARE_API_TOKEN 2>/dev/null || true
  fi
}
_admira_cf_auth
unset -f _admira_cf_auth

TMP="$(mktemp -d)"
# Solo el contenido versionado de HEAD (sin .git ni basura del working tree)
git archive --format=tar HEAD | tar -x -C "$TMP"

# Comprobar exactamente el contenido confirmado que se va a publicar, antes de
# generar el sello o publicar. Servidor local aislado; no necesita sesión ni flota.
if [ "$SKIP_BILINGUAL_CHECK" = "1" ]; then
  echo "⚠ AVISO: se omite el control bilingüe de Win95 por emergencia (--skip-bilingual-check)." >&2
else
  BILINGUAL_TOOLS="$(mktemp -d)"
  if ! git archive --format=tar HEAD tools/win95-bilingue-check.mjs tools/win95-bilingue-allowlist.json | tar -x -C "$BILINGUAL_TOOLS"; then
    rm -rf "$BILINGUAL_TOOLS" "$TMP"
    echo "✗ Despliegue bloqueado: no se pudo leer el control bilingüe del commit." >&2
    exit 1
  fi
  BILINGUAL_STATUS=0
  node "$BILINGUAL_TOOLS/tools/win95-bilingue-check.mjs" --root "$TMP" || BILINGUAL_STATUS=$?
  rm -rf "$BILINGUAL_TOOLS"
  if [ "$BILINGUAL_STATUS" -ne 0 ]; then
    rm -rf "$TMP"
    echo "✗ Despliegue bloqueado por el control bilingüe de Win95. No se ha publicado nada." >&2
    echo "  Corrige los textos indicados y vuelve a hacer commit." >&2
    echo "  Solo para emergencias: ./deploy.sh --skip-bilingual-check" >&2
    exit "$BILINGUAL_STATUS"
  fi
fi
rm -f "$TMP/tools/win95-bilingue-check.mjs" "$TMP/tools/win95-bilingue-allowlist.json" "$TMP/docs/win95-control-bilingue.txt"


# SEGURIDAD (09-11-2026, auditoría PortAventuraNeXT, aprobado por Carlos): fuera de lo publicado el
# censo con IP/MAC/SSH (se publica saneado más abajo), las tareas internas, el código
# de servidor y los scripts de operación. Siguen en el repo; solo dejan de servirse en www.
rm -f "$TMP/machines.json" "$TMP/docs/machines.json" "$TMP"/data/machines.json* "$TMP/data/tasks.json" \
      "$TMP"/fleet-control/fleet.json* "$TMP"/*.py "$TMP"/*.sh "$TMP/HANDOFF.md" "$TMP/docs/CONSEJO-TOKEN.md"
rm -f "$TMP/fold-nube.fixture.mjs"
rm -rf "$TMP/ops" "$TMP/src" "$TMP/workers" "$TMP/.wrangler" "$TMP/chatgpt-bridge"
rm -f "$TMP"/fleet/*.py "$TMP"/fleet/*.sh
# PUERTA DE SERVIDOR (Jony, 20-11-2026 · OK Carlos): tampoco salen copias de seguridad (el censo
# viejo con IP/MAC/SSH estaba en backups/), el código de servidor de FleetControl (el navegador solo
# usa machine-id.js), el código del servidor MCP, los diarios y notas .md, ni los tests.
rm -rf "$TMP/backups" "$TMP/mcp/server" "$TMP/fleet-control/dgx" "$TMP/fleet-control/windows-capture-agent"
find "$TMP/fleet-control" -type f ! -name 'machine-id.js' -delete 2>/dev/null || true
find "$TMP" -type f \( -name '*.test.js' -o -name '*.test.mjs' -o -name '*.spec.js' -o -name '*.bak' \) -delete
find "$TMP/diario" "$TMP/docs" -type f -name '*.md' ! -name 'mcp-evidencia-encargos.md' -delete 2>/dev/null || true
rm -f "$TMP/README.md" "$TMP"/*.md
# El censo se publica SANEADO (solo lo que pintan los paneles: nada de IP, MAC, SSH, FQDN ni notas).
python3 - "$TMP" <<'CENSO'
import json, pathlib, sys
raiz = pathlib.Path(sys.argv[1]); repo = pathlib.Path(".")
PUBLICOS = ("id","name","member","role","machineRole","status","lastSeen","unitType","color","platform","location")
for rel in ("machines.json", "data/machines.json", "docs/machines.json"):
    try: d = json.loads((repo / rel).read_text(encoding="utf-8"))
    except Exception: continue
    out = {"team": d.get("team",""), "updatedAt": d.get("updatedAt"),
           "machines": [{k: m[k] for k in PUBLICOS if isinstance(m, dict) and m.get(k) is not None} for m in d.get("machines", [])]}
    dst = raiz / rel; dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("  ✓ censo publicado saneado (sin IP/MAC/SSH)")
CENSO

# CORPUS DEL HACKEO · modo CÓDIGO (GrokBot, 07-10-2026). Código real de los 13 proyectos AdmiraNeXT
# (repos públicos, sin secretos: ver tools/hackeo-corpus.py) generado en
# cada despliegue en control/hackeo-corpus/. No se versiona. Si falla, el HACKEO cae al
# código de la propia web, como antes, y el despliegue sigue.
# Nunca esperar credenciales (el Git Credential Manager de Windows puede colgar el deploy).
# Si falla o supera 180s, el sitio se publica igual, sin corpus.
# Carlos 22-dic-2026 (t567u): desde AdmiraNeXT03 (Git Bash) clonar los 14 repos desde cero tarda ~274 s y el
# limite de 180 s lo mataba: se publicaba SIN corpus y el HACKEO salia «sin codigo disponible», 412 lineas y
# sin niveles Go/Rust/ASM. Ahora: clones persistentes (solo fetch superficial en cada deploy) y limite de 600 s.
export HACKEO_REPOS_DIR="${HACKEO_REPOS_DIR:-$HOME/.admira-hackeo-repos}"
mkdir -p "$HACKEO_REPOS_DIR" 2>/dev/null || true
ADMIRA_CORPUS_TIMEOUT="${ADMIRA_CORPUS_TIMEOUT:-600}"
_corpus_ok=0
export GIT_TERMINAL_PROMPT=0
export GCM_INTERACTIVE=never
export GIT_ASKPASS=true
if [ "${ADMIRA_REGENERAR_CORPUS:-1}" = "0" ]; then
  echo "  · regeneración opcional del corpus omitida; se usará el código de la web"
elif command -v timeout >/dev/null 2>&1; then
  if timeout --signal=KILL "$ADMIRA_CORPUS_TIMEOUT" python3 tools/hackeo-corpus.py "$TMP/control/hackeo-corpus"; then
    _corpus_ok=1
  fi
else
  if python3 tools/hackeo-corpus.py "$TMP/control/hackeo-corpus"; then
    _corpus_ok=1
  fi
fi
unset GIT_TERMINAL_PROMPT GCM_INTERACTIVE GIT_ASKPASS
if [ "$_corpus_ok" -eq 1 ]; then :; else
  echo "  ⚠ corpus del HACKEO no generado — el modo CÓDIGO usará el código de la web" >&2
  rm -rf "$TMP/control/hackeo-corpus"
fi
unset _corpus_ok

# EL SELLO, ANTES DE PUBLICAR (MorfeoMacMini, 10-08-2026 · normas 07/08/09). admira.live
# no publicaba ningun /version.json, asi que admiranext.com/webmaster no podia leer que
# corre aqui ni quien lo puso: salia «sin portada». El sello se GENERA, no se teclea, y
# se firma con quien publica — no se hereda la firma anterior.
: "${ADMIRA_RELEASE_AGENT:?Define ADMIRA_RELEASE_AGENT (ej. MorfeoMacMini)}"
# En Windows, CPython no incluye la base IANA (Europe/Madrid). En los Mac ya está
# en el sistema: este chequeo no instala nada. El paquete tzdata no imprime secretos.
if ! python3 -c "from zoneinfo import ZoneInfo; ZoneInfo(\"Europe/Madrid\")" >/dev/null 2>&1; then
  echo "  ⚠ este Python no tiene Europe/Madrid (típico en Windows); instalo tzdata en el usuario"
  python3 -m pip install --user --quiet tzdata
fi
: "${ADMIRA_RELEASE_MACHINE:?Define ADMIRA_RELEASE_MACHINE (ej. MacMini)}"
# 15-10-2026 (MorfeoMacMini): hasta hoy el sello se COPIABA del <meta> de control/index.html y,
# si nadie lo subía a mano, producción volvía a anunciar la publicación anterior (salió
# «v.14.10.2026.r48.08:15» el 15-10 con contenido nuevo). Ahora se genera de verdad con la fecha y
# hora de Madrid y el número siguiente al publicado (tools/sello-siguiente.py). El <meta> del repo
# solo cuenta si alguien lo ha subido por encima del publicado.
SELLO_REPO="$(sed -n 's/.*admiranext-version" content="AdmiraNeXT \(v\.[^"]*\)".*/\1/p' control/index.html | head -1)"
[ -n "$SELLO_REPO" ] || { echo "✗ falta el <meta admiranext-version> en control/index.html" >&2; exit 1; }
VERSION_PUBLICADA="$(curl -s --max-time 15 -A "Mozilla/5.0" https://www.admira.live/version.json 2>/dev/null || true)"
PUBLICADO="$(printf '%s' "$VERSION_PUBLICADA" | jq -r '.version // empty' 2>/dev/null || true)"
GIT_PUBLICADO="$(printf '%s' "$VERSION_PUBLICADA" | jq -r '.gitFull // .git // empty' 2>/dev/null || true)"
read -r SELLO NOVEDADES_CLAVE < <(python3 tools/sello-siguiente.py "$PUBLICADO" "$SELLO_REPO") || true
[ -n "${SELLO:-}" ] || { echo "✗ no se pudo generar el sello (publicado: ${PUBLICADO:-?} · repo: $SELLO_REPO)" >&2; exit 1; }
echo "  ✓ sello generado: $SELLO (publicado: ${PUBLICADO:-sin leer} · repo: $SELLO_REPO)"
GIT="$(git rev-parse HEAD)"; SUCIO=true; [ -z "$(git status --porcelain)" ] && SUCIO=false
# Novedades del sello (Carlos 2026-10-05): novedades.json[sello] o .default → version.json
NOVEDADES_JSON='[]'
if [ -f novedades.json ]; then
  # Las novedades del sello del repo solo valen si ese sello es nuevo (NOVEDADES_CLAVE ≠ «-»):
  # si es el de la publicación anterior, sus novedades ya salieron y no se repiten.
  # Sin novedades propias de este sello: los títulos de los commits desde lo publicado (lo que de
  # verdad sale ahora), antes que el «default», que es de una publicación concreta y se repetiría.
  COMMITS_JSON='[]'
  if [ -n "$GIT_PUBLICADO" ] && git cat-file -e "$GIT_PUBLICADO^{commit}" 2>/dev/null; then
    COMMITS_JSON="$(git log --no-merges --format=%s "$GIT_PUBLICADO..HEAD" | jq -R -s -c 'split("\n") | map(select(length>0)) | .[0:6]')"
    # Mismo commit que lo publicado (se republica): se conservan sus novedades.
    [ "$COMMITS_JSON" = "[]" ] && COMMITS_JSON="$(printf '%s' "$VERSION_PUBLICADA" | jq -c '.novedades // [] | if type=="array" then . else [] end' 2>/dev/null || echo '[]')"
  fi
  NOVEDADES_JSON="$(jq -c --arg v "$SELLO" --arg r "$NOVEDADES_CLAVE" --argjson c "$COMMITS_JSON" '
    if type=="object" then
      (.[$v] // (if $r != "-" then .[$r] else null end) // (if $c != [] then $c else null end) // .default // .novedades // [])
    elif type=="array" then .
    else [] end
    | if type=="array" then . else [] end
    | map(tostring) | map(select(length>0)) | .[0:6]
  ' novedades.json 2>/dev/null || echo '[]')"
fi
[ -n "$NOVEDADES_JSON" ] || NOVEDADES_JSON='[]'
jq -n --arg v "$SELLO" --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
   --arg a "$ADMIRA_RELEASE_AGENT" --arg m "$ADMIRA_RELEASE_MACHINE" \
   --arg g "$GIT" --argjson d "$SUCIO" --argjson n "$NOVEDADES_JSON" \
   '{version:$v,deployedAt:$t,deployer:$a,machine:$m,signature:($a+" · "+$m),git:$g,gitShort:($g[0:7]),gitFull:$g,dirty:$d,novedades:$n}' \
   > "$TMP/version.json"
jq --argjson check "$BILINGUAL_CHECK" '. + {bilingualCheck:$check}' "$TMP/version.json" > "$TMP/version.bilingue.json"
mv "$TMP/version.bilingue.json" "$TMP/version.json"
echo "  ✓ $SELLO · $ADMIRA_RELEASE_AGENT · $ADMIRA_RELEASE_MACHINE"

# Win95: manifiesto de la interfaz con huellas por fichero (2-ene-2027, caché local: solo se descarga lo que cambia).
if [ -f tools/win95-manifest.mjs ]; then
  node tools/win95-manifest.mjs --root "$TMP" --version "$TMP/version.json" --out "$TMP/windows95/win95-manifest.json" || { echo "✗ no se pudo generar windows95/win95-manifest.json" >&2; exit 1; }
fi
if [ "$NOVEDADES_JSON" != "[]" ]; then echo "  ✓ novedades: $NOVEDADES_JSON"; fi

# Historial de releases para Inicio → Ayuda (y admiranext.com/webmaster).
# Se publica /releases.json (público, como /version.json: solo sello, quién, novedades; sin secretos)
# y una copia en /windows95/releases.json. Cada deploy añade el sello nuevo al historial ya publicado.
node tools/win95-releases-append.mjs   --tmp "$TMP"   --version "$TMP/version.json"   --seed windows95/releases.json   --live-url "https://www.admira.live/releases.json"   --live-version-json "${VERSION_PUBLICADA:-}"

# Historial de cambios del repositorio para los resúmenes del Calendario de Win95 (Carlos pt1588u, 13-dic-2026).
node tools/calendario-historial.mjs "$TMP/calendario-historial.json" . || echo "  (sin historial de cambios para el Calendario)"

# Cambios con HORA para el «Diario por horas» del Calendario (Carlos pt1592u, 13-dic-2026): fusiones de PR y commits de main.
node tools/calendario-cambios.mjs "$TMP/calendario-cambios.json" . || echo "  (sin cambios con hora para el Diario del Calendario)"

# Filtro «Demos» del Diario: actualiza el catálogo y las fechas reales de creación de las demos nuevas.
node tools/win95-demos-catalogo.mjs "$TMP/functions/_demos-catalogo.mjs" || echo "  (catálogo de demos guardado en el repositorio)"

# UN SITIO PUBLICADO, UN SOLO SELLO (MorfeoMacMini, 11-08-2026 · normas 07/09).
# El sello de /version.json se leia de control/index.html, pero quien entra en / ve el
# <meta> de index.html: dos ficheros distintos, y acabaron divergiendo. El 11-ago
# /version.json anunciaba v.11.08.2026.r11 mientras la home seguia diciendo que era la
# r1 de la vispera — es decir, produccion declarando una version que ya no era. Un sello
# que contradice a otro no sirve para volver a un punto de retorno, que es justo para lo
# que existe. Aqui se estampa el sello del despliegue en TODO el HTML que sale, y sobre
# la copia temporal: el repo no se toca (nadie pelea por 56 ficheros en cada release) y
# la divergencia deja de ser posible por construccion.
python3 - "$TMP" "$SELLO" <<'PY'
import pathlib, re, sys
raiz, sello = pathlib.Path(sys.argv[1]), sys.argv[2]
meta = '<meta name="admiranext-version" content="AdmiraNeXT %s" />' % sello
rx = re.compile(r'<meta\s+name="admiranext-version"[^>]*>', re.I)
rehecho = anadido = sin_head = 0
for f in sorted(raiz.rglob("*.html")):
    txt = f.read_text(encoding="utf-8", errors="surrogateescape")
    if rx.search(txt):
        nuevo = rx.sub(meta, txt); rehecho += 1
    else:
        cabeza = re.search(r'<head[^>]*>', txt, re.I)
        # sin <head> no hay donde colgarlo: se deja igual antes que romper el documento
        if not cabeza:
            sin_head += 1
            continue
        nuevo = txt[:cabeza.end()] + meta + txt[cabeza.end():]; anadido += 1
    if nuevo != txt:
        f.write_text(nuevo, encoding="utf-8", errors="surrogateescape")
print("  ✓ sello en %d paginas (%d reescritas, %d nuevas)%s"
      % (rehecho + anadido, rehecho, anadido,
         "" if not sin_head else " · %d sin <head>, intactas" % sin_head))
PY

# LA BARRA COMPARTIDA, SELLADA POR CONSTRUCCION (NeoMBP14, 01-09-2026 · norma 09).
# La zona admira.live pisa el Cache-Control de origen con su Browser Cache TTL de 4 h: las dos
# reglas de _headers (admira-bar.js y casa-nav.css, 300 s) viven en admira-live.pages.dev y
# mueren en www — comprobado el 01-09 con el mismo etag en ambos. Ademas el ?v= se venia
# escribiendo A MANO y habia derivado: 40 paginas en v=20260713-r36, 12 en v=20260810-r37,
# 2 en v=20260711-r2 y 1 en v=20260723 — cuatro barras distintas conviviendo en el mismo sitio.
# Aqui se sella el ?v= de los assets compartidos con la version del despliegue, sobre la copia
# temporal: cada release estrena URL en las 56 paginas a la vez, propaga en segundos aunque la
# zona siga cacheando 4 h, y la deriva deja de ser posible. Si alguien pone el Browser Cache TTL
# en "Respect Existing Headers", esto sigue siendo correcto (solo deja de ser imprescindible).
python3 - "$TMP" "$SELLO" <<'PY2'
import pathlib, re, sys
raiz, sello = pathlib.Path(sys.argv[1]), sys.argv[2]
# el sello va en un query param: fuera los dos puntos (norma de sellos en atributos)
version = sello.lstrip("v.").replace(":", "")
# admira-idioma.js (05-10-2026): la home lo enlaza; las subpáginas lo piden desde admira-bar.js
# con el mismo ?v= de la barra, así que basta con sellar aquí su referencia de la home.
ASSETS = ("admira-bar.js", "casa-nav.css", "admira-idioma.js", "auth-gate.js", "live-demo-lectura.js", "fleet-mesh.js")
rx = re.compile(r'((?:src|href)=")([^"]*(?:%s))(?:\?[^"]*)?(")'
                % "|".join(a.replace(".", r"\.") for a in ASSETS))
tocados = sellados = 0
for f in sorted(raiz.rglob("*.html")):
    txt = f.read_text(encoding="utf-8", errors="surrogateescape")
    nuevo, n = rx.subn(lambda m: m.group(1) + m.group(2) + "?v=" + version + m.group(3), txt)
    if n and nuevo != txt:
        f.write_text(nuevo, encoding="utf-8", errors="surrogateescape")
        tocados += 1; sellados += n
if tocados:
    print("  ✓ assets compartidos sellados ?v=%s · %d referencias en %d paginas"
          % (version, sellados, tocados))
else:
    print("  ⚠ no encontre referencias a la barra compartida — revisa el patron")
PY2

# BITÁCORA DEL CALENDARIO (Carlos pt69u, 13-dic-2026): cada publicación queda anotada en el Calendario de Win95 con quién,
# qué PR, cómo volver atrás y qué comprobar. Antes de publicar se apunta el despliegue de producción vigente (el de vuelta
# atrás). Nada de esto es fatal: si falla, se avisa y la publicación sigue (doc: docs/calendario-repositorio.md).
BIT_PREV_ID=""; BIT_PREV_VER="${PUBLICADO:-}"; BIT_VJ="${TMPDIR:-/tmp}/bitacora-version-$$.json"
if [ "${ADMIRA_SIN_BITACORA:-0}" != "1" ]; then
  BIT_PREV_ID="$(npx --yes wrangler pages deployment list --project-name=admira-live --json 2>/dev/null | jq -r '[.[] | select(.Environment == "Production")][0].Id // empty' 2>/dev/null || true)"
  [[ "$BIT_PREV_ID" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] || BIT_PREV_ID=""
  cp "$TMP/version.json" "$BIT_VJ" 2>/dev/null || true
  echo "  ✓ despliegue de producción anterior (vuelta atrás): ${BIT_PREV_ID:-no se pudo leer}"
fi
npx --yes wrangler pages deploy "$TMP" --project-name=admira-live --branch="${ADMIRA_DEPLOY_BRANCH:-main}" --commit-dirty=true
rm -rf "$TMP"
if [ "${ADMIRA_SIN_BITACORA:-0}" != "1" ] && [ -f "$BIT_VJ" ]; then
  BIT_PRS=""
  if [ -n "$GIT_PUBLICADO" ] && git cat-file -e "$GIT_PUBLICADO^{commit}" 2>/dev/null; then
    BIT_PRS="$(git log --format=%s "$GIT_PUBLICADO..HEAD" 2>/dev/null | grep -oE 'Merge pull request #[0-9]+|\(#[0-9]+\)$' | grep -oE '[0-9]+' | sort -un | head -5 | paste -sd, - || true)"
  fi
  node tools/calendario-bitacora-anotar.mjs --desde-release "$BIT_VJ" --prs "$BIT_PRS" --despliegue-anterior "$BIT_PREV_ID" --version-anterior "$BIT_PREV_VER" \
    && echo "  ✓ publicación anotada en la bitácora del Calendario de Win95" \
    || echo "  ⚠ no se pudo anotar la publicación en la bitácora del Calendario (no es fatal; anótala con tools/calendario-bitacora-anotar.mjs)"
  rm -f "$BIT_VJ"
fi
if [ "${ADMIRA_DEPLOY_OAUTH_ONLY:-0}" = "1" ]; then
  for intento in {1..15}; do
    GIT_VIVO="$(curl -fsS --max-time 10 "https://www.admira.live/version.json?verificar=$GIT-$intento" | jq -r '.gitFull // .git // empty' || true)"
    if [ "$GIT_VIVO" = "$GIT" ]; then
      echo "✓ revisión $SELLO verificada en www.admira.live ($GIT)"
      exit 0
    fi
    sleep 4
  done
  echo "✗ www.admira.live/version.json todavía no anuncia $GIT" >&2
  exit 1
fi
# VERIFICACION POST-DESPLIEGUE (NeoMBP14, 01-09-2026). Publicar no es funcionar: se comprueba
# por el camino del usuario (www, no pages.dev) que la barra recien sellada responde 200, y se
# avisa si la zona sigue pisando el Cache-Control de _headers.
# PUERTA DE SERVIDOR (20-11-2026): sin sesión www da 401. Las comprobaciones entran con la llave
# de kiosco de la flota si este equipo la tiene (~/.fleet/admira-live-kiosco.llave, 600; nunca se imprime).
PUERTA_JAR="$(mktemp)"; trap 'rm -f "$PUERTA_JAR"' EXIT
if [ -r "$HOME/.fleet/admira-live-kiosco.llave" ]; then
  curl -s -o /dev/null -c "$PUERTA_JAR" --max-time 20 -G "https://www.admira.live/puerta/kiosco" \
    --data-urlencode "k@$HOME/.fleet/admira-live-kiosco.llave" --data-urlencode "a=/" || true
  sleep 1
fi
SIN_SESION="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://www.admira.live/failover.js?comprobar=$(date +%s)")"
if [ "$SIN_SESION" = "401" ]; then echo "  ✓ puerta de servidor: sin sesión responde 401"; else echo "  ✗ puerta de servidor: sin sesión responde $SIN_SESION (debería ser 401)" >&2; fi
VER_URL="https://www.admira.live/admira-bar.js?v=$(printf '%s' "$SELLO" | sed 's/^v\.//; s/://g')"
sleep 5
VER="$(curl -sI -b "$PUERTA_JAR" -A "Mozilla/5.0" --max-time 20 "$VER_URL" | tr -d '\r')"
VER_CODE="$(printf '%s' "$VER" | sed -n 's|^HTTP/[0-9.]* \([0-9]*\).*|\1|p' | head -1)"
VER_CC="$(printf '%s' "$VER" | sed -n 's/^[Cc]ache-[Cc]ontrol: //p' | head -1)"
if [ "$VER_CODE" = "200" ]; then
  echo "  ✓ barra sellada viva en www ($VER_CODE) · $VER_CC"
  case "$VER_CC" in
    *max-age=300*) ;;
    *) echo "  ⚠ la zona admira.live pisa el Cache-Control de _headers (deberia ser max-age=300)."
       echo "    Arreglo de raiz (1 clic en el panel de Cloudflare): Caching → Configuration →"
       echo "    Browser Cache TTL = «Respect Existing Headers». Mientras tanto, el ?v= sellado cubre." ;;
  esac
else
  echo "  ✗ la barra sellada NO responde en www (codigo: ${VER_CODE:-sin respuesta}) — revisa el deploy" >&2
fi

# El control remoto pide /fleet-control/machine-id.js. Si ese fichero no está en
# este proyecto de Pages, Cloudflare devuelve el HTML de la home (200, ~250 KB)
# y el navegador no ejecuta controlIdFor. GitHub Pages no es este origen.
MID_BODY="$(mktemp)"
MID_META="$(curl -sS -b "$PUERTA_JAR" -A "Mozilla/5.0" --max-time 20 -D - -o "$MID_BODY" "https://www.admira.live/fleet-control/machine-id.js" || true)"
MID_CODE="$(printf '%s' "$MID_META" | sed -n 's|^HTTP/[0-9.]* \([0-9]*\).*|\1|p' | head -1)"
MID_TYPE="$(printf '%s' "$MID_META" | sed -n 's/^[Cc]ontent-[Tt]ype: //p' | head -1 | tr -d '\r')"
MID_HEAD="$(head -c 80 "$MID_BODY" 2>/dev/null || true)"
rm -f "$MID_BODY"
if [ "$MID_CODE" = "200" ] && printf '%s' "$MID_TYPE" | grep -qi javascript && ! printf '%s' "$MID_HEAD" | grep -q '<!DOCTYPE'; then
  if curl -fsS -b "$PUERTA_JAR" -A "Mozilla/5.0" --max-time 20 "https://www.admira.live/fleet-control/machine-id.js" | grep -q 'controlIdFor'; then
    echo "  ✓ machine-id.js es JavaScript y define controlIdFor"
  else
    echo "  ✗ machine-id.js respondió como JS pero no contiene controlIdFor" >&2
    exit 1
  fi
else
  echo "  ✗ machine-id.js no se sirve como JavaScript (codigo: ${MID_CODE:-sin respuesta} · tipo: ${MID_TYPE:-?} · inicio: ${MID_HEAD:-vacío})" >&2
  exit 1
fi

echo "✓ desplegado en https://admira-live.pages.dev (y www.admira.live si el dominio ya apunta aquí)"
