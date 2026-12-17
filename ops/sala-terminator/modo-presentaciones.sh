#!/bin/zsh
# Modo presentaciones · sala de reuniones de Terminator (MacBookAirRosa). Carlos, 10-dic-2026, t1567u.
# Cierra los kioscos previos de la sala y abre dos Chrome en modo kiosco, cada uno con su perfil propio:
#   Philips 86BDL3650Q → el Consejo de admira.live   ·   Pizarra terminator (AirPlay) → digitalsignage.ai
# Localiza cada pantalla por su nombre (NSScreen), porque al reconectar cambian de sitio.
# Login: la primera vez (o cada 20 días) el perfil de la Philips entra por /puerta/kiosco con la llave de
# ~/.fleet/admira-live-kiosco.llave (600, nunca se imprime) y queda con la cookie de kiosco (1 año).
# Uso: modo-presentaciones.sh            → abre las dos y escribe el resultado en JSON por stdout
#      modo-presentaciones.sh --cerrar   → solo cierra los kioscos de la sala
# No toca el Chrome de cada día, ni el canal DS, ni roba el foco (open -g).
set -u
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
BASE="$HOME/.demo-terminator"
LLAVE="$HOME/.fleet/admira-live-kiosco.llave"
URL_CONSEJO="https://www.admira.live/?autonomo=leyendas&tema=admiranext"
URL_DS="https://digitalsignage.ai/"
MARCA="$BASE/philips-kiosco.renovado"
LOG="$BASE/modo-presentaciones.log"
mkdir -p "$BASE"
log() { echo "$(date '+%F %T') $*" >> "$LOG"; }

cerrar() {
  for p in philips pizarra portatil; do pkill -f -- "--user-data-dir=$BASE/$p" 2>/dev/null; done
  for i in 1 2 3 4 5 6; do pgrep -f -- "--user-data-dir=$BASE/(philips|pizarra|portatil)" >/dev/null || return 0; sleep 0.5; done
  for p in philips pizarra portatil; do pkill -9 -f -- "--user-data-dir=$BASE/$p" 2>/dev/null; done
  rm -f "$BASE"/{philips,pizarra,portatil}/Singleton* 2>/dev/null
}

if [ "${1:-}" = "--cerrar" ]; then cerrar; log "cerrados"; echo '{"ok":true,"cerrado":true}'; exit 0; fi

# x,y (arriba-izquierda, como --window-position) y tamaño de la primera pantalla cuyo nombre contiene $1
pantalla() {
  swift -e 'import AppKit
let busca = CommandLine.arguments.last!.lowercased()
let m = NSScreen.screens[0].frame.height
for s in NSScreen.screens where s.localizedName.lowercased().contains(busca) {
  print("\(Int(s.frame.origin.x)),\(Int(m - s.frame.origin.y - s.frame.height)),\(Int(s.frame.width)),\(Int(s.frame.height))"); break }' -- "$1" 2>/dev/null | head -1
}

abrir() { # perfil geometría url
  local perfil="$1" geo="$2" url="$3" x y w h
  IFS=, read -r x y w h <<< "$geo"
  mkdir -p "$BASE/$perfil"
  open -g -n -a "Google Chrome" --args --user-data-dir="$BASE/$perfil" --kiosk --no-first-run --no-default-browser-check \
    --disable-session-crashed-bubble --noerrdialogs --disable-translate --disable-features=Translate,TranslateUI \
    --autoplay-policy=no-user-gesture-required --window-position="$x,$y" --window-size="$w,$h" "$url"
}

cerrar
GP="$(pantalla 86bdl)"; GZ="$(pantalla pizarra)"
RP="sin_pantalla"; RZ="sin_pantalla"; NOTA=""

if [ -n "$GP" ]; then
  DEST="$URL_CONSEJO"
  # Renueva la cookie de kiosco del perfil de la Philips si no hay marca o tiene más de 20 días.
  if [ -r "$LLAVE" ] && { [ ! -f "$MARCA" ] || [ -n "$(find "$MARCA" -mtime +20 2>/dev/null)" ]; }; then
    K="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(open(sys.argv[1]).read().strip(),safe=""))' "$LLAVE")"
    DEST="https://www.admira.live/puerta/kiosco?k=$K&a=%2F%3Fautonomo%3Dleyendas%26tema%3Dadmiranext"
    unset K; touch "$MARCA"; log "philips: renuevo cookie de kiosco"
  elif [ ! -r "$LLAVE" ]; then NOTA="falta la llave de kiosco en este Mac"; fi
  abrir philips "$GP" "$DEST" && RP="ok" || RP="error"
  unset DEST
fi
if [ -n "$GZ" ]; then abrir pizarra "$GZ" "$URL_DS" && RZ="ok" || RZ="error"; fi
sleep 4
# Comprobación real: el proceso de cada kiosco sigue vivo.
[ "$RP" = ok ] && ! pgrep -f -- "--user-data-dir=$BASE/philips" >/dev/null && RP="error"
[ "$RZ" = ok ] && ! pgrep -f -- "--user-data-dir=$BASE/pizarra" >/dev/null && RZ="error"
OK=false; [ "$RP" = ok ] && [ "$RZ" = ok ] && OK=true
log "philips=$RP ($GP) pizarra=$RZ ($GZ) $NOTA"
printf '{"ok":%s,"pantallas":{"philips":"%s","pizarra":"%s"},"nota":"%s"}\n' "$OK" "$RP" "$RZ" "$NOTA"
