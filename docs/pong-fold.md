# Demo Pong Callao · Fold / encargo #8618

ES: Inicio → Documentos → Demos → Pong Callao · Fold abre la demo privada. Muestra el mando de admira.tv en 360×780 y 720×780 simulados, conserva el turno al cambiar el ancho y permite ES/EN. Esas medidas no son una ficha técnica del Fold 8. El parámetro `demo=1` usa el motor existente con transporte local: sin órdenes a Callao. El enlace «Abrir demo del mando» permite iniciar sesión en admira.tv si el marco no dispone de sesión.

EN: Start → Documents → Demos → Pong Callao · Fold opens the private demo. It embeds the shared controller at simulated folded/unfolded sizes, preserves the turn on width changes, and supports ES/EN. These are sample sizes, not Fold 8 specifications. `demo=1` uses local transport with the real Pong engine and sends no commands to Callao. Open the controller demo in a separate tab to sign in to admira.tv if needed.

Requires the companion `admira-tv` PR on branch `oraculo/8618-pong-fold`; publish the controller first. Physical folding/NFC validation is pending with Carlos.

Checks:

```sh
node --test win95-pong-fold.test.mjs win95-demos-lib.test.mjs
PONG_TV_ROOT=/path/to/admira-tv PONG_CHROME_CHANNEL=chrome node --test win95-pong-fold.browser.cjs
```

Playwright must be installed/resolvable by Node. Omit Chrome channel for Playwright Chromium; optional `PONG_SCREENSHOT_DIR` saves an actual screenshot. The browser test serves the two checkouts locally through intercepted requests and checks the real iframe, resizing, bilingual UI and absence of control API calls.

Rollback tag: `rollback/8618-pong-fold-before-20261230`, base `6b075baf` (green dialogue bubbles merge). Revert this PR's commit on the latest release branch to remove the demo without losing other work. Publish only after Carlos approves, with `./deploy.sh` on Mac Studio (Mac Mini only if Studio is off). Do not merge into main before that approval.
