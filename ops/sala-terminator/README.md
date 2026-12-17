# Sala de reuniones de Terminator · Modo presentaciones

Win95 → Inicio → Configuración → **Modo presentaciones…** (Carlos, 10-dic-2026, t1567u).

1. Win95 hace `POST /api/win95/presentaciones {accion:"lanzar"}` (sesión de persona). Solo encola.
2. En el **MacBookAirRosa** (el portátil de la sala) el LaunchAgent `com.admiranext.modo-presentaciones`
   ejecuta `vigilante-presentaciones.sh`: cada 3 s pregunta por la orden con la cookie de kiosco.
3. Con orden, ejecuta `modo-presentaciones.sh`: cierra los kioscos previos y abre dos Chrome en kiosco
   (perfiles `~/.demo-terminator/philips` y `~/.demo-terminator/pizarra`):
   - Philips 86BDL3650Q → `https://www.admira.live/?autonomo=leyendas&tema=admiranext` (el Consejo).
   - Pizarra terminator (AirPlay) → `https://digitalsignage.ai/`.
4. Manda el acuse; el diálogo de Win95 dice qué quedó en cada pantalla.

Instalación en el Mac: copiar los dos `.sh` a `~/demo-terminator/` (chmod 755), el `.plist` a
`~/Library/LaunchAgents/` y `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.admiranext.modo-presentaciones.plist`.
Requiere la llave de kiosco en `~/.fleet/admira-live-kiosco.llave` (600, nunca se imprime).
Para salir de un kiosco: Cmd+Q sobre su ventana, o `modo-presentaciones.sh --cerrar`.
