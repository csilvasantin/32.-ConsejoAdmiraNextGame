#!/usr/bin/env python3
"""Panel de encendido AdmiraNeXT Planeta (PCs 01-05). Solo actua sobre esos 5 PCs."""
import json, os, re, socket, subprocess, threading, time, hmac, sys, base64
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
import urllib.request

BASE = os.path.expanduser("~/panel-encendido")
INV = json.load(open(os.path.join(BASE, "planeta-wol.json")))
TOKEN = open(os.path.join(BASE, "token")).read().strip()
KEY = os.path.expanduser("~/.ssh/admiranext_ed25519")
PORT = 8787
BIND = ["127.0.0.1", "100.119.58.65"]
# Lista blanca fija: el panel NUNCA actua sobre nada fuera de estos 5.
ALLOWED = ("01", "02", "03", "04", "05")
PCS = {k: v for k, v in INV["pcs"].items() if k in ALLOWED}
# Destinos y sincro del Admira Controller (previos.json del 01). Solo 01-05.
_PREV = {}
_prev_path = os.path.join(BASE, "previos.json")
if os.path.exists(_prev_path):
    try: _PREV = json.load(open(_prev_path, encoding="utf-8-sig"))
    except Exception: _PREV = {}
DESTINOS = {e: p for e, p in (_PREV.get("destinos") or []) if e in ALLOWED}
SINCRO_CFG = [e for e in (_PREV.get("sincro") or []) if e in ALLOWED]
PLAYLIST_URL = _PREV.get("playlist") or "https://admira.tv/api/playlist?screen=portaventuranext"
ETIQUETA_STOCK = _PREV.get("etiqueta_stock") or "portAventuraNeXT"
PRESENTACIONES = bool(_PREV.get("presentaciones_activas", True))
BUCLE = set(_PREV.get("bucle") or [])
STOCK_IDX = "https://stock.admira.store/stock/index.json"
POSTER_STOCK = "https://stock.admira.store/stock/%s/poster.jpg"
# Buscador del panel: SOLO el índice comprimido que carga admira.studio/stock
# (functions/stock-index.js). Misma semántica que applyFilters() de stock.html.
STUDIO_STOCK_INDEX = "https://admira.studio/stock-index"
CLOCK = "https://brain.digitalavatar.ai/sync/clock"
ADELANTO_MS = 24000
CMD_HOSTS = ["https://api.admira.store/locations/cmd", "https://brain.digitalavatar.ai/locations/cmd"]
TIPOS_PIEZA = {"video", "animation", "image", "digital-twin", "audio", "music", "locucion", "interactive", "capsula"}
UA_PREV = {"User-Agent": "admira-streamdeck-previos"}
TAG_GENERICO = {"todas"}
_catalogo = {"ts": 0, "piezas": [], "canal": ""}
_modos = {"ts": 0, "pcs": {}}
LOG = os.path.join(BASE, "acciones.log")
state = {k: {"on": None, "since": None} for k in PCS}
pending = {}  # k -> (accion, ts)
player = {k: {"estado": None, "sesion": None, "app": [], "ts": None} for k in PCS}
player_pending = {}  # k -> (accion, ts)  arrancar/parar/reiniciar en curso
CAPDIR = os.path.join(BASE, "capturas"); os.makedirs(CAPDIR, exist_ok=True)
VIGIA_CADA = 60
NEGRO_MEDIA = 16     # pixel por debajo de este brillo (0-255) = negro
NEGRO_FRAC = 0.97    # fraccion de pixeles negros para marcar la pantalla
NEGRO_DESV = 3.0     # desviacion por debajo = imagen uniforme
vigia = {k: {"estado": None, "ts": None, "pantallas": [], "detalle": "", "img": False} for k in PCS}
SSH_OPTS = ["-i", KEY, "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-o", "StrictHostKeyChecking=accept-new", "-o", "LogLevel=ERROR"]

def ssh(k, remote, timeout=60):
    pc = PCS[k]
    return subprocess.run(["ssh", *SSH_OPTS, f'{pc["user"]}@{pc["lan_ip"]}', remote], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)

# Consulta remota de players: clasico (admira.exe / Admira Signage) y el show PortAventuraNeXT en Chrome.
_PS_PLAYER = r"""
$ErrorActionPreference='SilentlyContinue'
$ProgressPreference='SilentlyContinue'
Get-CimInstance Win32_Process | Where-Object {
  $n = $_.Name
  $c = $_.CommandLine
  if ($c -match '--type=') { return $false }
  if ($n -match '^(admira\.exe|Admira Signage\.exe)$') { return $true }
  if ($n -eq 'chrome.exe' -and $c -and ($c -match 'AdmiraNeXT[\\/]+show[\\/]+(launch-|chrome-profile-show)')) { return $true }
  $false
} | ForEach-Object {
  $kind = if ($_.Name -eq 'chrome.exe') { 'show' } elseif ($_.Name -like 'Admira Signage*') { 'signage' } else { 'classic' }
  'APP|{0}|{1}|{2}' -f $_.Name, $_.SessionId, $kind
}
if (-not (Test-Path 'C:\admira\admira.exe')) { 'NOINST_ADMIRA' }
if (-not (Get-ChildItem 'C:\Users\*\AdmiraNeXT\show\launch-*.html' -ErrorAction SilentlyContinue)) { 'NOINST_SHOW' }
""".strip()

def player_estado(k):
    # Solo «en marcha» (borde verde) si hay una ventana de player en un
    # monitor visible. Un proceso vivo con la ventana en (3840,0) sin pantalla
    # no cuenta. La comprobación corre en la sesión de consola.
    if state[k]["on"] is False:
        return {"estado": "apagado", "sesion": None, "app": [], "ts": time.time()}
    try:
        r = ssh(k, "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\run-player-vis.ps1", 25)
        out = r.stdout or ""
    except Exception:
        return {"estado": "desconocido", "sesion": None, "app": [], "ts": time.time()}
    rows = []
    vis = None
    for l in out.splitlines():
        l = l.strip()
        if l.startswith("APP|"):
            parts = l.split("|")
            if len(parts) >= 5:
                rows.append(parts)
        elif l.startswith("VIS|"):
            vis = l.split("|", 1)[1].strip()
    labels = []
    ses = []
    for x in rows:
        try:
            ses.append(int(x[3]))
        except (ValueError, IndexError):
            pass
        kind = (x[4] if len(x) > 4 else "").strip()
        if kind == "show":
            lab = "PortAventuraNeXT (Chrome)"
        elif kind == "signage" or (len(x) > 1 and x[1].lower().startswith("admira signage")):
            lab = "Admira Signage"
        else:
            lab = "admira.exe"
        if lab not in labels:
            labels.append(lab)
    ses = sorted(set(ses))
    order = {"Admira Signage": 0, "PortAventuraNeXT (Chrome)": 1, "admira.exe": 2}
    labels.sort(key=lambda a: order.get(a, 9))
    if vis == "ONSCREEN":
        return {"estado": "en marcha", "sesion": ses, "app": labels, "ts": time.time()}
    if vis == "OFFSCREEN":
        return {"estado": "fuera de pantalla", "sesion": ses, "app": labels, "ts": time.time()}
    if vis == "NOPROC" or vis is None:
        if not out.strip() and r.returncode not in (0, 1):
            return {"estado": "desconocido", "sesion": None, "app": [], "ts": time.time()}
        return {"estado": "parado", "sesion": None, "app": [], "ts": time.time()}
    return {"estado": "desconocido", "sesion": ses, "app": labels, "ts": time.time()}

def poll_player():
    with ThreadPoolExecutor(5) as ex:
        while True:
            for k, v in zip(PCS, ex.map(player_estado, PCS)):
                player[k] = v
                pend = player_pending.get(k)
                if pend:
                    acc, ts = pend
                    hecho = (
                        (acc in ("arrancar", "reiniciar") and v.get("estado") == "en marcha")
                        or (acc == "parar" and v.get("estado") in ("parado", "no instalado", "apagado"))
                        or (time.time() - ts > 45)
                    )
                    if hecho:
                        player_pending.pop(k, None)
            time.sleep(12)

def player_accion(k, accion, dry=False):
    if dry:
        return {"ok": True, "resultado": "simulado: %s" % accion, "simulado": True}
    if not state[k]["on"]:
        return {"ok": False, "resultado": "PC apagado"}
    try:
        r = ssh(k, f"powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\player.ps1 {accion}", 90)
        line = [l for l in r.stdout.splitlines() if l.strip().startswith("{")]
        res = json.loads(line[-1]) if line else {"ok": False, "resultado": (r.stderr or r.stdout).strip()[-160:] or "sin respuesta"}
    except Exception as e:
        res = {"ok": False, "resultado": f"error: {e}"}
    player[k] = player_estado(k)
    return res

# Modos de pantalla de AdmiraNeXT01-05 (Carlos t491u): "kiosko" (Admira.tv a pantalla completa) y "trabajo"
# (Grok Bot + reparto por grupo). Lo ejecuta C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 en cada PC
# (fleet/windows/admiranext-modo.ps1 del repo); el script se relanza solo en la sesion de consola.
MODOS = ("kiosko", "trabajo", "hackeo", "desarrollo")  # hackeo (t500u): emulador de codigo en Chrome; se para con "trabajo" (o "kiosko")

# Hackeo (t502u): velocidad, guion y proyecto por equipo. Todo validado aqui: al PC solo llegan enteros y claves [a-z0-9].
HK_VELOCIDADES = (1, 10, 50, 100, 1000)
HK_GUIONES = ("intrusion", "codigo")
HK_PROYECTO_POR_PC = {"01": "studio", "02": "store", "03": "tv", "04": "app", "05": "biz"}  # nunca el mismo en dos equipos

def hackeo_args(k, aj):
    aj = aj if isinstance(aj, dict) else {}
    try:
        v = int(aj.get("velocidad"))
    except (TypeError, ValueError):
        v = 1
    if v not in HK_VELOCIDADES:
        v = 1
    guion = aj.get("guion") if aj.get("guion") in HK_GUIONES else "intrusion"
    pr = (aj.get("proyectos") or {}) if isinstance(aj.get("proyectos"), dict) else {}
    proy = str(pr.get(k) or HK_PROYECTO_POR_PC.get(k) or "studio")
    if not re.fullmatch(r"[a-z][a-z0-9]{1,23}", proy):
        proy = HK_PROYECTO_POR_PC.get(k) or "studio"
    return f" -Velocidad {v} -Guion {guion} -Proyecto {proy}"

def modo_accion(k, modo, dry=False, aj=None):
    if dry:
        return {"ok": True, "detalle": "simulado: modo %s" % modo, "simulado": True}
    if not state[k]["on"]:
        return {"ok": False, "detalle": "PC apagado"}
    try:
        r = ssh(k, f"powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 -Modo {modo}" + (hackeo_args(k, aj) if modo == "hackeo" else ""), 170)
        line = [l for l in r.stdout.splitlines() if l.strip().startswith("{")]
        j = json.loads(line[-1]) if line else None
    except Exception as e:
        return {"ok": False, "detalle": "error: %s" % type(e).__name__}
    if j is None:
        return {"ok": False, "detalle": ((r.stderr or r.stdout).strip()[-120:] or "sin respuesta")}
    det = "modo %s · %s" % (modo, j.get("grupo") or "?")
    fallos = [v.get("etiqueta") or v.get("app") for v in (j.get("ventanas") or []) if v.get("ok") is False]
    if fallos:
        det += " · sin colocar: " + ", ".join(str(x) for x in fallos)[:80]
    if j.get("detalle"):
        det += " · " + str(j["detalle"])[:80]
    if j.get("nota"):
        det += " · " + str(j["nota"])[:80]
    return {"ok": bool(j.get("ok")), "detalle": det}

def monitor_off(k, dry=False):
    """Apaga solo los monitores del PC (SC_MONITORPOWER 2) en su sesion de consola; el PC sigue encendido (Carlos, 28-12-2026)."""
    if dry:
        return {"ok": True, "detalle": "simulado: monitores apagados", "simulado": True}
    if not state[k]["on"]:
        return {"ok": False, "detalle": "PC apagado"}
    try:
        r = ssh(k, "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 -Modo monitor", 170)
        line = [l for l in r.stdout.splitlines() if l.strip().startswith("{")]
        j = json.loads(line[-1]) if line else None
    except Exception as e:
        return {"ok": False, "detalle": "error: %s" % type(e).__name__}
    if j is None:
        return {"ok": False, "detalle": ((r.stderr or r.stdout).strip()[-120:] or "sin respuesta")}
    return {"ok": bool(j.get("ok")), "detalle": str(j.get("detalle") or "monitores apagados")[:120]}

def refrescar_captura(k):
    """Captura real nueva de la pantalla de ese PC (la misma del vigia): deja capturas/NN.jpg al dia."""
    v = vigia_pc(k)
    vigia[k] = v
    return v.get("estado") in ("ok", "negro") and os.path.exists(os.path.join(CAPDIR, k + ".jpg"))

def _scp(k, remote, local, timeout=60):
    pc = PCS[k]
    return subprocess.run(["scp", "-q", *SSH_OPTS, f'{pc["user"]}@{pc["lan_ip"]}:{remote}', local], capture_output=True, text=True, timeout=timeout)

def analizar(png, pantallas, thumb):
    from PIL import Image, ImageStat
    im = Image.open(png).convert("RGB")
    geos = []
    for t in (pantallas or "").split():
        m = re.match(r"(\d+)x(\d+)@(-?\d+),(-?\d+)(\*?)", t)
        if m: geos.append(tuple(int(x) for x in m.groups()[:4]) + (bool(m.group(5)),))
    if not geos: geos = [(im.width, im.height, 0, 0, True)]
    ox = min(g[2] for g in geos); oy = min(g[3] for g in geos)
    sx = im.width / (max(g[2] + g[0] for g in geos) - ox); sy = im.height / (max(g[3] + g[1] for g in geos) - oy)
    res = []
    for i, (w, h, x, y, prim) in enumerate(geos, 1):
        c = im.crop((round((x - ox) * sx), round((y - oy) * sy), round((x - ox + w) * sx), round((y - oy + h) * sy))).convert("L")
        c.thumbnail((320, 320))
        st = ImageStat.Stat(c); hist = c.histogram()
        media, desv = round(st.mean[0], 1), round(st.stddev[0], 1)
        oscuro = round(sum(hist[:NEGRO_MEDIA]) / max(1, sum(hist)), 3)
        res.append({"n": i, "geo": f"{w}x{h}@{x},{y}", "principal": prim, "media": media, "desv": desv, "oscuro": oscuro,
                    "negro": oscuro >= NEGRO_FRAC or desv < NEGRO_DESV})
    th = im.copy(); th.thumbnail((1280, 720)); th.save(thumb, "JPEG", quality=80)
    return res

def vigia_pc(k):
    ts = time.time()
    if not state[k]["on"]:
        return {"estado": "apagado", "ts": ts, "pantallas": [], "detalle": "", "img": vigia[k]["img"]}
    try:
        r = ssh(k, "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\captura-run.ps1", 60)
        line = [l for l in r.stdout.splitlines() if l.strip().startswith("{")]
        j = json.loads(line[-1]) if line else {"error": "sin respuesta"}
    except Exception as e:
        j = {"error": f"ssh: {e}"}
    if j.get("error") == "sin sesion":
        return {"estado": "sin sesion", "ts": ts, "pantallas": [], "detalle": "nadie en la sesion de consola", "img": vigia[k]["img"]}
    if j.get("error"):
        return {"estado": "error", "ts": ts, "pantallas": [], "detalle": j["error"], "img": vigia[k]["img"]}
    tmp = os.path.join(CAPDIR, f"{k}.png")
    try:
        if _scp(k, "C:/ProgramData/AdmiraNeXT/capturas/ultima.png", tmp).returncode != 0:
            raise RuntimeError("no se pudo copiar la captura")
        res = analizar(tmp, j.get("pantallas"), os.path.join(CAPDIR, f"{k}.tmp.jpg"))
        os.replace(os.path.join(CAPDIR, f"{k}.tmp.jpg"), os.path.join(CAPDIR, f"{k}.jpg"))
    except Exception as e:
        return {"estado": "error", "ts": ts, "pantallas": [], "detalle": str(e)[:160], "img": vigia[k]["img"]}
    finally:
        try: os.remove(tmp)
        except OSError: pass
    det = f'{j.get("usuario","?")} · delante: {j.get("delante","?")}'
    if j.get("bloqueada"): det += " · sesion bloqueada"
    est = "negro" if any(p["negro"] for p in res) else "ok"
    return {"estado": est, "ts": ts, "pantallas": res, "monitores": consultar_monitores(k, monitores_desde_captura(k, res)), "detalle": det, "img": True}

def monitores_desde_captura(k, pantallas):
    """Estado por monitor a partir de la captura real que ya obtiene el vigia."""
    lista = []
    for p in pantallas or []:
        m = re.match(r"(\d+)x(\d+)@(-?\d+),(-?\d+)", str(p.get("geo") or ""))
        if m:
            w, h, x, y = map(int, m.groups())
            lista.append((x, y, w, h, p))
    lista.sort(key=lambda t: (t[0], t[1]))
    def estado(t):
        # Solo el negro real excluye el monitor; una imagen uniforme de color puede seguir activa.
        oscuro = t[4].get("oscuro")
        negro = oscuro >= NEGRO_FRAC if isinstance(oscuro, (int, float)) else bool(t[4].get("negro"))
        return {"estado": "negra" if negro else "activa", "fuente": "captura"}
    ausente = {"estado": "ausente", "fuente": "topologia"}
    if k in ("02", "04"):
        if not lista: return {"a": dict(ausente), "b": dict(ausente)}
        if len(lista) == 1:
            return {"a": {"estado": "desconocido", "fuente": "topologia"}, "b": {"estado": "desconocido", "fuente": "topologia"}}
        return {"a": estado(lista[0]), "b": estado(lista[-1])}
    horizontales = sorted([t for t in lista if t[2] >= t[3]], key=lambda t: t[2]*t[3], reverse=True)
    verticales = [t for t in lista if t[3] > t[2]]
    return {"principal": estado(horizontales[0]) if horizontales else dict(ausente),
            "v": estado(verticales[0]) if verticales else dict(ausente)}

def combinar_monitores(k, captura, informe):
    """Combina la captura del vigia con el informe individual del script nuevo de Windows."""
    if not isinstance(informe, dict) or informe.get("ok") is not True or not isinstance(informe.get("monitores"), dict):
        return captura
    out = {key: dict(value) for key, value in captura.items()}
    permitidos = ("a", "b") if k in ("02", "04") else ("principal", "v")
    for key in permitidos:
        m = informe["monitores"].get(key)
        if not isinstance(m, dict) or m.get("estado") not in ("activa", "apagada", "negra", "ausente", "desconocido"):
            continue
        fuente = m.get("fuente") if m.get("fuente") in ("ddc", "wmi", "topologia", "captura") else "topologia"
        if m["estado"] == "desconocido": continue
        if m["estado"] == "activa" and captura.get(key, {}).get("estado") == "negra": continue
        out[key] = {"estado": m["estado"], "fuente": fuente}
    return out

_SIN_SONDA_MONITORES = {}

def consultar_monitores(k, captura):
    if time.time() < _SIN_SONDA_MONITORES.get(k, 0):
        return captura
    try:
        r = ssh(k, "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\admiranext-modo.ps1 -Modo monitores -Pc " + k, 25)
        lineas = [l for l in (r.stdout or "").splitlines() if l.strip().startswith("{")]
        informe = json.loads(lineas[-1]) if lineas else None
    except Exception:
        informe = None  # PC todavia sin el script nuevo: se conserva el analisis por monitor del vigia.
    if isinstance(informe, dict) and informe.get("ok") is True:
        _SIN_SONDA_MONITORES.pop(k, None)
    else:
        # Evita lanzar otra sesion cada minuto en PCs que aun no tienen el script nuevo.
        _SIN_SONDA_MONITORES[k] = time.time() + 600
    return combinar_monitores(k, captura, informe)

def poll_vigia():
    time.sleep(8)
    with ThreadPoolExecutor(5) as ex:
        while True:
            t0 = time.time()
            for k, v in zip(PCS, ex.map(vigia_pc, PCS)):
                prev = vigia[k]["estado"]
                negros = [p for p in v["pantallas"] if p["negro"]]
                if v["estado"] != prev or negros:
                    if v["estado"] in ("negro", "sin sesion", "error") or (prev in ("negro", "sin sesion", "error") and v["estado"] != prev):
                        info = "; ".join(f'pantalla {p["n"]} {p["geo"]} media={p["media"]} desv={p["desv"]}' for p in negros) or v["detalle"]
                        if v["estado"] != prev or v["estado"] == "negro":
                            log(f"VIGIA {k} {v['estado'].upper()} {info}")
                vigia[k] = v
            time.sleep(max(5, VIGIA_CADA - (time.time() - t0)))

# Contenidos: proxy al StreamDeck del 01 (show-control :4753 y player :4751, solo loopback en el 01).
CONT_RUTAS = re.compile(r"^/(show/(goto/[0-3]|prev|pause|play|next|stop|sync|walk-all|music|state|health|clock|preview)|key/(studio|admirito|pixeria|musica)|state)$")
CONT_LECTURA = {"/show/state", "/show/health", "/show/clock", "/show/preview", "/state"}
def contenido(ruta):
    if not CONT_RUTAS.match(ruta or ""):
        return {"status": 400, "body": "ruta no permitida"}
    if not state["01"]["on"]:
        return {"status": 0, "body": "el 01 esta apagado"}
    try:
        r = ssh("01", f"powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\\ProgramData\\AdmiraNeXT\\sdcmd.ps1 -Ruta {ruta}", 40)
        line = [l for l in r.stdout.splitlines() if l.strip().startswith("{")]
        return json.loads(line[-1]) if line else {"status": 0, "body": (r.stderr or "sin respuesta").strip()[-160:]}
    except Exception as e:
        return {"status": 0, "body": f"error: {e}"}


_studio_idx = {"ts": 0, "items": None}

def _es_animacion_studio(it):
    """Mismo criterio que matchesType(..., 'video') en stock.html de admira.studio."""
    if not it:
        return False
    if it.get("type") in ("animation", "interactive") or it.get("category") == "animaciones":
        return True
    return str(it.get("motor") or "").lower().startswith("ainimation")

def _hay_studio(it):
    tags = it.get("tags") if isinstance(it.get("tags"), list) else []
    return " ".join([
        str(it.get("prompt") or ""),
        str(it.get("title") or ""),
        str(it.get("comment") or ""),
        " ".join(str(x) for x in tags),
    ]).lower()

def _norma_q_studio(q):
    # La caja de stock.html no recorta el #, pero la búsqueda de Carlos por
    # «#agentes» equivale a q=agentes (substring en prompt/título/comentario/tags)
    # y con type=video devuelve los 11 del stock.
    return str(q or "").strip().lower().lstrip("#")

def _poster_studio(it):
    sid = str(it.get("id") or "")
    for cand in (it.get("thumbnail"), it.get("poster")):
        if isinstance(cand, str) and cand.startswith("https://"):
            return cand
    if sid:
        return POSTER_STOCK % sid
    return ""

def pieza_desde_studio(it):
    num = it.get("num")
    try:
        num = int(num)
    except (TypeError, ValueError):
        return None
    tags = it.get("tags") if isinstance(it.get("tags"), list) else []
    return {
        "num": num,
        "id": str(it.get("id") or ""),
        "titulo": it.get("title") or it.get("prompt") or ("#" + str(num)),
        "tipo": it.get("type") or "",
        "poster": _poster_studio(it),
        "tags": [str(x) for x in tags],
    }

def indice_studio():
    """GET https://admira.studio/stock-index — el mismo que usa la galería Stock."""
    ahora = time.time()
    if _studio_idx["items"] is not None and ahora - _studio_idx["ts"] < 60:
        return _studio_idx["items"]
    datos = _traer(STUDIO_STOCK_INDEX, espera=30)
    items = datos if isinstance(datos, list) else (datos.get("items") or [])
    if not items:
        raise ValueError("indice de admira.studio vacio")
    _studio_idx.update({"ts": ahora, "items": items})
    return items

def pieza_studio(num):
    try:
        num = int(num)
    except (TypeError, ValueError):
        return None
    for it in indice_studio():
        p = pieza_desde_studio(it)
        if p and p["num"] == num:
            return p
    return None

def buscar_studio(q, tipo="video"):
    """Réplica de applyFilters() de admira.studio/stock.html (type + q)."""
    qn = _norma_q_studio(q)
    tipo = (tipo or "video").strip().lower() or "video"
    piezas = []
    for it in indice_studio():
        if not it:
            continue
        if tipo == "video":
            if it.get("type") != "video" or _es_animacion_studio(it):
                continue
        elif tipo and tipo != "todos":
            if str(it.get("type") or "") != tipo:
                continue
        if qn and qn not in _hay_studio(it):
            continue
        num = it.get("num")
        try:
            num = int(num)
        except (TypeError, ValueError):
            continue
        if num < 1:
            continue
        sid = str(it.get("id") or "")
        tags = it.get("tags") if isinstance(it.get("tags"), list) else []
        piezas.append({
            "id": sid,
            "num": num,
            "titulo": str(it.get("title") or sid),
            "tipo": str(it.get("type") or tipo),
            "poster": _poster_studio(it),
            "tags": [str(x) for x in tags],
        })
    return piezas

def _traer(url, espera=15):
    # No seguir redirecciones: si admira.studio/stock-index cae en /auth/login,
    # no queremos parsear HTML ni ir a otro origen.
    class _SinRedir(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None
    opener = urllib.request.build_opener(_SinRedir)
    req = urllib.request.Request(url, headers=UA_PREV)
    with opener.open(req, timeout=espera) as r:
        ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        raw = r.read().decode()
        if ctype and ctype != "application/json" and not raw.lstrip().startswith(("{", "[")):
            raise ValueError("respuesta no json")
        return json.loads(raw)

def _etiqueta(tag):
    return str(tag).strip().lstrip("#").casefold()

def _url_stock(url, sid, nombre):
    if not isinstance(url, str):
        return ""
    try:
        u = urllib.parse.urlsplit(url)
    except ValueError:
        return ""
    ruta = "/stock/%s/%s" % (sid, nombre)
    if u.scheme == "https" and u.netloc == "stock.admira.store" and u.path == ruta and not u.fragment:
        if not u.query or re.fullmatch(r"v=[0-9]{1,12}", u.query):
            return url
    return ""

def piezas_catalogo():
    """Mismo catalogo que previos.py: playlist + piezas de Stock con la etiqueta."""
    ahora = time.time()
    if _catalogo["piezas"] and ahora - _catalogo["ts"] < 60:
        return _catalogo
    borrador = _traer(PLAYLIST_URL).get("draft") or {}
    indice = _traer(STOCK_IDX, espera=30)
    stock = indice if isinstance(indice, list) else (indice.get("items") or [])
    por_id = {str(i["id"]): i for i in stock if i.get("id")}
    objetivo = _etiqueta(ETIQUETA_STOCK or "")
    salida = {}
    def incluir(sid, original=None):
        original = original or {}
        if sid in salida or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]{2,59}", sid):
            return
        ficha = por_id.get(sid, {})
        num = original.get("num") or ficha.get("num")
        tipo = ficha.get("type") or original.get("assetType") or ""
        if not str(num).isdigit() or int(num) < 1 or tipo not in TIPOS_PIEZA:
            return
        html = _url_stock(ficha.get("url"), sid, "asset.bin") if ficha.get("mime") == "text/html" else ""
        if tipo == "capsula" and (not html or not PRESENTACIONES):
            return
        poster = (_url_stock(ficha.get("thumbnail"), sid, "poster.jpg")
                  or _url_stock(ficha.get("poster"), sid, "poster.jpg")
                  or (POSTER_STOCK % sid))
        salida[sid] = {"id": sid, "num": int(num), "titulo": str(original.get("title") or ficha.get("title") or sid),
                       "tipo": tipo, "poster": poster}
    for i in borrador.get("items") or []:
        incluir(str(i.get("stockId") or i.get("id") or ""), i)
    if objetivo:
        for i in stock:
            tags = i.get("tags")
            if isinstance(tags, list) and any(_etiqueta(tag) == objetivo for tag in tags):
                incluir(str(i.get("id") or ""))
    _catalogo.update({"ts": ahora, "piezas": list(salida.values()), "canal": str(borrador.get("name") or "")})
    return _catalogo

def _tags_pantalla(pantalla):
    pl = _traer("https://admira.tv/api/playlist?screen=" + urllib.parse.quote(pantalla), espera=10)
    return [_etiqueta(t) for t in (pl.get("screenTags") or [])]

def modos_contenido():
    """Modo por PC: Sincronizado si comparte un tag (no generico) con otro de 01-05; si no, Independiente.
    Si no se pueden leer los tags, se usa la lista sincro de previos.json."""
    ahora = time.time()
    if _modos["pcs"] and ahora - _modos["ts"] < 45:
        return _modos["pcs"]
    tags_pc, ok = {}, True
    for e, pantalla in DESTINOS.items():
        try:
            tags_pc[e] = _tags_pantalla(pantalla)
        except Exception:
            ok, tags_pc[e] = False, []
    grupos = {e: set() for e in DESTINOS}
    if ok:
        inv = {}
        for e, tags in tags_pc.items():
            for t in tags:
                if t in TAG_GENERICO or t.startswith("pantalla:"):
                    continue
                inv.setdefault(t, []).append(e)
        for t, pcs in inv.items():
            uniq = sorted(set(pcs))
            if len(uniq) >= 2:
                for p in uniq:
                    grupos[p].update(uniq)
    else:
        if len(SINCRO_CFG) >= 2:
            for p in SINCRO_CFG:
                if p in grupos:
                    grupos[p].update(SINCRO_CFG)
    out = {}
    for e in ALLOWED:
        g = sorted(grupos.get(e) or [e])
        if e not in DESTINOS:
            out[e] = {"modo": "desconocido", "grupo": [e], "tags": [], "screen": None}
            continue
        modo = "sincronizado" if len(g) > 1 else "independiente"
        out[e] = {"modo": modo, "grupo": g if modo == "sincronizado" else [e], "tags": tags_pc.get(e) or [], "screen": DESTINOS[e]}
    _modos.update({"ts": ahora, "pcs": out})
    return out

def _orden(pantalla, cmd):
    cuerpo = json.dumps({"id": pantalla, "screen": pantalla, "cmd": cmd}).encode()
    fallo = None
    for host in CMD_HOSTS:
        try:
            r = urllib.request.Request(host, data=cuerpo, method="POST", headers=dict(UA_PREV, **{"Content-Type": "application/json"}))
            with urllib.request.urlopen(r, timeout=5) as x:
                return json.loads(x.read().decode())
        except Exception as e:
            fallo = {"ok": False, "screen": pantalla, "error": str(e)[:120]}
    return fallo

def _salida_programada(num, pantallas):
    reloj = _traer(CLOCK, espera=5)
    ahora = reloj["serverSentAt"]
    if not reloj.get("ok") or reloj.get("protocol") != "admira-clock-v1" or type(ahora) is not int:
        raise ValueError("Reloj compartido no disponible")
    at = ahora + ADELANTO_MS
    comando = "playat-%d-%d" % (num, at)
    with ThreadPoolExecutor(max_workers=max(1, len(pantallas))) as workers:
        resultados = list(workers.map(lambda p: _orden(p, comando), pantallas))
    return [dict(r or {}, screen=p, start_at=at) for r, p in zip(resultados, pantallas)]

def asignar_contenido(origen, num, dry):
    """Asigna una pieza de admira.studio. Si el origen esta sincronizado por tags, a todo el grupo; si no, solo a el.
    Misma cola que previos.py (locations/cmd: play<N> o playat). Solo PCs 01-05."""
    modos = modos_contenido()
    info = modos.get(origen) or {}
    dest = info.get("grupo") or [origen]
    dest = [k for k in dest if k in DESTINOS]
    if not dest:
        return {"ok": False, "error": "sin destino valido", "pcs": [], "simulado": dry}
    pieza = pieza_studio(num)
    if not pieza:
        return {"ok": False, "error": "pieza no esta en admira.studio", "pcs": dest, "simulado": dry}
    pantallas = [DESTINOS[k] for k in dest]
    modo = info.get("modo") or "independiente"
    base = {"ok": True, "accion": "asignar", "num": int(num), "titulo": pieza["titulo"], "id": pieza["id"],
            "pcs": dest, "pantallas": pantallas, "modo": modo, "origen": origen, "simulado": dry}
    if dry:
        if modo == "sincronizado" and len(pantallas) > 1:
            cmd = "playat-%d-<reloj+24s>" % int(num)
        else:
            cmd = ("loop" if DESTINOS[origen] in BUCLE else "play") + str(int(num))
        base["resultados"] = [{ "ok": True, "screen": p, "cmd": cmd, "simulado": True} for p in pantallas]
        return base
    resultados = []
    try:
        if modo == "sincronizado" and len(pantallas) > 1:
            resultados = _salida_programada(int(num), pantallas)
        else:
            for k, pantalla in zip(dest, pantallas):
                verbo = "loop" if pantalla in BUCLE else "play"
                r = _orden(pantalla, "%s%d" % (verbo, int(num))) or {}
                r["screen"] = pantalla
                resultados.append(r)
    except Exception as e:
        return {**base, "ok": False, "error": str(e)[:160], "resultados": resultados}
    ok = all((r or {}).get("ok", True) and not (r or {}).get("error") for r in resultados) if resultados else False
    base["ok"] = ok
    base["resultados"] = resultados
    return base

def log(msg):
    with open(LOG, "a") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")

def alive(ip):
    for port in (22, 3389, 445):
        try:
            with socket.create_connection((ip, port), timeout=0.7):
                return True
        except OSError:
            pass
    return subprocess.call(["ping", "-c1", "-W1", ip], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0

def poll():
    with ThreadPoolExecutor(5) as ex:
        while True:
            res = dict(zip(PCS, ex.map(lambda k: alive(PCS[k]["lan_ip"]), PCS)))
            for k, on in res.items():
                if state[k]["on"] != on:
                    state[k] = {"on": on, "since": None if state[k]["on"] is None else time.time()}
                p = pending.get(k)
                if p and ((p[0] == "encender" and on) or (p[0] == "apagar" and not on) or time.time() - p[1] > 300):
                    pending.pop(k, None)
            time.sleep(3)

def wol(keys):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    for k in keys:
        mac = bytes.fromhex(PCS[k]["mac"].replace(":", "").replace("-", ""))
        pkt = b"\xff" * 6 + mac * 16
        for _ in range(3):
            for a in ("192.168.1.255", "255.255.255.255"):
                for port in (9, 7):
                    s.sendto(pkt, (a, port))
    s.close()

def shutdown(k, dry):
    pc = PCS[k]
    cmd = ["ssh", "-i", KEY, "-o", "BatchMode=yes", "-o", "ConnectTimeout=6",
           "-o", "StrictHostKeyChecking=accept-new", f'{pc["user"]}@{pc["lan_ip"]}', "shutdown /s /t 5"]
    if dry:
        return True, "simulado: " + " ".join(cmd[-2:])
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
    return r.returncode == 0, (r.stdout + r.stderr).strip()[-200:]

def pick(sel):
    keys = []
    for x in sel:
        x = x.strip().zfill(2)
        if x in PCS and x not in keys:
            keys.append(x)
    return keys

PAGE = open(os.path.join(BASE, "index.html"), encoding="utf-8").read()

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _auth(self, q):
        header = self.headers.get("X-Panel-Token") or ""
        query = (q.get("k") or [""])[0]
        ok_header = hmac.compare_digest(header, TOKEN)
        ok_query = hmac.compare_digest(query, TOKEN)
        return ok_header or ok_query
    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        b = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(u.query)
        if not self._auth(q):
            return self._send(403, "Acceso denegado", "text/plain; charset=utf-8")
        if u.path == "/":
            return self._send(200, PAGE, "text/html; charset=utf-8")
        if u.path == "/estado":
            modos = {}
            try: modos = modos_contenido()
            except Exception: modos = {}
            out = {k: {"nombre": PCS[k]["host"], "ip": PCS[k]["lan_ip"], "on": state[k]["on"],
                       "desde": state[k]["since"], "pendiente": (pending.get(k) or [None])[0],
                       "player": player[k]["estado"], "player_pendiente": (player_pending.get(k) or [None])[0], "player_sesion": player[k]["sesion"], "player_app": player[k].get("app") or [], "vigia": vigia[k],
                       "contenido": {"modo": (modos.get(k) or {}).get("modo") or "desconocido",
                                     "grupo": (modos.get(k) or {}).get("grupo") or [k]}} for k in PCS}
            return self._send(200, json.dumps(out))
        if u.path == "/contenido/estado":
            with ThreadPoolExecutor(3) as ex:
                a, b, c = ex.map(contenido, ["/show/health", "/show/state", "/state"])
            return self._send(200, json.dumps({"puente": a, "show": b, "player01": c}))
        if u.path == "/contenidos":
            consulta = (q.get("q") or [""])[0]
            tipo = (q.get("type") or ["video"])[0]
            try:
                piezas = buscar_studio(consulta, tipo)
                modos = modos_contenido()
            except Exception as e:
                return self._send(200, json.dumps({"ok": False, "error": str(e)[:160], "piezas": [], "pcs": {}, "origen": STUDIO_STOCK_INDEX, "q": consulta}))
            pcs = {k: {"modo": v["modo"], "grupo": v["grupo"], "screen": v.get("screen")} for k, v in modos.items()}
            return self._send(200, json.dumps({"ok": True, "origen": STUDIO_STOCK_INDEX, "q": consulta, "type": tipo, "piezas": piezas, "pcs": pcs}))
        m = re.fullmatch(r"/captura/(\d\d)\.jpg", u.path)
        if m and m.group(1) in PCS:
            f = os.path.join(CAPDIR, m.group(1) + ".jpg")
            if os.path.exists(f):
                return self._send(200, open(f, "rb").read(), "image/jpeg")
            return self._send(404, "sin captura todavia", "text/plain; charset=utf-8")
        self._send(404, "{}")
    def do_POST(self):
        u = urlparse(self.path); q = parse_qs(u.query)
        if not self._auth(q):
            return self._send(403, '{"error":"acceso denegado"}')
        n = int(self.headers.get("Content-Length") or 0)
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            data = {}
        if u.path == "/contenido":
            ruta = str(data.get("ruta") or "")
            res = contenido(ruta)
            if ruta not in CONT_LECTURA:
                log(f"{self.client_address[0]} CONTENIDO {ruta} -> {res.get('status')} {str(res.get('body'))[:120]}")
            return self._send(200, json.dumps(res))
        dry = bool(data.get("dry")) or "dry" in q
        if u.path == "/asignar":
            origen = str(data.get("pc") or data.get("origen") or "").strip().zfill(2)
            if origen not in PCS:
                return self._send(400, '{"error":"ningun PC valido"}')
            try:
                num = int(data.get("num"))
            except (TypeError, ValueError):
                return self._send(400, '{"error":"pieza no valida"}')
            try:
                res = asignar_contenido(origen, num, dry)
            except Exception as e:
                res = {"ok": False, "error": str(e)[:160], "simulado": dry, "pcs": [origen]}
            log(f"{self.client_address[0]} ASIGNAR {origen} num={num} dry={dry} pcs={res.get('pcs')} ok={res.get('ok')}")
            return self._send(200, json.dumps(res))
        keys = pick(data.get("pcs") or [])
        if not keys:
            return self._send(400, '{"error":"ningun PC valido"}')
        ip = self.client_address[0]
        if u.path == "/encender":
            if not dry: wol(keys)
            for k in keys: pending[k] = ("encender", time.time())
            log(f"{ip} ENCENDER {keys} dry={dry}")
            return self._send(200, json.dumps({"ok": True, "accion": "encender", "pcs": keys, "simulado": dry}))
        if u.path == "/apagar":
            res = {}
            for k in keys:
                ok, msg = shutdown(k, dry)
                res[k] = {"ok": ok, "detalle": msg}
                if ok and not dry: pending[k] = ("apagar", time.time())
            log(f"{ip} APAGAR {keys} dry={dry} -> {json.dumps(res)}")
            return self._send(200, json.dumps({"ok": all(r["ok"] for r in res.values()), "accion": "apagar", "pcs": res, "simulado": dry}))
        if u.path == "/apagar-monitor":
            with ThreadPoolExecutor(5) as ex:
                res = dict(zip(keys, ex.map(lambda k: monitor_off(k, dry), keys)))
            log(f"{ip} APAGAR-MONITOR {keys} dry={dry} -> {json.dumps(res)}")
            return self._send(200, json.dumps({"ok": all(r.get("ok") for r in res.values()), "accion": "apagar_monitor", "pcs": res, "simulado": dry}))
        if u.path == "/modo":
            modo = data.get("modo")
            if modo not in MODOS:
                return self._send(400, '{"error":"modo no valido"}')
            with ThreadPoolExecutor(5) as ex:
                res = dict(zip(keys, ex.map(lambda k: modo_accion(k, modo, dry, data.get("ajustes")), keys)))
            log(f"{ip} MODO {modo} {keys} dry={dry} -> {json.dumps(res)}")
            return self._send(200, json.dumps({"ok": all(r.get("ok") for r in res.values()), "accion": modo, "pcs": res, "simulado": dry}))
        if u.path == "/captura":
            if dry:
                return self._send(200, json.dumps({"ok": True, "pcs": {k: {"ok": True} for k in keys}, "simulado": True}))
            with ThreadPoolExecutor(5) as ex:
                res = dict(zip(keys, ex.map(refrescar_captura, keys)))
            log(f"{ip} CAPTURA {keys} -> {json.dumps(res)}")
            return self._send(200, json.dumps({"ok": all(res.values()), "pcs": {k: {"ok": bool(v)} for k, v in res.items()}}))
        if u.path == "/player":
            accion = data.get("accion")
            if accion not in ("arrancar", "reiniciar", "parar"):
                return self._send(400, '{"error":"accion no valida"}')
            if not dry:
                for k in keys:
                    player_pending[k] = (accion, time.time())
            with ThreadPoolExecutor(5) as ex:
                res = dict(zip(keys, ex.map(lambda k: player_accion(k, accion, dry), keys)))
            log(f"{ip} PLAYER {accion} {keys} dry={dry} -> {json.dumps(res)}")
            if not dry:
                for k, r in res.items():
                    pe = (player.get(k) or {}).get("estado")
                    acc = accion
                    if r.get("ok") and (
                        (acc in ("arrancar", "reiniciar") and pe == "en marcha")
                        or (acc == "parar" and pe in ("parado", "no instalado", "apagado"))
                    ):
                        player_pending.pop(k, None)
            return self._send(200, json.dumps({"ok": all(r.get("ok") for r in res.values()), "accion": accion, "pcs": res, "simulado": dry}))
        self._send(404, "{}")

def serve(addr):
    while True:
        try:
            srv = ThreadingHTTPServer((addr, PORT), H)
            print("escuchando", addr, PORT, flush=True)
            srv.serve_forever()
        except OSError as e:
            print("esperando", addr, e, flush=True)
            time.sleep(5)

if __name__ == "__main__":
    threading.Thread(target=poll, daemon=True).start()
    threading.Thread(target=poll_player, daemon=True).start()
    threading.Thread(target=poll_vigia, daemon=True).start()
    for a in BIND[1:]:
        threading.Thread(target=serve, args=(a,), daemon=True).start()
    serve(BIND[0])
