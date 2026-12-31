#!/bin/bash
# Vigilante de máquina de admira.live · macOS (puente de máquinas de Win95, Carlos 31-12-2026 11:51).
# Uso:
#   bash vigilante-mac.sh --instalar --maquina MacBookPro16 --codigo XXXXXXXX
#   bash vigilante-mac.sh --bucle        (lo lanza launchd)
#   bash vigilante-mac.sh --estado
#   bash vigilante-mac.sh --desinstalar
# Consulta admira.live cada pocos segundos con su token propio, ejecuta los trabajos en cola y devuelve
# stdout, stderr y código. Nunca reinicia, nunca oculta el cursor y nunca borra datos.
set -u
BASE="https://www.admira.live/api/win95/maquinas"
VERSION="1.0"
DIR="$HOME/.admira/vigilante"
TOKEN_F="$DIR/token"
CONF_F="$DIR/maquina"
LOG="$DIR/vigilante.log"
LABEL="live.admira.vigilante-maquina"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

log() { mkdir -p "$DIR"; if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 524288 ]; then mv -f "$LOG" "$LOG.old"; fi; echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

prohibido() {
  C="$1" M="$2" python3 - <<'PY'
import os, re, sys
c = os.environ.get("C", ""); m = os.environ.get("M", "")
reglas = [
  (r"\brm\s+(?:-[a-z]*\s+)*-[a-z]*r", "borrado recursivo (rm -r)"),
  (r"\bfind\b[^|;&]*\s-delete\b", "borrado con find -delete"),
  (r"\bremove-item\b[^|;&]*-recurse", "borrado recursivo"),
  (r"(?:^|[\s;&|(])(?:rd|rmdir)\s+/s\b|(?:^|[\s;&|(])del\s+/[a-z]*s\b", "borrado recursivo"),
  (r"\bformat(?:-volume)?\s+[a-z]:", "formateo de disco"),
  (r"\b(?:mkfs(?:\.[a-z0-9]+)?|diskpart|clear-disk)\b", "formateo de disco"),
  (r"\bdiskutil\s+(?:erase\w*|reformat|partitiondisk)", "borrado de disco"),
  (r"\bdd\b[^|;&]*\bof=/dev/", "escritura directa en disco"),
  (r"\bgit\s+clean\b[^|;&]*-[a-z]*f", "borrado de ficheros (git clean)"),
  (r"cursor\s*:\s*none|showcursor\s*\(\s*(?:false|0)|\bunclutter\b|hidecursor|hide[-_ ]?cursor|ocultar[-_ ]?cursor|setsystemcursor", "ocultar el cursor del ratón"),
  (r"\.(?:env|pem|key|p12|pfx|keychain(?:-db)?)\b|\bid_(?:rsa|ed25519|ecdsa|dsa)\b", "lectura de ficheros de claves"),
  (r"credential|secret|\btokens?\b|api[_-]?key|password|passwd|contrase", "lectura de claves, tokens o secretos"),
  (r"\bprintenv\b|(?:^|[\s;&|(])env\s*(?:$|[|;&)])|\$[A-Za-z_]*(?:token|secret|key|pass)", "volcado de variables de entorno"),
  (r"\bsecurity\s+(?:find-\w+-password|dump-keychain|export)\b|\b(?:cmdkey|vaultcmd)\b|\bwrangler\s+secret\b", "lectura del llavero o credenciales"),
  (r"vigilante/token|\.admira/vigilante", "lectura del token del vigilante"),
  (r"carlos-silva-info|carlossilva\.info|/consejeros?(?:\.html|/|\b)", "zona superprotegida"),
]
motivo = ""
for patron, mo in reglas:
    if re.search(patron, c, re.I):
        motivo = mo; break
if not motivo and re.search(r"\b(?:shutdown|reboot|halt|poweroff)\b|osascript[^|;&]*(?:shut\s*down|restart)", c, re.I):
    if m in ("MacStudio", "MacMini") or re.search(r"mac\s*-?\s*(?:studio|mini)", c, re.I):
        motivo = "apagado o reinicio de un pilar (Mac Studio / Mac Mini)"
if motivo:
    print(motivo); sys.exit(0)
sys.exit(1)
PY
}

pedir() { # metodo ruta [cuerpo]
  local m="$1" r="$2" b="${3:-}"
  if [ -n "$b" ]; then
    curl -sS -m 40 -X "$m" -H "Authorization: Bearer $(cat "$TOKEN_F")" -H "Content-Type: application/json" --data-binary "$b" "$BASE$r"
  else
    curl -sS -m 40 -X "$m" -H "Authorization: Bearer $(cat "$TOKEN_F")" "$BASE$r"
  fi
}

instalar() {
  local maq="" cod=""
  while [ $# -gt 0 ]; do case "$1" in --maquina) maq="$2"; shift 2;; --codigo) cod="$2"; shift 2;; *) shift;; esac; done
  [ -n "$maq" ] && [ -n "$cod" ] || { echo "Uso: --instalar --maquina <nombre> --codigo <código>"; exit 2; }
  command -v curl >/dev/null && command -v python3 >/dev/null || { echo "Hacen falta curl y python3."; exit 1; }
  mkdir -p "$DIR" "$HOME/Library/LaunchAgents"; chmod 700 "$DIR"
  local self; self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
  if [ "$self" != "$DIR/vigilante-mac.sh" ]; then cp "$self" "$DIR/vigilante-mac.sh"; fi
  chmod 700 "$DIR/vigilante-mac.sh"
  local cuerpo resp
  cuerpo="$(MAQ="$maq" COD="$cod" HOSTN="$(scutil --get ComputerName 2>/dev/null || hostname)" python3 -c 'import json,os;print(json.dumps({"accion":"canjear","codigo":os.environ["COD"],"maquina":os.environ["MAQ"],"os":"macos","hostname":os.environ["HOSTN"]}))')"
  resp="$(curl -sS -m 30 -X POST -H "Content-Type: application/json" --data-binary "$cuerpo" "$BASE")"
  if ! printf '%s' "$resp" | python3 -c 'import json,sys
d=json.load(sys.stdin)
if not d.get("ok") or not d.get("token"): sys.stderr.write("Alta rechazada: "+str(d.get("error"))+"\n"); sys.exit(1)
open(sys.argv[1],"w").write(d["token"]); open(sys.argv[2],"w").write(d["maquina"])' "$TOKEN_F" "$CONF_F"; then
    echo "No se pudo dar de alta el vigilante (código caducado, usado o incorrecto)."; exit 1
  fi
  chmod 600 "$TOKEN_F"
  cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$DIR/vigilante-mac.sh</string><string>--bucle</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>StandardOutPath</key><string>$DIR/launchd.out</string>
  <key>StandardErrorPath</key><string>$DIR/launchd.err</string>
</dict></plist>
PL
  launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST" 2>/dev/null || launchctl load -w "$PLIST"
  sleep 4
  echo "Vigilante instalado en $(cat "$CONF_F") · launchd $LABEL: $(launchctl list 2>/dev/null | grep -c "$LABEL") · token guardado solo en este Mac"
  log "instalado en $(cat "$CONF_F")"
}

bucle() {
  [ -s "$TOKEN_F" ] && [ -s "$CONF_F" ] || { echo "Vigilante sin alta."; exit 1; }
  local MAQ; MAQ="$(cat "$CONF_F")"
  mkdir -p "$DIR/trabajos"
  if ! mkdir "$DIR/bucle.lock" 2>/dev/null; then
    local p; p="$(cat "$DIR/bucle.lock/pid" 2>/dev/null || echo)"
    if [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then exit 0; fi
    rm -rf "$DIR/bucle.lock"; mkdir "$DIR/bucle.lock" 2>/dev/null || exit 0
  fi
  echo $$ > "$DIR/bucle.lock/pid"
  trap 'rm -rf "$DIR/bucle.lock"' EXIT
  log "vigilante iniciado en $MAQ"
  local ultimo_latido=0
  while true; do
    local ahora; ahora="$(date +%s)"
    if [ $((ahora - ultimo_latido)) -ge 20 ]; then
      local lb; lb="$(VERSION="$VERSION" python3 -c 'import json,os,socket;print(json.dumps({"tipo":"latido","os":"macos","hostname":socket.gethostname(),"version":os.environ["VERSION"]}))')"
      pedir POST "" "$lb" >/dev/null 2>&1 && ultimo_latido=$ahora
    fi
    local q; q="$(pedir GET "?cola=1" 2>/dev/null || true)"
    local campos; campos="$(printf '%s' "$q" | python3 -c 'import json,sys
try: d=json.load(sys.stdin)
except Exception: sys.exit(0)
t=d.get("trabajo")
if t and t.get("id"):
  print(t["id"]); print(int(t.get("timeout") or 60)); print(t.get("comando") or "")' 2>/dev/null || true)"
    if [ -n "$campos" ]; then
      local id to cmd
      id="$(printf '%s\n' "$campos" | sed -n 1p)"; to="$(printf '%s\n' "$campos" | sed -n 2p)"; cmd="$(printf '%s\n' "$campos" | sed -n '3,$p')"
      if [ ! -f "$DIR/trabajos/$id" ]; then
        touch "$DIR/trabajos/$id"
        local motivo="" out="$DIR/trabajos/$id.out" err="$DIR/trabajos/$id.err" cod=0
        if motivo="$(prohibido "$cmd" "$MAQ")"; then
          local rb; rb="$(ID="$id" MO="$motivo" python3 -c 'import json,os;print(json.dumps({"tipo":"resultado","id":os.environ["ID"],"denegado":True,"motivo":os.environ["MO"],"codigo":126,"stdout":"","stderr":"Denegado por el vigilante: "+os.environ["MO"]}))')"
          pedir POST "" "$rb" >/dev/null 2>&1
          log "trabajo $id denegado: $motivo"
        else
          ( /bin/bash -c "$cmd" >"$out" 2>"$err" </dev/null; echo $? > "$DIR/trabajos/$id.cod" ) &
          local pid=$! esp=0
          while kill -0 "$pid" 2>/dev/null && [ "$esp" -lt "$to" ]; do sleep 1; esp=$((esp+1)); done
          if kill -0 "$pid" 2>/dev/null; then pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null; echo "Tiempo agotado ($to s)." >> "$err"; echo 124 > "$DIR/trabajos/$id.cod"; fi
          wait "$pid" 2>/dev/null
          cod="$(cat "$DIR/trabajos/$id.cod" 2>/dev/null || echo 1)"
          local rb; rb="$(ID="$id" COD="$cod" python3 -c 'import json,os,sys
o=open(sys.argv[1],errors="replace").read()[-24000:]; e=open(sys.argv[2],errors="replace").read()[-6000:]
print(json.dumps({"tipo":"resultado","id":os.environ["ID"],"codigo":int(os.environ["COD"] or 1),"stdout":o,"stderr":e}))' "$out" "$err")"
          pedir POST "" "$rb" >/dev/null 2>&1
          log "trabajo $id terminado código $cod"
          rm -f "$out" "$err" "$DIR/trabajos/$id.cod"
        fi
        ls -t "$DIR/trabajos" 2>/dev/null | tail -n +200 | while read -r f; do rm -f "$DIR/trabajos/$f"; done
      fi
    fi
    sleep 3
  done
}

case "${1:-}" in
  --instalar) shift; instalar "$@";;
  --bucle) bucle;;
  --estado) echo "máquina: $(cat "$CONF_F" 2>/dev/null || echo sin alta)"; launchctl list 2>/dev/null | grep "$LABEL" || echo "launchd: no cargado"; tail -n 5 "$LOG" 2>/dev/null;;
  --desinstalar) launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || launchctl unload "$PLIST" >/dev/null 2>&1; rm -f "$PLIST"; echo "Vigilante parado y quitado de launchd (los ficheros de $DIR se conservan).";;
  *) echo "Uso: --instalar --maquina <nombre> --codigo <código> | --bucle | --estado | --desinstalar";;
esac
