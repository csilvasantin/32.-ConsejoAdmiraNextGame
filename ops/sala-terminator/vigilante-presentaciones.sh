#!/bin/zsh
# Vigilante del Modo presentaciones en el MacBookAirRosa (LaunchAgent com.admiranext.modo-presentaciones).
# Cada 3 s pregunta a www.admira.live si Win95 ha pedido el modo presentaciones y, si hay orden, ejecuta
# ~/demo-terminator/modo-presentaciones.sh y manda el acuse. Entra con la cookie de kiosco (solo lectura),
# que saca con la llave de ~/.fleet/admira-live-kiosco.llave; la llave nunca se imprime ni va a ningún log.
set -u
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
API="https://www.admira.live/api/win95/presentaciones"
MAQ="MacBookAirRosa"
BASE="$HOME/.demo-terminator"; JAR="$BASE/vigilante.cookies"; LOG="$BASE/vigilante.log"
LLAVE="$HOME/.fleet/admira-live-kiosco.llave"
LANZ="$HOME/demo-terminator/modo-presentaciones.sh"
mkdir -p "$BASE"; umask 077
log() { echo "$(date '+%F %T') $*" >> "$LOG"; }
entrar() {
  [ -r "$LLAVE" ] || { log "sin llave de kiosco"; return 1; }
  rm -f "$JAR"
  curl -s -o /dev/null -c "$JAR" --max-time 15 -G "https://www.admira.live/puerta/kiosco" \
    --data-urlencode "k@$LLAVE" --data-urlencode "a=/" && chmod 600 "$JAR"
}
log "arranca"
[ -s "$JAR" ] || entrar
while true; do
  R="$(curl -s -b "$JAR" -w '\n%{http_code}' --max-time 15 "$API?maquina=$MAQ")"
  CODE="${R##*$'\n'}"; BODY="${R%$'\n'*}"
  if [ "$CODE" = 401 ]; then log "401 → renuevo cookie de kiosco"; entrar; sleep 3; continue; fi
  ID="$(printf '%s' "$BODY" | python3 -c 'import sys,json
try: d=json.load(sys.stdin); o=d.get("orden") or {}; print(o.get("id",""))
except Exception: print("")' 2>/dev/null)"
  if [ -n "$ID" ]; then
    log "orden $ID → lanzo"
    RES="$("$LANZ" 2>>"$LOG" | tail -1)"
    [ -n "$RES" ] || RES='{"ok":false,"pantallas":{},"nota":"el lanzador no respondió"}'
    ACK="$(printf '%s' "$RES" | ID="$ID" python3 -c 'import sys,json,os
d=json.load(sys.stdin); d["accion"]="acuse"; d["orden"]=os.environ["ID"]; print(json.dumps(d))' 2>/dev/null)"
    curl -s -b "$JAR" -o /dev/null --max-time 15 -H 'content-type: application/json' -d "$ACK" "$API"
    log "acuse $ID: $RES"
  fi
  sleep 3
done
