#!/usr/bin/env python3
"""
Ejecutor de energía de Planeta (Carlos t1273u / t1274u / t1280u, 02-12-2026).

Corre en el equipo siempre encendido de la LAN de Planeta, junto al panel de encendido
(panel-encendido-live/panel.py). Solo hace peticiones SALIENTES:
  1. GET  https://www.admira.live/api/win95/energia?cola=1   (llave de máquina)
  2. POST http://<panel local>/encender | /apagar             (X-Panel-Token del panel)
  3. POST https://www.admira.live/api/win95/energia           {tipo: resultado | latido}
No abre puertos ni expone nada a internet. No imprime ni registra llaves, IPs, MACs ni usuarios.

Doble seguro: aunque admira.live mande una orden real, aquí va en simulación salvo que
ADMIRA_ENERGIA_REAL=1 esté en el entorno de este ejecutor (se activa tras el OK de Carlos).
Lista cerrada: solo 01..05 (AdmiraNeXT01–05). Nunca Mac Studio, Mac Mini ni portátiles.

Llaves (600, nunca en el repo):
  ~/.fleet/win95-energia.llave   o, si no existe, ~/.fleet/win95-control.llave
  ~/panel-encendido/token        (la del panel local)
Uso:  python3 energia-ejecutor.py [--una-vez] [--intervalo 5]
"""
import base64, io, json, os, re, sys, time, urllib.request, urllib.error

URL = os.environ.get("ADMIRA_ENERGIA_URL", "https://www.admira.live/api/win95/energia")
PANEL = os.environ.get("ADMIRA_PANEL_URL", "http://127.0.0.1:8787").rstrip("/")
REAL = os.environ.get("ADMIRA_ENERGIA_REAL", "") == "1"
PERMITIDOS = ("01", "02", "03", "04", "05")
MODOS = ("kiosko", "trabajo", "hackeo", "desarrollo")   # t491u: kiosko (Admira.tv) / trabajo (Grok Bot + reparto); t500u: hackeo (emulador de codigo; se para volviendo a trabajo)
ACCIONES = ("encender", "apagar", "apagar_monitor") + MODOS + ("captura",)   # apagar_monitor: solo las pantallas (Carlos, 28-12-2026)


def _leer(ruta):
    ruta = os.path.expanduser(ruta)
    try:
        with open(ruta) as f:
            return f.read().strip()
    except OSError:
        return ""


def llave_admira():
    return os.environ.get("WIN95_ENERGIA_SECRET") or _leer("~/.fleet/win95-energia.llave") or _leer("~/.fleet/win95-control.llave")


def token_panel():
    return _leer(os.environ.get("ADMIRA_PANEL_TOKEN_FILE", "~/panel-encendido/token"))


def limpiar(txt):
    s = str(txt or "")
    s = re.sub(r"\b[\w.-]+@[\w.-]+", "[usuario]", s)
    s = re.sub(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", "[ip]", s)
    s = re.sub(r"\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\b", "[mac]", s)
    return s[:160]


def http(metodo, url, cabeceras, cuerpo=None, timeout=20):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(url, data=datos, method=metodo, headers={"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "admira-energia-ejecutor/1", **cabeceras})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}
    except Exception as e:
        return 0, {"error": type(e).__name__}


def admira(metodo, sufijo="", cuerpo=None):
    return http(metodo, URL + sufijo, {"Authorization": "Bearer " + llave_admira()}, cuerpo)


def panel(metodo, ruta, cuerpo=None, timeout=60):
    return http(metodo, PANEL + ruta, {"X-Panel-Token": token_panel()}, cuerpo, timeout=timeout)


def subir_captura(k):
    """Sube a admira.live la ultima captura REAL del PC (la del vigia del panel). Sin retocar el contenido."""
    req = urllib.request.Request(PANEL + "/captura/%s.jpg" % k, headers={"X-Panel-Token": token_panel()})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            jpg = r.read()
    except Exception:
        return False
    try:  # si hay Pillow, se reduce a 1280 px de ancho (mismo contenido, menos bytes)
        from PIL import Image
        im = Image.open(io.BytesIO(jpg)).convert("RGB")
        im.thumbnail((1280, 720))
        b = io.BytesIO(); im.save(b, "JPEG", quality=78); jpg = b.getvalue()
    except Exception:
        pass
    if not jpg or len(jpg) > 440 * 1024:
        return False
    req = urllib.request.Request(URL + "?captura=" + k, data=jpg, method="PUT",
                                 headers={"Authorization": "Bearer " + llave_admira(), "Content-Type": "image/jpeg", "User-Agent": "admira-energia-ejecutor/1"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


def refrescar_y_subir(pcs):
    """Pide al panel una captura nueva de cada PC y la sube. Devuelve {pc: bool}."""
    panel("POST", "/captura", {"pcs": pcs}, timeout=150)
    return {k: subir_captura(k) for k in pcs}


def ejecutar(orden):
    accion = orden.get("accion")
    pcs = [p for p in (orden.get("pcs") or []) if p in PERMITIDOS]
    simulado = (orden.get("simulado") is not False) or not REAL
    if accion not in ACCIONES or not pcs or len(pcs) != len(orden.get("pcs") or []):
        return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": True, "detalle": "orden rechazada por el ejecutor (fuera de la lista)"}
    if accion == "captura":
        sub = refrescar_y_subir(pcs)
        return {"tipo": "resultado", "id": orden.get("id"), "ok": all(sub.values()), "simulado": False,
                "pcs": {k: {"ok": v, "detalle": "captura real subida" if v else "no se pudo capturar la pantalla"} for k, v in sub.items()}}
    if accion in MODOS:
        # Modo de pantalla: el panel lo ejecuta en cada PC (SSH) y, si fue real, se sube una captura nueva para la Vista previa.
        st, r = panel("POST", "/modo", dict({"modo": accion, "pcs": pcs, "dry": simulado}, **({"ajustes": orden.get("ajustes")} if accion == "hackeo" and isinstance(orden.get("ajustes"), dict) else {})), timeout=200)
        if st != 200:
            return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": simulado, "detalle": "panel local respondió %s" % (st or "sin conexión")}
        por_pc = {k: {"ok": bool((v or {}).get("ok")), "detalle": limpiar((v or {}).get("detalle") or "")} for k, v in (r.get("pcs") or {}).items() if k in pcs}
        if not simulado:
            time.sleep(4)  # que las ventanas terminen de colocarse antes de fotografiar
            try:
                refrescar_y_subir([k for k, v in por_pc.items() if v["ok"]] or pcs)
            except Exception:
                pass
        return {"tipo": "resultado", "id": orden.get("id"), "ok": bool(r.get("ok")) and all(v["ok"] for v in por_pc.values()),
                "simulado": bool(r.get("simulado", simulado)), "pcs": por_pc}
    st, r = panel("POST", "/apagar-monitor" if accion == "apagar_monitor" else "/" + accion, {"pcs": pcs, "dry": simulado})
    if st != 200:
        return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": simulado, "detalle": "panel local respondió %s" % (st or "sin conexión")}
    por_pc = {}
    crudo = r.get("pcs")
    if isinstance(crudo, dict):
        for k, v in crudo.items():
            if k in pcs:
                por_pc[k] = {"ok": bool((v or {}).get("ok")), "detalle": limpiar((v or {}).get("detalle") or "")}
    else:
        for k in pcs:
            por_pc[k] = {"ok": bool(r.get("ok")), "detalle": "señal WoL " + ("simulada" if simulado else "enviada")}
    return {"tipo": "resultado", "id": orden.get("id"), "ok": bool(r.get("ok")) and all(v["ok"] for v in por_pc.values()),
            "simulado": bool(r.get("simulado", simulado)), "pcs": por_pc}


def latido():
    st, r = panel("GET", "/estado")
    if st != 200 or not isinstance(r, dict):
        return None
    # Solo encendido/apagado por código: nada de IP, nombre de host ni usuario.
    return {"tipo": "latido", "pcs": {k: {"on": bool((v or {}).get("on"))} for k, v in r.items() if k in PERMITIDOS}}


ULTIMO = {"t": 0.0, "pcs": None}
LATIDO_CADA = 240  # s; y siempre que cambie el estado (pocas escrituras en KV)


def vuelta():
    l = latido()
    if l and (l["pcs"] != ULTIMO["pcs"] or time.time() - ULTIMO["t"] > LATIDO_CADA):
        st, _ = admira("POST", "", l)
        if st == 200:
            ULTIMO.update(t=time.time(), pcs=l["pcs"])
    st, cola = admira("GET", "?cola=1")
    if st != 200:
        print(time.strftime("%H:%M:%S"), "cola no disponible:", st, flush=True)
        return 0
    n = 0
    for orden in cola.get("pendientes") or []:
        res = ejecutar(orden)
        admira("POST", "", res)
        n += 1
        print(time.strftime("%H:%M:%S"), "orden", orden.get("accion"), ",".join(orden.get("pcs") or []), "simulado" if res.get("simulado") else "REAL", "ok" if res.get("ok") else "fallo", flush=True)
    return n


def main(argv):
    if not llave_admira() or not token_panel():
        print("faltan llaves (~/.fleet/win95-energia.llave y ~/panel-encendido/token)", file=sys.stderr)
        return 2
    intervalo = 5
    if "--intervalo" in argv:
        intervalo = max(3, int(argv[argv.index("--intervalo") + 1]))
    print("ejecutor de energía en marcha · modo", "REAL" if REAL else "simulación", flush=True)
    if "--una-vez" in argv:
        vuelta()
        return 0
    while True:
        try:
            vuelta()
        except Exception as e:
            print("error:", type(e).__name__, flush=True)
        time.sleep(intervalo)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
