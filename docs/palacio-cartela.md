# Palacio de la Prensa · Cartela / Brand card

ES: Inicio › Documentos › Demos incluye «Palacio de la Prensa · Cartela / Brand
card». Abre una ventana Win95 con la demo privada de admira.tv. El simulador
permite alternar Stock vacío y una pieza local, en ES/EN. No escribe Stock ni
envía órdenes a pantallas. Tanto la envoltura Win95 como la demo de admira.tv
requieren login en sus respectivos dominios. Publicar primero la funcionalidad
de admira.tv para que el enlace esté disponible.

EN: Start › Documents › Demos opens the private Palacio brand-card simulator in
a Win95 window. It supports empty/content states and ES/EN, without Stock writes
or screen commands. Both domains require login. Publish the companion admira.tv
change first.

Test: `node --test win95-palacio-cartela.test.mjs`.
Rollback: `rollback/8620-palacio-demo-base`.

Las pruebas antiguas `win95-demos.test.mjs` esperan 23 demos, pero la base ya
incluye 24. `win95-documentos-demos.test.mjs` busca un literal de menú que tampoco
está en la base. Se documentan como fallos previos; no se amplía esta entrega
para modificar esos tests.

Producción pendiente de aprobación expresa de Carlos. Usar `./deploy.sh` desde
Mac Studio, o Mac Mini si Studio está apagado; no activar ventanas ni intervenir
en players para esta entrega.
