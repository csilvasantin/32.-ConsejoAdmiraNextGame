#!/usr/bin/env python3
"""
Ejecutor de respaldo de Energía en AdmiraNeXT03 (Carlos, 28-12-2026 13:43).

Hace lo mismo que fleet/energia-ejecutor.py del DGX Spark, pero SOLO cuando el
Spark no está encendido en la LAN de Planeta.

No reclama la cola (GET ?cola=1 marca las órdenes como recogidas) mientras
192.168.1.54:22 responda. Si el Spark deja de responder durante ESPERA_S
segundos seguidos, y solo si están la llave de Energía y la llave SSH de la
flota, entonces reclama y ejecuta.

Sin esas llaves no llama a la cola: si reclamara y no pudiera entrar en los
otros PCs, las órdenes quedarían fallidas.

Lista cerrada: AdmiraNeXT01-05. Nunca Mac Studio ni Mac Mini.
No imprime llaves, tokens, IPs, MAC ni usuarios.

Uso:
  python energia-respaldo.py --comprobar
  python energia-respaldo.py --una-vez
  python energia-respaldo.py [--intervalo 5]
"""
import json, os, socket, subprocess, sys, time, urllib.request, urllib.error

URL = os.environ.get("ADMIRA_ENERGIA_URL", "https://www.admira.live/api/win95/energia")
REAL = os.environ.get("ADMIRA_ENERGIA_REAL", "") == "1"
SPARK_LAN = os.environ.get("ADMIRA_SPARK_LAN", "192.168.1.54")
SPARK_PUERTO = int(os.environ.get("ADMIRA_SPARK_PUERTO", "22"))
ESPERA_S = int(os.environ.get("ADMIRA_RESPALDO_ESPERA", "20"))
PC_LOCAL = os.environ.get("ADMIRA_PC_LOCAL", "03")
SSH_USER = os.environ.get("ADMIRA_SSH_USER", "csilva")
SSH_KEY = os.path.expanduser(os.environ.get("ADMIRA_SSH_KEY", "~/.ssh/admiranext_ed25519"))
INV_PATH = os.environ.get("ADMIRA_WOL_JSON", r"C:\ProgramData\AdmiraNeXT\planeta-wol.json")
MODO_PS1 = r"C:\ProgramData\AdmiraNeXT\admiranext-modo.ps1"
PERMITIDOS = ("01", "02", "03", "04", "05")
MODOS = ("kiosko", "trabajo", "hackeo", "desarrollo")
ACCIONES = ("encender", "apagar", "apagar_monitor") + MODOS + ("captura",)
LAN = {"01": "192.168.1.201", "02": "192.168.1.202", "03": "192.168.1.203", "04": "192.168.1.204", "05": "192.168.1.205"}

_caido_desde = None


def _leer(ruta):
    try:
        with open(os.path.expanduser(ruta)) as f:
            return f.read().strip()
    except OSError:
        return ""


def llave_admira():
    return os.environ.get("WIN95_ENERGIA_SECRET") or _leer("~/.fleet/win95-energia.llave") or _leer("~/.fleet/win95-control.llave")


def hay_llave_ssh():
    return os.path.isfile(SSH_KEY) and os.path.getsize(SSH_KEY) > 0


def spark_en_lan(timeout=1.5):
    try:
        with socket.create_connection((SPARK_LAN, SPARK_PUERTO), timeout=timeout):
            return True
    except OSError:
        return False


def puede_reclamar(ahora=None, spark_vivo=None):
    """True solo si el Spark lleva ESPERA_S caído y hay llaves para ejecutar."""
    global _caido_desde
    ahora = time.time() if ahora is None else ahora
    vivo = spark_en_lan() if spark_vivo is None else spark_vivo
    if vivo:
        _caido_desde = None
        return False, "spark-en-lan"
    if _caido_desde is None:
        _caido_desde = ahora
        return False, "spark-caido-esperando"
    if ahora - _caido_desde < ESPERA_S:
        return False, "spark-caido-esperando"
    if not llave_admira():
        return False, "falta-llave-energia"
    if not hay_llave_ssh():
        return False, "falta-llave-ssh"
    return True, "respaldo-activo"


def inventario():
    try:
        with open(INV_PATH, encoding="utf-8-sig") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError):
        return {}


def http(metodo, url, cabeceras, cuerpo=None, timeout=20):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(url, data=datos, method=metodo, headers={"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "admira-energia-respaldo/1", **cabeceras})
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


def puerto_abierto(ip, puerto=22, timeout=0.8):
    try:
        with socket.create_connection((ip, puerto), timeout=timeout):
            return True
    except OSError:
        return False


def correr(cmd, timeout=170):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)


def remoto(k, comando, timeout=170):
    if k == PC_LOCAL:
        return correr(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", comando], timeout)
    ip = LAN[k]
    return correr(["ssh", "-i", SSH_KEY, "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-o", "StrictHostKeyChecking=accept-new", "-o", "LogLevel=ERROR", SSH_USER + "@" + ip, comando], timeout)


def json_linea(texto):
    lineas = [l for l in (texto or "").splitlines() if l.strip().startswith("{")]
    if not lineas:
        return None
    try:
        return json.loads(lineas[-1])
    except json.JSONDecodeError:
        return None


def wol(pcs):
    inv = inventario().get("pcs") or {}
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    enviados = 0
    try:
        for k in pcs:
            mac = str((inv.get(k) or {}).get("mac") or "")
            limpia = mac.replace(":", "").replace("-", "")
            if len(limpia) != 12:
                continue
            pkt = b"\xff" * 6 + bytes.fromhex(limpia) * 16
            for _ in range(3):
                for dest in ("192.168.1.255", "255.255.255.255"):
                    for port in (9, 7):
                        s.sendto(pkt, (dest, port))
            enviados += 1
    finally:
        s.close()
    return enviados


def accion_pc(k, accion, simulado, ajustes=None):
    if simulado:
        return {"ok": True, "detalle": "simulado: " + accion}
    if accion == "encender":
        return {"ok": True, "detalle": "señal WoL enviada"}
    if accion == "captura":
        return {"ok": False, "detalle": "el respaldo del 03 no sube capturas"}
    if accion != "encender" and k != PC_LOCAL and not puerto_abierto(LAN[k]):
        return {"ok": False, "detalle": "PC apagado"}
    if accion == "apagar":
        cmd = "shutdown /s /t 5"
        if k == PC_LOCAL:
            r = correr(["shutdown", "/s", "/t", "5"], 20)
        else:
            r = remoto(k, cmd, 20)
        return {"ok": r.returncode == 0, "detalle": "apagado solicitado" if r.returncode == 0 else "no se pudo apagar"}
    modo = "monitor" if accion == "apagar_monitor" else accion
    extra = ""
    if accion == "hackeo" and isinstance(ajustes, dict):
        extra = ""
    comando = "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 -Modo " + modo + extra
    if k == PC_LOCAL:
        r = correr(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", MODO_PS1, "-Modo", modo], 170)
    else:
        r = remoto(k, comando, 170)
    j = json_linea(r.stdout)
    if j is None:
        return {"ok": False, "detalle": "sin respuesta del script de modo"}
    return {"ok": bool(j.get("ok")), "detalle": str(j.get("detalle") or accion)[:120]}


def ejecutar(orden):
    accion = orden.get("accion")
    pedidos = orden.get("pcs") or []
    pcs = [p for p in pedidos if p in PERMITIDOS]
    simulado = (orden.get("simulado") is not False) or not REAL
    if accion not in ACCIONES or not pcs or len(pcs) != len(pedidos):
        return {"tipo": "resultado", "id": orden.get("id"), "ok": False, "simulado": True, "detalle": "orden rechazada por el ejecutor (fuera de la lista)"}
    if accion == "encender" and not simulado:
        wol(pcs)
    por_pc = {k: accion_pc(k, accion, simulado, orden.get("ajustes")) for k in pcs}
    return {"tipo": "resultado", "id": orden.get("id"), "ok": all(v["ok"] for v in por_pc.values()), "simulado": simulado, "pcs": por_pc}


def latido():
    pcs = {}
    for k, ip in LAN.items():
        pcs[k] = {"on": True if k == PC_LOCAL else puerto_abierto(ip)}
    return {"tipo": "latido", "pcs": pcs}


def vuelta():
    admira("POST", "", latido())
    st, cola = admira("GET", "?cola=1")
    if st != 200:
        print(time.strftime("%H:%M:%S"), "cola no disponible:", st, flush=True)
        return 0
    n = 0
    for orden in cola.get("pendientes") or []:
        res = ejecutar(orden)
        admira("POST", "", res)
        n += 1
        print(time.strftime("%H:%M:%S"), "respaldo", orden.get("accion"), ",".join(orden.get("pcs") or []), "simulado" if res.get("simulado") else "REAL", "ok" if res.get("ok") else "fallo", flush=True)
    return n


def comprobar():
    vivo = spark_en_lan()
    info = {
        "spark_lan_ssh": vivo,
        "llave_energia": bool(llave_admira()),
        "llave_ssh": hay_llave_ssh(),
        "acciones": list(ACCIONES),
        "acepta_apagar_monitor": "apagar_monitor" in ACCIONES,
        "acepta_desarrollo": "desarrollo" in ACCIONES,
        "pc_local": PC_LOCAL,
    }
    print(json.dumps(info, ensure_ascii=False))
    return 0


def main(argv):
    if "--comprobar" in argv:
        return comprobar()
    intervalo = 5
    if "--intervalo" in argv:
        intervalo = max(3, int(argv[argv.index("--intervalo") + 1]))
    print("respaldo de energía del 03 en marcha · modo", "REAL" if REAL else "simulación", flush=True)
    if "--una-vez" in argv:
        ok, motivo = puede_reclamar()
        print(motivo, flush=True)
        if ok:
            vuelta()
        return 0
    ultimo = None
    while True:
        try:
            ok, motivo = puede_reclamar()
            if motivo != ultimo:
                print(time.strftime("%H:%M:%S"), motivo, flush=True)
                ultimo = motivo
            if ok:
                vuelta()
        except Exception as e:
            print("error:", type(e).__name__, flush=True)
        time.sleep(intervalo)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
