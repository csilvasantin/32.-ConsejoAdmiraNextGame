# Nuevo mensaje: CLI visible en el Mac destino

Carlos pidió abrir la CLI en el escritorio del MBP14 cuando nadie lo esté utilizando.

El relay mide en el destino `HIDIdleTime`, `IOConsoleUsers` e `IOConsoleLocked`.
Solo solicita abrir Terminal con la consola del mismo usuario, desbloqueada y al
menos 120 segundos sin actividad. Repite la medición inmediatamente antes de abrir.
Si falta un dato o vuelve la actividad, conserva la CLI en segundo plano.
No mueve ventanas, cambia cuentas ni desbloquea equipos.

Reutiliza una única sesión tmux del agente. Si ya tiene un cliente conectado, no abre
otro; si hay varias sesiones coincidentes, no elige arbitrariamente ni crea otra.
Una solicitud de apertura no demuestra que el agente correcto haya recibido el encargo.

## Activación y retorno

Publicar Pages actualiza la ayuda de Nuevo mensaje, pero **no instala el relay**.
En cada hub que genere `deepagentcli`, conservar una copia de
`deepagent-app.js`, instalar solo ese módulo desde este commit, verificar su sintaxis
y reiniciar el servicio real de Fleet Control. No sustituir `server.js` por la copia
del repositorio: puede contener otros cambios no instalados.
Para volver, restaurar la copia del módulo y reiniciar el mismo servicio.
La publicación web conserva además un tag `vuelta-r714-pre-cli-visible-20261220`
para el Webmaster.

## Prueba pendiente en MBP14

No reenviar: bandera Oráculo CLI #8324, bandera Morfeo CLI #8325,
coche Oráculo Desktop #8326, coche Morfeo Desktop #8327.
Recuperar la sesión habitual de Fleet Control si sigue pidiendo Google.
Reintentar únicamente la apertura, comprobar Terminal visible con el equipo inactivo
y esperar acuse/dibujo con identidad, equipo y superficie reales.
No sustituir Oráculo o Morfeo por las cuentas abiertas de Neo o Trinity.
