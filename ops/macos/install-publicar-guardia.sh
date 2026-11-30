#!/bin/bash
set -euo pipefail
# Instala el vigilante de publicación en el Mac Studio (launchd, cada 15 min).
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
WT="$HOME/worktrees/consejo-guardia"
mkdir -p "$HOME/worktrees" "$HOME/Library/LaunchAgents" "$HOME/.fleet/logs"
if [ ! -d "$WT/.git" ] && [ ! -e "$WT/.git" ]; then
  git -C "$SRC" fetch origin main --prune --quiet || true
  git -C "$SRC" worktree add "$WT" origin/main || git clone --branch main "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame.git" "$WT"
fi
# Copia el plist; el script se ejecuta desde el worktree (siempre origin/main).
PLIST="$HOME/Library/LaunchAgents/com.admiranext.publicar-guardia.plist"
cp "$SRC/ops/macos/com.admiranext.publicar-guardia.plist" "$PLIST"
launchctl bootout "gui/$(id -u)/com.admiranext.publicar-guardia" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl enable "gui/$(id -u)/com.admiranext.publicar-guardia" 2>/dev/null || true
echo "instalado: $PLIST (cada 15 min, auto-publica a las 3 h)"
