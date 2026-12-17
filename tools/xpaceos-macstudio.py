"""Puente de salida para el Mac Studio. Sin puertos de escucha ni comandos de texto.

Se configura fuera del repositorio en ~/Library/Application Support/Admira/
XpaceOS/dispositivos.json (0600), mapa de equipo a identificador físico.
Usa la autorización de máquina de Win95. No cambia la configuración,
el volumen, las playlists ni la aplicación instalada en ningún dispositivo.
"""
import json
import os
import pathlib
import re
import subprocess
import time
import urllib.request

BASE = "https://www.admira.live/api/win95/proyeccion-iot"
DIRECTORIO = pathlib.Path.home() / "Library/Application Support/Admira/XpaceOS"
FOLD = "samsung-fold"
DUO = "iphone-duo-fisico"
NUEVO = "iphone-14-pro-max-macstudio"


def privado(path):
    if path.is_symlink() or path.stat().st_uid != os.getuid() or path.stat().st_mode & 0o077:
        raise PermissionError("Revisa los permisos del fichero local")
    return path.read_text().strip()


def comando(orden, dispositivos):
    equipo, accion = orden.get("equipo"), orden.get("accion")
    serie = dispositivos.get(equipo)
    if not isinstance(serie, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]{6,55}", serie):
        raise ValueError("Sin dispositivo asignado")
    if len(set(dispositivos.values())) != len(dispositivos):
        raise ValueError("Dispositivos duplicados")
    if equipo == FOLD:
        base = ["/opt/homebrew/bin/adb", "-s", serie, "shell", "am", "start"]
        if accion == "proyectar":
            clave = orden.get("salida")
            if not isinstance(clave, str) or not re.fullmatch("[a-f0-9]{32}", clave):
                raise ValueError("Salida no válida")
            return base + ["-a", "android.intent.action.VIEW", "-d", BASE + "#" + clave, "-p", "com.android.chrome"]
        if accion in ("abrir", "volver"):
            return base + ["-n", "tv.admira.player/.MainActivity"]
    if accion == "abrir":
        inicio = ["/usr/bin/xcrun", "devicectl", "device", "process", "launch", "--device", serie, "--"]
        if equipo == DUO:
            return inicio + ["com.admira.windowsios.duo", "-admira.fuente", "tv",
                             "-admira.lidPlayer", "YES", "-admira.pantalla", "iphone-duo"]
        if equipo == NUEVO:
            # NUEVO es la clave USB. El canal de admira.tv es el de win95-xpaceos-canales.mjs.
            return inicio + ["tv.admira.player.ipad", "-admira.pantalla", "iphone14"]
    raise ValueError("Destino o acción no admitidos")


class SinRedirecciones(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def pendientes(llave):
    req = urllib.request.Request(BASE + "?puente=1", headers={
        "Authorization": "Bearer " + llave, "Accept": "application/json",
        "User-Agent": "Admira-XpaceOS-MacStudio/1"})
    with urllib.request.build_opener(SinRedirecciones()).open(req, timeout=7) as r:
        return json.load(r)["ordenes"]


def ejecutar(ordenes, dispositivos, vistos, ahora):
    recientes = {}
    for orden in ordenes:
        if not 0 <= ahora - orden["ts"] <= 45000 or orden["id"] in vistos:
            continue
        vistos[orden["id"]] = ahora
        if orden["equipo"] in (FOLD, DUO, NUEVO):
            recientes[orden["equipo"]] = orden
    for equipo, orden in recientes.items():
        try:
            args = comando(orden, dispositivos)
            r = subprocess.run(args, stdin=subprocess.DEVNULL, capture_output=True, timeout=14, check=False)
            fallo = r.returncode or b"Error:" in r.stdout
            print(equipo, "Fallo de apertura" if fallo else "Orden cursada, falta señal", flush=True)
        except (ValueError, OSError, subprocess.TimeoutExpired):
            print(equipo, "No se pudo abrir la aplicación", flush=True)


def main():
    origen = pathlib.Path.home() / ".agents-comms/.win95-control-token"
    llave = os.environ.get("WIN95_CONTROL_SECRET") or privado(origen)
    if len(llave) < 32:
        raise ValueError("Falta autorización de Win95")
    vistos = {}
    while True:
        try:
            dispositivos = json.loads(privado(DIRECTORIO / "dispositivos.json"))
            ordenes = pendientes(llave)
            ahora = int(time.time() * 1000)
            vistos = {k: v for k, v in vistos.items() if ahora - v < 120000}
            ejecutar(ordenes, dispositivos, vistos, ahora)
        except (ValueError, OSError, KeyError, TypeError):
            print("No se pudo consultar la cola de Win95", flush=True)
        time.sleep(5)


if __name__ == "__main__":
    main()
