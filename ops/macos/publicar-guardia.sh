#!/bin/bash
# Vigilante de publicación: audita y, si un PR de admira.live lleva más de 3 h
# listo (mergeable, CI verde), lo mergea y publica con deploy.sh y punto de retorno.
set -euo pipefail
export PATH="$HOME/.local/bin:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
LOG="$HOME/.fleet/logs/publicar-guardia.log"
mkdir -p "$HOME/.fleet/logs"
# Worktree dedicado, siempre en origin/main (no toca otros checkouts).
WT="$HOME/worktrees/consejo-guardia"
SRC="${CONSEJO_REPO:-$HOME/32.-ConsejoAdmiraNextGame}"
if [ ! -d "$WT/.git" ] && [ ! -e "$WT/.git" ]; then
  mkdir -p "$HOME/worktrees"
  if [ -d "$SRC/.git" ]; then
    git -C "$SRC" fetch origin main --prune --quiet || true
    git -C "$SRC" worktree add "$WT" origin/main >/dev/null 2>&1 || git clone --branch main "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame.git" "$WT"
  fi
fi
cd "$WT"
git fetch origin main --prune --quiet
git checkout -q --detach origin/main
{
  echo "======= $(date '+%Y-%m-%d %H:%M:%S %Z') ======="
  node tools/publicar-guardia.mjs --auto --hours 3
} >>"$LOG" 2>&1
# rota si pasa de 2 MiB
if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 2000000 ]; then
  mv "$LOG" "$LOG.1"
fi
