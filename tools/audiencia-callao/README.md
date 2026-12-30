# Piloto de audiencia DOOH de Callao · Stock 3313

Contrato propuesto para admira.app, pendiente de contrastar con Inspide. Los códigos de inventario son provisionales. El ejemplo contiene únicamente cifras simuladas.

Desde esta carpeta con Node 22, ejecutar en serie con un único escritor y un almacén fuera del directorio web.

    node --test ../../windows95/audiencia/ingesta.test.mjs
    node importar.mjs ../../windows95/audiencia/ejemplo.json RUTA_PRIVADA/almacen.json
    node importar.mjs --schema

Cada lote representa un día local de Madrid y una o dos caras. El almacén conserva la última entrega válida por origen, fecha y cara. Reenviar corrige o sustituye ese registro. No intercambiar el orden de las revisiones. El fichero de salida es una lista de lotes de una cara. La demo de Win95 admite un lote cada vez.

El perfil contiene los impactos estimados en cada hora real desde la medianoche. En marzo se omite la hora inexistente y en octubre se conservan las dos ocurrencias en orden. Los impactos son oportunidades estimadas de exposición al soporte. No acreditan la visualización de una pieza. El alcance es el número estimado de personas distintas en esa cara y día. No sumar alcances entre horas, días o soportes. Frecuencia = impactos / alcance, indefinida si ambos son cero.

El esquema describe la estructura. Usar también ingerir() para comprobar fechas, correspondencia de caras, unicidad, duración del día, sumas y alcance. No enviar identificadores móviles ni trayectorias. Un valor suprimido no es cero y requiere revisión antes de importar. Los datos no están conectados a un servicio de Inspide.
