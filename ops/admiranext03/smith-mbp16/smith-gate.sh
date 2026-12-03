#!/bin/bash
# smith-gate.sh — puerta SSH restringida (command= en authorized_keys) de AdmiraNeXT03 hacia la CLI de Smith.
# Solo 3 verbos:  ver (tmux attach -r, SOLO LECTURA) · encargo <id> (texto por stdin → cola) · estado <id>.
# Cualquier otra cosa se rechaza. Carlos t499u, 3-dic-2026.
export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8   # tmux dibuja bien tildes y rayas
D="$HOME/.fleet/smith-encargos"; mkdir -p "$D"
SES=smith-win95
set -- $SSH_ORIGINAL_COMMAND
verbo="$1"; id="$2"
arrancar() { tmux has-session -t "=$SES" 2>/dev/null || tmux -u new-session -d -s "$SES" -x 140 -y 40 "bash $HOME/.fleet/smith-win95.sh"; }
idok() { printf '%s' "$id" | grep -Eq '^[A-Za-z0-9_-]{4,64}$'; }
case "$verbo" in
  ver)     arrancar; exec tmux -u attach -r -t "=$SES" ;;
  encargo) idok || { echo "id no valido" >&2; exit 2; }
           [ -e "$D/$id.encargo" ] && { echo "ya existe" >&2; exit 3; }
           head -c 8000 > "$D/$id.encargo.tmp" && mv "$D/$id.encargo.tmp" "$D/$id.encargo"; arrancar; echo OK ;;
  estado)  idok || { echo "id no valido" >&2; exit 2; }
           echo "estado=$(cat "$D/$id.estado" 2>/dev/null || echo pendiente)"
           [ -f "$D/$id.respuesta" ] && { echo "--respuesta--"; head -c 4000 "$D/$id.respuesta"; }; exit 0 ;;
  *)       echo "verbo no permitido" >&2; exit 2 ;;
esac
