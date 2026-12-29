#!/usr/bin/env bash
# Regenera el paquete del cliente MTProto de ICQGram Legacy (versiones fijadas).
set -euo pipefail
cd "$(dirname "$0")"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cp adaptador.mjs "$TMP/"
( cd "$TMP" && npm init -y >/dev/null && npm i --silent --ignore-scripts --no-audit --no-fund @mtcute/web@0.32.9 @mtcute/core@0.32.9 @mtcute/wasm@0.32.9 qrcode-generator@2.0.4 esbuild@0.25.12 )
OUT="$PWD/../../icqgram-legacy"
"$TMP/node_modules/.bin/esbuild" "$TMP/adaptador.mjs" --bundle --format=esm --platform=browser --target=es2022 --minify \
  --loader:.wasm=binary --legal-comments=none --log-override:empty-import-meta=silent \
  --banner:js='/*! ICQGram Legacy · incluye mtcute 0.32.9 (MIT, alina sireneva) y qrcode-generator (MIT, Kazuhiko Arase). Ver /icqgram-legacy/LICENCIAS.txt */' \
  --outfile="$OUT/telegram-mtproto.mjs"
{ echo "mtcute 0.32.9"; cat "$TMP/node_modules/@mtcute/web/LICENSE"; echo; echo "qrcode-generator 2.0.4 (MIT) Copyright (c) 2009 Kazuhiko Arase"; echo "QR Code is a registered trademark of DENSO WAVE INCORPORATED."; } > "$OUT/LICENCIAS.txt"
