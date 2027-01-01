#!/bin/bash
# Instala el procesador de formatos como LaunchAgent del usuario, sin ventanas.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
LABEL="com.admiranext.contenidos-formatos"
DEST="$HOME/admira-tube/contenidos-formatos"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOGS="$HOME/Library/Logs/admira-contenidos-formatos"
NODE="$HOME/.local/node/bin/node"
[ -x "$NODE" ] || NODE=/opt/homebrew/bin/node
[ -x "$NODE" ] || NODE=/usr/local/bin/node
[ -x "$NODE" ] || { echo "No se encuentra Node.js" >&2; exit 1; }
if [ ! -x /opt/homebrew/bin/ffmpeg ] || [ ! -x /opt/homebrew/bin/ffprobe ]; then
  /opt/homebrew/bin/brew install ffmpeg
fi
[ -r "$HOME/.config/admira/contenidos-formatos.env" ] || [ -r "$HOME/.config/admira/consumos-lecturas.token" ] || { echo "Falta la credencial de máquina en ~/.config/admira" >&2; exit 1; }
mkdir -p "$DEST" "$LOGS" "$HOME/Library/LaunchAgents"
if [ "$SRC/procesador-formatos.mjs" != "$DEST/procesador-formatos.mjs" ]; then
  if [ -f "$DEST/procesador-formatos.mjs" ]; then cp "$DEST/procesador-formatos.mjs" "$DEST/procesador-formatos.anterior.mjs"; fi
  cp "$SRC/procesador-formatos.mjs" "$DEST/procesador-formatos.mjs"
  cp "$SRC/instalar.sh" "$DEST/instalar.sh"
fi
chmod 700 "$DEST"
chmod 600 "$DEST/procesador-formatos.mjs"
"$NODE" --check "$DEST/procesador-formatos.mjs"
/usr/bin/python3 - "$PLIST" "$LABEL" "$NODE" "$DEST" "$LOGS" "$HOME" <<'PY'
import plistlib,sys
p,label,node,dest,logs,home=sys.argv[1:]
d={
 'Label':label,
 'ProgramArguments':[node,dest+'/procesador-formatos.mjs'],
 'WorkingDirectory':dest,
 'RunAtLoad':True,
 'KeepAlive':True,
 'ThrottleInterval':10,
 'ProcessType':'Standard',
 'StandardOutPath':logs+'/launchd.log',
 'StandardErrorPath':logs+'/launchd.log',
 'EnvironmentVariables':{
   'HOME':home,
   'PATH':'/opt/homebrew/bin:'+home+'/.local/node/bin:/usr/local/bin:/usr/bin:/bin',
   'CONTENIDOS_FFMPEG':'/opt/homebrew/bin/ffmpeg',
   'CONTENIDOS_FFPROBE':'/opt/homebrew/bin/ffprobe',
 }
}
with open(p,'wb') as f: plistlib.dump(d,f)
PY
plutil -lint "$PLIST"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl enable "gui/$(id -u)/$LABEL"
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Instalado $LABEL"
