# #8613 · Captura privada / Private capture

Estado / Status: preparado sin publicar / prepared, unpublished.

## ES

Inicio › Documentos › Demos incluye «Stream Deck · Capturas / Captures». La ventana Demo StreamDeck de Win95 enlaza «Capturas / Captures». El archivo y cada comparativa exigen la sesión existente de Win95, con caché privada y sin recursos externos. Se guardan dos PNG y sus horas UTC durante siete días en RECORTE_KV (o CONSUMOS_KV). No se crea una URL de media pública. La vista lista hasta 100 entradas; revisar volumen antes de programar una frecuencia alta.

El nuevo acceso dedicado `STREAMDECK_TWIN_READ_TOKEN`, de al menos 32 caracteres aleatorios, SOLO autoriza GET al endpoint `/api/win95/streamdeck-comparativa?live=1`. No es una cuenta de Carlos ni una sesión Win95; no autoriza el archivo, administración ni otros endpoints. El servidor obtiene exclusivamente la cara del perfil desde una URL fija mediante `STREAMDECK_LECTURA_KEY`, nunca desde URLs del cliente. El HTML servido es inerte y con CSP sandbox, sin botones, scripts ni mandos. Representa el atlas de perfil que utiliza el gemelo de ainimation.studio; **no captura la escena 3D completa**. Tampoco es una foto física ni detecta iconos dinámicos HID ausentes del puente.

`STREAMDECK_CAPTURE_WRITE_TOKEN` es otra credencial dedicada: solo POST de comparativas validadas. Debe ser distinta; una configuración con ambas iguales rechaza escrituras. No funciona como sesión Win95. Los nombres de secretos se documentan, sus valores nunca se guardan en código, encargos, argumentos ni imágenes. Proponer credenciales nuevas desde el gestor de secretos; su creación/configuración en producción queda pendiente de aprobación. Rotar eliminando/sustituyendo ambos secretos revoca estos accesos.

Recolector preparado:

```
node tools/streamdeck-comparativa.mjs physical.png private-directory --visible
```

Lee las dos credenciales dedicadas del entorno. Requiere una foto PNG de cámara real del Stream Deck con mtime de menos de diez segundos; el mtime es una comprobación operativa, no una atestación del sensor. Un proceso de cámara deberá producirla, encuadrar solo el dispositivo y excluir secretos. No sustituirla por el atlas. Abre un navegador VISIBLE y limpio para capturar el visor aislado: requiere una ventana de captura autorizada, porque en MacStudio no se permite tocar el foco actual. No se ha ejecutado. Guarda los originales y un JSON fechado con permisos locales restrictivos, y sube la pareja privada. Las dos imágenes deben distar diez segundos como máximo. No afirma sincronía: la comparación es visual y requiere revisión. El archivo JSON contiene las dos imágenes; no contiene credenciales. Usar un directorio dedicado privado, no uno compartido o público. Capturas sensibles se rechazan operacionalmente antes de ejecutar; el servidor no hace OCR.

Pendiente: conectar cámara real; ajustar encuadre; preparar y aprobar secretos; validar imagen real y sesión; captura Highscore inicial/final; acordar si hace falta escena 3D exacta en vez del atlas. La programación periódica del recolector NO está instalada. No abrir navegador ni ejecutar el recolector hasta autorización de foco. No producción sin Carlos.

Publicación propuesta: revisar PR, ejecutar pruebas, conservar etiqueta `rollback/8613-streamdeck-comparativa-base`, configurar secretos aprobados en el gestor, y SOLO con aprobación de Carlos usar `./deploy.sh` desde MacStudio. Si no está autorizado, mantener sin desplegar. Rollback: usar esa referencia en un worktree limpio y el mismo `./deploy.sh`, bajo aprobación; revocar secretos y borrar el prefijo `streamdeck:comparativa:v1:` si se pide retirar datos. No usar checkout destructivo sobre el árbol compartido.

## EN

Win95 Demo StreamDeck links to the private capture archive. Both the archive and each comparison require an existing Win95 session. Two PNGs and UTC timestamps are retained for seven days in the existing KV, with private cache headers and no public media URL. The dedicated reader capability only permits the live twin GET endpoint. It grants no archive, write, administration or user session access. A separate writer capability only accepts validated comparison uploads. Neither uses Carlos's login. Secret values stay in the secret manager and process environment.

The inert viewer displays the Elgato profile atlas used by the AInimation twin, **not the full 3D scene or a physical photograph**. Dynamic HID/plugin imagery may differ. The collector needs a fresh camera photo, opens a visible clean browser, stores dated private originals and uploads the pair. File mtime is an operational freshness check, not a sensor attestation. Capture timestamps must be within ten seconds. Synchronization remains pending visual review.

Not yet performed: camera integration, real capture, dedicated production credentials, session end-to-end checks, exact 3D-view agreement, Highscore evidence or periodic scheduling. Do not execute the visible collector under the current no-focus restriction. Publish only after Carlos approves, using `./deploy.sh` on MacStudio and the rollback tag above. No production changes have been made.
