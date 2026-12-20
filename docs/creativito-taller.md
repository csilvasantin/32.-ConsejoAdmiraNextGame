# Taller de Creativito

## Vista previa con generación real

Desde la raíz del repo:

```sh
python3 tools/creativito-preview.py --port 8827
```

Abrir http://127.0.0.1:8827/taller-preview.html. Se necesita el CLI `codex` instalado y con sesión iniciada.
El servidor usa esa sesión para generar los encargos libres como datos vectoriales. No copia credenciales al navegador,
no cambia el modelo configurado, y cada petición se ejecuta en una sesión efímera con archivos de trabajo temporales y
herramientas en modo de solo lectura. El navegador recibe únicamente el diseño. Solo se genera al pulsar Diseñar o Enter.

Un servidor estático (`python3 -m http.server`) solo sirve HTML: no puede ejecutar `/api/council/ask-one` y devuelve 501.
Ese era el motivo del error al pedir Adidas. No usarlo para probar encargos libres.

`--engine council` es una opción para equipos que tengan acceso de máquina vigente al motor del Consejo; lee
`COUNCIL_MACHINE_TOKEN`, `CONSUMOS_LECTURAS_TOKEN` o el fichero local estándar. No crea ni imprime credenciales.
En el Mac de la prueba, el motor del Consejo rechazó el acceso disponible; se verificó la generación real con la sesión
local de Codex. No se modificó la autenticación del servicio.

El servidor escucha exclusivamente en 127.0.0.1, limita los archivos servidos, exige un Origin y Host locales válidos
para POST, restringe el tamaño del encargo y permite una sola generación simultánea. No debe exponerse a la red.

## En el escritorio

La versión de producción usa la ruta existente `/api/council/ask-one` con `tipo: "diseno"` y su autorización habitual. Ese canal tiene instrucciones propias para generar JSON vectorial completo, sin heredar las respuestas de una o dos frases de los consejeros. Las llamadas de conversación mantienen sus instrucciones originales. El servidor
local no se despliega en Cloudflare ni envía credenciales a producción. La prueba integrada de ese camino requiere
una sesión válida en Admira 95.

## Comportamiento y comprobación

- Admira y Nike: bocetos locales de demostración.
- Encargos libres: generación real; comprobado en navegador con «Dibuja el logo de adidas».
- Al iniciar otro encargo se retira el dibujo anterior y se oculta Guardar SVG. Un fallo no deja un logo viejo como si
  correspondiera al encargo nuevo.
- Los errores distinguen servidor estático, acceso rechazado, motor no disponible y respuesta incompleta.
- La respuesta se valida como datos (trazos, rectángulos, círculos y texto), sin insertar HTML generado.
- Pruebas: `node --test win95-asistente-diseno.test.mjs`.

## Publicación correctiva

`ADMIRA_REGENERAR_CORPUS=0` permite omitir la regeneración opcional del corpus del modo CÓDIGO durante un despliegue correctivo. El modo CÓDIGO usa entonces el código de la propia web, igual que cuando falla esa regeneración. Por defecto sigue regenerándose. El punto de retorno previo a Creativito es la etiqueta `vuelta-r700-pre-creativito-20261220` (versión r700.08:44, despliegue `9891564d-6ff0-4801-adb0-6020ab65777d`), registrada en la fuente de etiquetas de Webmaster.

## Espera visible en el escritorio

La escena aísla el tamaño de sus SVG frente a la regla general de iconos de los diálogos (32×32). Mientras se espera
al motor, Creativito se anima pensando, muestra una burbuja de ideas y cuenta segundos reales de espera. A partir
de 20 s explica que sigue esperando al motor, sin inventar porcentajes de progreso. Con movimiento reducido, la
burbuja y el contador siguen visibles sin animación.

Cancelar espera interrumpe la espera del navegador y conserva el encargo; no garantiza detener una generación que el
proveedor ya haya recibido. El navegador tiene un límite de 65 s para evitar controles bloqueados indefinidamente.
La entrega, el error, la cancelación y el cambio de asistente detienen el contador y la animación de espera.

Regresión visual: `win95-creativito-escena.browser.test.mjs` ejecuta la escena con la regla de iconos de los diálogos,
comprueba tamaño, pensamiento, contador, cancelación, entrega, límite de espera y movimiento reducido. CI exige Chrome.
