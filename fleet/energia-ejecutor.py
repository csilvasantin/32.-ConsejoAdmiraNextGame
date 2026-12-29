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
import base64, io, json, os, re, socket, subprocess, sys, time, urllib.request, urllib.error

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




def hora_local():
    return time.strftime("%H:%M:%S")


def inventario_pcs():
    """IPs y usuarios de la LAN, solo para comprobar desde este equipo. No se publican."""
    for ruta in (os.environ.get("ADMIRA_PLANETA_INV", ""), os.path.join(os.path.dirname(os.path.abspath(__file__)), "panel-encendido", "planeta-wol.json"), os.path.expanduser("~/panel-encendido/planeta-wol.json")):
        if not ruta:
            continue
        try:
            with open(ruta) as f:
                inv = json.load(f)
            pcs = inv.get("pcs") or {}
            if pcs:
                return pcs
        except Exception:
            continue
    return {}


def responde_en_red(ip):
    if not ip:
        return None
    for port in (22, 3389, 445):
        try:
            with socket.create_connection((ip, port), timeout=0.7):
                return True
        except OSError:
            pass
    try:
        return subprocess.call(["ping", "-c1", "-W1", ip], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0
    except Exception:
        return None


def verificar_apagado_total(pcs, espera=25):
    """Tras mandar el apagado, espera a que cada PC deje de responder en red."""
    inv = inventario_pcs()
    ips = {}
    for k in pcs:
        info = inv.get(k) or {}
        ips[k] = info.get("lan_ip") or info.get("ip") or ""
    if not any(ips.values()):
        st, est = panel("GET", "/estado")
        if st == 200 and isinstance(est, dict):
            for k in pcs:
                ips[k] = (est.get(k) or {}).get("ip") or ""
    limite = time.time() + espera
    pendientes = set(pcs)
    fuera = set()
    while pendientes and time.time() < limite:
        for k in list(pendientes):
            vivo = responde_en_red(ips.get(k))
            if vivo is False:
                fuera.add(k)
                pendientes.discard(k)
        if pendientes:
            time.sleep(2)
    out = {}
    for k in pcs:
        if k in fuera:
            out[k] = {"verificado": True, "detalle": "apagado verificado (sin respuesta en red)", "hora": hora_local()}
        elif not ips.get(k):
            out[k] = {"verificado": False, "detalle": "orden enviada; no se pudo comprobar la red", "hora": hora_local()}
        else:
            out[k] = {"verificado": False, "detalle": "orden enviada pero aún responde", "hora": hora_local()}
    return out


def ssh_monitor(k):
    """Ejecuta el script de modo monitor en el PC y lee verificado. Si no hay SSH, devuelve None."""
    inv = inventario_pcs()
    info = inv.get(k) or {}
    ip = info.get("lan_ip") or info.get("ip")
    user = info.get("user")
    key = os.path.expanduser(os.environ.get("ADMIRA_SSH_KEY", "~/.ssh/admiranext_ed25519"))
    if not ip or not user or not os.path.exists(key):
        return None
    cmd = ["ssh", "-i", key, "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-o", "StrictHostKeyChecking=accept-new", "-o", "LogLevel=ERROR",
           "%s@%s" % (user, ip),
           "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 -Modo monitor"]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=40)
    except Exception as e:
        return {"ok": False, "verificado": False, "detalle": "error: %s" % type(e).__name__, "hora": hora_local()}
    line = [l for l in (r.stdout or "").splitlines() if l.strip().startswith("{")]
    if not line:
        return None
    try:
        j = json.loads(line[-1])
    except Exception:
        return None
    return {
        "ok": bool(j.get("ok")),
        "verificado": j.get("verificado") is True,
        "detalle": limpiar(j.get("detalle") or ""),
        "error": "" if j.get("ok") else limpiar(j.get("detalle") or "fallo al apagar el monitor"),
        "hora": j.get("hora") or hora_local(),
    }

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
    if accion == "apagar_monitor" and not simulado:
        por_pc = {}
        faltan = []
        for k in pcs:
            directo = ssh_monitor(k)
            if directo is None:
                faltan.append(k)
            else:
                por_pc[k] = directo
        if faltan:
            st, r = panel("POST", "/apagar-monitor", {"pcs": faltan, "dry": False})
            if st != 200 and not por_pc:
                return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": False, "detalle": "panel local respondió %s" % (st or "sin conexión")}
            crudo = r.get("pcs") if isinstance(r, dict) else None
            for k in faltan:
                v = (crudo or {}).get(k) if isinstance(crudo, dict) else None
                okk = bool((v or {}).get("ok")) if isinstance(v, dict) else bool(isinstance(r, dict) and r.get("ok") and st == 200)
                det = limpiar((v or {}).get("detalle") or "") if isinstance(v, dict) else ""
                por_pc[k] = {"ok": okk, "verificado": bool(isinstance(v, dict) and v.get("verificado") is True), "detalle": det or ("monitores apagados" if okk else "no se pudo apagar el monitor"), "error": "" if okk else (det or "no se pudo apagar el monitor"), "hora": hora_local()}
        ok = all(v.get("ok") for v in por_pc.values()) and len(por_pc) == len(pcs)
        return {"tipo": "resultado", "id": orden.get("id"), "ok": ok, "simulado": False, "pcs": por_pc, "detalle_equipos": por_pc,
                "detalle": "" if ok else "algún monitor no se apagó"}
    st, r = panel("POST", "/apagar-monitor" if accion == "apagar_monitor" else "/" + accion, {"pcs": pcs, "dry": simulado})
    if st != 200:
        return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": simulado, "detalle": "panel local respondió %s" % (st or "sin conexión")}
    por_pc = {}
    crudo = r.get("pcs")
    if isinstance(crudo, dict):
        for k, v in crudo.items():
            if k in pcs:
                por_pc[k] = {"ok": bool((v or {}).get("ok")), "detalle": limpiar((v or {}).get("detalle") or ""), "verificado": bool((v or {}).get("verificado") is True), "hora": hora_local()}
    else:
        for k in pcs:
            por_pc[k] = {"ok": bool(r.get("ok")), "detalle": "señal WoL " + ("simulada" if simulado else "enviada"), "verificado": False, "hora": hora_local()}
    sim_res = bool(r.get("simulado", simulado))
    if accion == "apagar" and not sim_res:
        ver = verificar_apagado_total([k for k, v in por_pc.items() if v.get("ok")] or pcs)
        for k, v in ver.items():
            if k in por_pc and por_pc[k].get("ok"):
                por_pc[k]["verificado"] = v["verificado"]
                por_pc[k]["detalle"] = v["detalle"]
                por_pc[k]["hora"] = v["hora"]
    ok = bool(r.get("ok")) and all(v["ok"] for v in por_pc.values())
    return {"tipo": "resultado", "id": orden.get("id"), "ok": ok,
            "simulado": sim_res, "pcs": por_pc, "detalle_equipos": por_pc}


def latido():
    st, r = panel("GET", "/estado")
    if st != 200 or not isinstance(r, dict):
        return None
    # Solo encendido/apagado por código: nada de IP, nombre de host ni usuario.
    pcs = {}
    for k, v in r.items():
        if k not in PERMITIDOS: continue
        v = v if isinstance(v, dict) else {}
        pcs[k] = {"on": bool(v.get("on"))}
        vigia = v.get("vigia")
        if v.get("on") and isinstance(vigia, dict):
            ts = vigia.get("ts")
            ms = vigia.get("monitores")
            if isinstance(ts, (int, float)) and 0 <= time.time() - ts <= 180 and isinstance(ms, dict):
                permitidos = ("a", "b") if k in ("02", "04") else ("principal", "v")
                limpio = {}
                for clave in permitidos:
                    m = ms.get(clave)
                    if isinstance(m, dict) and m.get("estado") in ("activa", "apagada", "negra", "ausente", "desconocido"):
                        fuente = m.get("fuente") if m.get("fuente") in ("ddc", "wmi", "topologia", "captura") else "captura"
                        limpio[clave] = {"estado": m["estado"], "fuente": fuente}
                if limpio: pcs[k]["monitores"] = limpio
    return {"tipo": "latido", "pcs": pcs}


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
