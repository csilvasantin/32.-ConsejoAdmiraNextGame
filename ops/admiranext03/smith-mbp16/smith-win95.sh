#!/bin/bash
# smith-win95.sh — sesión tmux «smith-win95»: la CLI de Smith (Grok CLI, equipo de Jobs) que ejecuta los encargos
# que Mira le manda desde AdmiraNeXT03 (encargo-smith.ps1). Carlos t499u, 3-dic-2026.
# Cola: ~/.fleet/smith-encargos/<id>.encargo  → <id>.estado (en_curso|done|blocked) y <id>.respuesta.
# Todo ocurre a la vista en este pane (norma en vivo); AdmiraNeXT03 lo ve en solo lectura con `tmux attach -r`.
# Solo lanza un encargo a la vez, sin reintentos. No imprime claves.
export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
D="$HOME/.fleet/smith-encargos"; mkdir -p "$D"
GO="$HOME/Claude/admira-vault/grok-go.sh"
MAXTURNS="${SMITH_MAX_TURNS:-4}"
clear
printf '\033[1;35m  SMITH · Grok CLI · equipo de Jobs · MacBookPro16\033[0m\n'
printf '  cola de encargos de AdmiraNeXT03 (solo lectura desde allí) · %s\n\n' "$(date '+%d-%m-%Y %H:%M')"
while true; do
  for f in "$D"/*.encargo; do
    [ -e "$f" ] || continue
    id="$(basename "$f" .encargo)"
    [ -e "$D/$id.estado" ] && continue
    echo en_curso > "$D/$id.estado"
    ini="$(date '+%H:%M:%S')"
    printf '\033[1;36m━━ ENCARGO %s · inicio %s (Madrid) ━━\033[0m\n' "$id" "$ini"
    sed 's/^/  │ /' "$f"
    printf '\033[1;36m━━ Smith responde ━━\033[0m\n'
    "$GO" -p "$(cat "$f")" --max-turns "$MAXTURNS" 2>&1 | tee "$D/$id.respuesta"
    rc=${PIPESTATUS[0]}
    if [ "$rc" = 0 ] && [ -s "$D/$id.respuesta" ]; then echo done > "$D/$id.estado"; else echo blocked > "$D/$id.estado"; fi
    printf '\n\033[1;36m━━ FIN %s · %s · rc=%s · %s ━━\033[0m\n\n' "$id" "$(cat "$D/$id.estado")" "$rc" "$(date '+%H:%M:%S')"
  done
  sleep 2
done
