# Omarchy en vivo — Omarchy real dentro de Win95 (Carlos, 15-dic-2026)

Qué es: un Omarchy de verdad (Arch + Hyprland) en una VM del **AdmiraNeXT03**, visto y manejado desde una ventana de
Win95 (admira.live/windows95 → Ejecutar → `omarchy real`, o Inicio → Programas → Omarchy (en vivo)).
No es la skin `/omarchy`, que sigue existiendo aparte.

```
navegador ──wss──> www.admira.live/api/win95/omarchy ──(token de Access)──> túnel Cloudflare ──> VM: wayvnc
   noVNC            decide quién entra y cómo                              /control → :6080   /ver → :6081
```

## Quién entra
| Quién | Qué puede |
|---|---|
| Sesión de la puerta (persona o agente) o Google de consejero | Ver y manejar |
| Pase de invitado | Solo ver, y solo si se pone `OMARCHY_INVITADOS=1` (apagado por defecto) |
| Kiosco, dispositivo o sin sesión | Nada (401) |

Es **una sola sesión compartida**: todos ven y mueven el mismo escritorio.

## Estado (15-dic-2026)
- Hecho y probado sin máquina: la ventana de Win95, el visor (noVNC 1.7.0 en `assets/novnc/`), la función
  `functions/api/win95/omarchy.js` y sus pruebas (`win95-omarchy-vivo.test.mjs`). La ventana se ha probado contra un
  servidor VNC de mentira; **contra un Omarchy real, todavía no**.
- Sin probar: `ops/admiranext03/omarchy-vm.ps1` y `ops/omarchy/omarchy-streaming.sh` (escritos desde la nube).
- Mientras falten las variables de Cloudflare, la ventana dice «Omarchy todavía no está conectado» y no abre nada.

## Montaje (en este orden)
1. **VM en el 03** (PowerShell como administrador, desde `ops/admiranext03/`):
   `.\omarchy-vm.ps1 -Estado` → `.\omarchy-vm.ps1 -Crear -Iso C:\…\omarchy-X.Y.Z.iso -Sha256 <hash>` → `.\omarchy-vm.ps1 -Arrancar`.
   La ISO y su SHA-256 salen de https://omarchy.org. Hyper-V necesita Windows Pro/Enterprise; si no está activado, el
   script lo dice y **no** lo activa (pide reiniciar: hacerlo cuando el 03 no emita).
2. **Instalar Omarchy** en la consola de la VM (a mano). Usuario propio para esto y contraseña fuerte que **no** se
   comparte: quien maneja el escritorio no debe poder hacer `sudo`.
3. **Streaming** (dentro de la VM, con `ops/omarchy/omarchy-streaming.sh` copiado): `./omarchy-streaming.sh` y comprobar
   con `./omarchy-streaming.sh --estado` que hay algo en 6080 y 6081.
4. **Túnel** (Cloudflare Zero Trust → Networks → Tunnels → crear túnel «omarchy-vivo»):
   - Nombre público, p. ej. `omarchy-origen.admira.live`, con dos reglas: ruta `^/control` → `http://localhost:6080`
     y ruta `^/ver` → `http://localhost:6081`.
   - En la VM: `./omarchy-streaming.sh --tunel` y pegar el token del túnel.
5. **Access** (Zero Trust → Access): aplicación «self-hosted» para ese nombre público con **una sola política**, de
   tipo *Service Auth*, que admite un token de servicio nuevo («omarchy-vivo»). Sin esa aplicación el túnel queda
   abierto a internet: no seguir hasta tenerla.
6. **Variables en Cloudflare Pages** (proyecto `admira-live`, producción, cifradas): `OMARCHY_ORIGEN`
   (`https://omarchy-origen.admira.live`), `OMARCHY_ACCESS_ID`, `OMARCHY_ACCESS_SECRET`. Volver a publicar.
7. **Aislar la VM** de la red de la oficina: `./omarchy-streaming.sh --aislar` (ufw: deja la puerta de enlace y corta
   el resto de redes privadas). Comprobar desde una terminal de Omarchy que no se llega a ningún equipo de la oficina.

## Huecos conocidos
- **Arranque**: Omarchy cifra el disco y pide la frase en la consola de la VM en cada arranque; hasta teclearla no hay señal.
- **Bloqueo por inactividad**: si Omarchy bloquea la pantalla, por el visor se ve el bloqueo. Hay que desactivarlo en la VM.
- **Tecla Super**: el navegador se queda con muchas combinaciones; por eso la ventana trae botones (Lanzador, Terminal,
  Menú, Atajos, Cerrar ventana).
- **Sin GPU** en la VM: Hyprland pinta por software; animaciones más lentas. Sin audio.
- **Nitidez**: dentro del marco de 640×480 la imagen se reescala; «Pantalla completa» la saca a píxel real.
- **Navegadores viejos**: noVNC 1.7 necesita un navegador reciente; los players antiguos no abrirán el visor.
- El 03 tiene que estar encendido con la VM arrancada; si no, la ventana dice «Sin señal».

## Vuelta atrás
Quitar `OMARCHY_ORIGEN` en Pages y volver a publicar: la ventana vuelve a «no está conectado». Para cortar del todo,
borrar el túnel o apagar la VM (`Stop-VM Omarchy-Vivo`).
