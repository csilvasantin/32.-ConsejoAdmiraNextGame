# Escritorio por usuario (Win95 Xperience / XpaceOS)

Cada usuario de admira.live tiene su escritorio: posición de iconos, carpetas y su contenido, papelera, apps ocultas y skin.
Lo que quita no vuelve en el siguiente arranque, ni en otro equipo ni en otro navegador.

- **Formato**: JSON versionado (`esquema: admira-win95-escritorio`, `v: 1`). Validación y saneado: `win95-escritorio-lib.mjs`.
- **Servidor**: `GET | PUT | DELETE /api/win95/escritorio` (`functions/api/win95/escritorio.js`). La clave KV es
  `win95:escritorio:v1:<email de la sesión>` en `CHAT_KV` (o `RECORTE_KV`); nunca sale del cuerpo ni de la URL. Máx. 512 KB. PUT exige misma Origin.
- **Cliente**: `assets/xpaceos/escritorio-usuario.js` (`window.Win95Escritorio`). localStorage es la caché y la copia sin conexión:
  `admira-win95-notepad` (carpetas, documentos, papelera), `vuelta95.icons.<usuario>` (posiciones) y `admira-win95-escritorio-meta.<usuario>` (revisión).
  En un mismo navegador cada usuario tiene su almacén (`admira-win95-notepad-de.<usuario>`). Resolución de conflictos: gana lo más reciente; antes de
  pisar lo local se guarda `admira-win95-notepad-respaldo`.
- **Rejilla**: celdas de 78×62 px, columna derecha para Bandeja/Papelera; el arrastre encaja en la celda libre más cercana y los iconos nuevos van al primer hueco.
  Menú del escritorio: *Organizar iconos*, *Alinear iconos*, *Restaurar escritorio por defecto*.
- **Interruptor sin revertir**: `?escritorio=0` (se recuerda) / `?escritorio=1`, o `WIN95_ESCRITORIO_OFF=1` en el proyecto Pages.
- **Requisito de servidor**: un KV (`CHAT_KV` o `RECORTE_KV`) y que el email esté en el directorio/allowlist de `chat-hilo-lib.mjs` (`autorizado`). Sin ellos, el escritorio sigue funcionando solo en local.

## Ejemplo

```json
{
  "esquema": "admira-win95-escritorio", "v": 1, "skin": "win95",
  "escritorio": { "w": 640, "h": 452, "extended": false },
  "iconos": { "browser": { "left": 4, "top": 68, "movido": false }, "fld-1": { "left": 82, "top": 130, "movido": true } },
  "tienda": {
    "v": 2, "seq": 3, "leeme": null,
    "items": [{ "id": "fld-1", "kind": "folder", "name": "Proyectos", "parent": null, "left": 82, "top": 130 }],
    "trash": [{ "def": { "id": "ssaver", "kind": "app", "app": "ssaver", "name": "Protector de pantalla", "left": 564, "top": 192 }, "from": null, "when": "2026-12-05T18:00:00.000Z" }],
    "hidden": {}, "apps": { "ssaver": { "parent": null, "trashed": true } }
  }
}
```
