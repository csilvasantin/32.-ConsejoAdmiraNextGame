#!/usr/bin/env python3
"""
Ojo de pantalla (Idea #3298 de Steve Wozniak) — Servicio local oculto para AdmiraNeXT01.
Captura periódicamente un fotograma de la cámara Creative Live! Cam Sync 1080p V2 (sin ventanas visibles),
extrae y corrige la perspectiva de las dos pantallas de Callao (Palacio de la Prensa 05V y FNAC 01V),
calcula el estado determinista (encendida/apagada, negro, congelada, brillo, contraste, saturación),
difumina el entorno por privacidad y sube las métricas + recortes a https://www.admira.live/api/win95/ojo-pantalla
usando la credencial de dispositivo local (C:\ProgramData\AdmiraNeXT\dispositivo.key).

Nunca toca player.html, :8765, admira.exe, :4749, estado.json ni ADmira.lnk.
Nunca muestra ventanas de consola ni imprime secretos, cookies, IPs o MACs.
"""
import argparse
import base64
import ctypes
import io
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

BASE_URL = "https://www.admira.live"
API_URL = BASE_URL + "/api/win95/ojo-pantalla"
PUERTA_URL = BASE_URL + "/puerta/dispositivo"
DIR_PROGRAMDATA = r"C:\ProgramData\AdmiraNeXT"
KEY_FILE = os.path.join(DIR_PROGRAMDATA, "dispositivo.key")
LOG_FILE = r"C:\Users\Public\admiranext-ojo-pantalla.log"
FFMPEG_BIN = r"C:\Program Files\Lian-Li\L-Connect 3\x64\ffmpeg.exe"
CAM_NAME = "video=Creative Live! Cam Sync 1080p V2"
FALLBACK_OJOS_FOTO = os.path.join(tempfile.gettempdir(), "admira-ojos01", "foto.jpg")

DEFAULT_CONFIG = {
    "v": 1,
    "intervaloSeg": 20,
    "regiones": {
        "palacio": [[0.1745, 0.3083], [0.3526, 0.2917], [0.3724, 0.8463], [0.1964, 0.8500]],
        "fnac": [[0.4188, 0.2843], [0.6057, 0.2648], [0.6188, 0.8333], [0.4406, 0.8426]],
    },
}

CROP_SIZE = (240, 426)
DIFF_SIZE = (64, 112)
OVERVIEW_SIZE = (768, 432)


def log(msg: str) -> None:
    try:
        if os.path.exists(LOG_FILE) and os.path.getsize(LOG_FILE) > 512 * 1024:
            old = LOG_FILE + ".old"
            if os.path.exists(old):
                os.remove(old)
            os.rename(LOG_FILE, old)
        ts = time.strftime("%Y-%m-%d %H:%M:%S")
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(f"{ts} {msg}\n")
    except Exception:
        pass


def adquirir_mutex() -> bool:
    if os.name != "nt":
        return True
    try:
        h = ctypes.windll.kernel32.CreateMutexW(None, False, "Global\\AdmiraNeXT_OjoPantalla_01")
        if not h:
            return True
        if ctypes.windll.kernel32.GetLastError() == 183:  # ERROR_ALREADY_EXISTS
            return False
        # Mantener referencia viva
        globals()["_MUTEX_HANDLE"] = h
        return True
    except Exception:
        return True


def quad_a_pil_8(quad_norm, w: int, h: int):
    # PIL Image.Transform.QUAD espera (x0,y0, x1,y1, x2,y2, x3,y3) en orden:
    # superior-izquierda (TL), inferior-izquierda (BL), inferior-derecha (BR), superior-derecha (TR).
    tl, tr, br, bl = quad_norm
    return (
        tl[0] * w, tl[1] * h,
        bl[0] * w, bl[1] * h,
        br[0] * w, br[1] * h,
        tr[0] * w, tr[1] * h,
    )


def extraer_pantalla(im: Image.Image, quad_norm) -> Image.Image:
    w, h = im.size
    q = quad_a_pil_8(quad_norm, w, h)
    return im.transform(CROP_SIZE, Image.Transform.QUAD, q, resample=Image.Resampling.BILINEAR)


def crear_overview_privacidad(im: Image.Image, regiones: dict) -> Image.Image:
    """Difumina todo el entorno (personas/pasillos) y conserva nítidas solo las dos pantallas."""
    small = im.resize(OVERVIEW_SIZE, Image.Resampling.BILINEAR)
    blurred = small.filter(ImageFilter.GaussianBlur(radius=14))
    mask = Image.new("L", OVERVIEW_SIZE, 0)
    draw = ImageDraw.Draw(mask)
    ow, oh = OVERVIEW_SIZE
    for sid in ("palacio", "fnac"):
        q = regiones.get(sid)
        if q and len(q) == 4:
            poly = [(pt[0] * ow, pt[1] * oh) for pt in q]
            draw.polygon(poly, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=2))
    return Image.composite(small, blurred, mask)


def analizar_pantalla(crop: Image.Image, screen_id: str, prev_small, prev_cong_seg: float, dt_seg: float):
    """
    Detector determinista rápido (0 llamadas a modelos externos):
      - brillo: luminancia media 0..255
      - contraste: desviación estándar de luminancia
      - pctNegro: % de píxeles con luminancia < 22
      - saturacion: media de (max(RGB)-min(RGB))
      - diff: diferencia media absoluta vs captura anterior (sobre 64x112)
      - congeladaSeg: segundos acumulados con diff < 2.2 estando encendida
    """
    cw, ch = crop.size
    # Zona interior segura (evita marcos de la TV)
    x0, y0 = int(cw * 0.06), int(ch * 0.05)
    x1, y1 = int(cw * 0.94), int(ch * 0.95)
    safe = crop.crop((x0, y0, x1, y1))

    # En Palacio (05V), el respaldo de una silla puede tapar la esquina inferior izquierda:
    # para estadísticas fiables usamos los 2/3 superiores + banda derecha si es palacio, manteniendo el crop visual entero.
    if screen_id == "palacio":
        sw, sh = safe.size
        analysis_img = safe.crop((0, 0, sw, int(sh * 0.62)))
    else:
        analysis_img = safe

    gray = analysis_img.convert("L")
    stat = ImageStat.Stat(gray)
    brillo = float(stat.mean[0])
    contraste = float(stat.stddev[0])

    hist = gray.histogram()
    total_px = sum(hist) or 1
    pct_negro = (sum(hist[:22]) / total_px) * 100.0

    # Saturación aproximada sobre muestra 48x80
    sat_img = analysis_img.resize((48, 80), Image.Resampling.BILINEAR).convert("RGB")
    sat_sum = 0
    px_data = sat_img.getdata()
    for r, g, b in px_data:
        sat_sum += max(r, g, b) - min(r, g, b)
    saturacion = sat_sum / (len(px_data) or 1)

    cur_small = analysis_img.resize(DIFF_SIZE, Image.Resampling.BILINEAR).convert("L")
    diff_val = None
    if prev_small is not None and prev_small.size == cur_small.size:
        d_img = ImageChops.difference(cur_small, prev_small)
        diff_val = float(ImageStat.Stat(d_img).mean[0])

    # Clasificación semáforo
    if brillo < 14.0 and pct_negro > 95.0:
        semaforo, estado = "rojo", "apagada"
        motivo = f"Pantalla apagada o sin retroiluminación (brillo {brillo:.1f})"
        cong_seg = 0.0
    elif brillo < 22.0 or pct_negro > 90.0:
        semaforo, estado = "rojo", "negro"
        motivo = f"Pantalla en negro ({pct_negro:.0f}% píxeles oscuros, brillo {brillo:.1f})"
        cong_seg = 0.0
    else:
        # Pantalla encendida: comprobar congelación
        if diff_val is not None and diff_val < 1.8:
            cong_seg = prev_cong_seg + max(1.0, dt_seg)
        else:
            cong_seg = 0.0

        if cong_seg >= 180.0:
            semaforo, estado = "rojo", "congelada"
            motivo = f"Imagen congelada durante {int(cong_seg)} s (diff {diff_val:.2f})"
        elif cong_seg >= 60.0:
            semaforo, estado = "amarillo", "congelada"
            motivo = f"Posible imagen congelada ({int(cong_seg)} s sin cambios, diff {diff_val:.2f})"
        elif contraste < 10.0:
            semaforo, estado = "amarillo", "dudoso"
            motivo = f"Contraste muy bajo ({contraste:.1f}): posible imagen plana o velo"
        elif brillo > 238.0:
            semaforo, estado = "amarillo", "dudoso"
            motivo = f"Brillo extremo o pantalla blanca ({brillo:.1f})"
        elif brillo < 30.0:
            semaforo, estado = "amarillo", "dudoso"
            motivo = f"Brillo bajo ({brillo:.1f}): revisar contenido o iluminación"
        else:
            semaforo, estado = "verde", "ok"
            if diff_val is None:
                motivo = f"Encendida · brillo {brillo:.0f}, contraste {contraste:.0f} (primera lectura)"
            else:
                motivo = f"Encendida y activa · brillo {brillo:.0f}, contraste {contraste:.0f}, diff {diff_val:.2f}"

    return {
        "semaforo": semaforo,
        "estado": estado,
        "brillo": round(brillo, 1),
        "contraste": round(contraste, 1),
        "pctNegro": round(pct_negro, 1),
        "saturacion": round(saturacion, 1),
        "diff": None if diff_val is None else round(diff_val, 2),
        "congeladaSeg": int(round(cong_seg)),
        "motivo": motivo,
    }, cur_small, cong_seg


def img_a_jpeg_b64(im: Image.Image, quality: int = 76) -> str:
    buf = io.BytesIO()
    im.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def capturar_fotograma() -> Image.Image | None:
    tmp_jpg = os.path.join(tempfile.gettempdir(), "admira-ojo-pantalla-frame.jpg")
    try:
        if os.path.exists(tmp_jpg):
            os.remove(tmp_jpg)
    except Exception:
        pass

    cmd = [
        FFMPEG_BIN,
        "-hide_banner", "-loglevel", "error",
        "-f", "dshow", "-i", CAM_NAME,
        "-frames:v", "1", "-q:v", "3",
        "-map_metadata", "-1", "-y", tmp_jpg,
    ]
    creationflags = 0x08000000 if os.name == "nt" else 0  # CREATE_NO_WINDOW
    try:
        subprocess.run(cmd, timeout=12, capture_output=True, creationflags=creationflags)
        if os.path.exists(tmp_jpg) and os.path.getsize(tmp_jpg) > 5000:
            with Image.open(tmp_jpg) as im:
                return im.convert("RGB").copy()
    except Exception as e:
        log(f"ffmpeg captura fallo: {type(e).__name__}")

    # Si otra demo (Contenido autónomo) tiene la cámara abierta, aprovechamos su último fotograma reciente (<15 s)
    try:
        if os.path.exists(FALLBACK_OJOS_FOTO):
            age = time.time() - os.path.getmtime(FALLBACK_OJOS_FOTO)
            if age < 15 and os.path.getsize(FALLBACK_OJOS_FOTO) > 5000:
                with Image.open(FALLBACK_OJOS_FOTO) as im:
                    return im.convert("RGB").copy()
    except Exception:
        pass
    return None


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class ClienteAdmira:
    def __init__(self):
        self.cookie = ""
        self.cookie_t = 0.0
        self.opener = urllib.request.build_opener(NoRedirect)

    def entrar(self) -> bool:
        if not os.path.exists(KEY_FILE):
            log("falta dispositivo.key")
            return False
        try:
            with open(KEY_FILE, "r", encoding="utf-8") as f:
                k = f.read().strip()
        except Exception:
            log("no se pudo leer dispositivo.key")
            return False
        if not re.match(r"^[A-Za-z0-9_-]{32,200}$", k):
            log("dispositivo.key con formato no valido")
            return False
        body = urllib.parse.urlencode({"pc": "01", "k": k, "a": "/windows95/"}).encode("utf-8")
        k = ""
        req = urllib.request.Request(
            PUERTA_URL,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "admiranext-ojo-pantalla/1",
            },
        )
        try:
            with self.opener.open(req, timeout=10) as resp:
                sc = resp.headers.get("Set-Cookie") or ""
        except urllib.error.HTTPError as e:
            sc = (e.headers.get("Set-Cookie") if e.headers else "") or ""
        except Exception as e:
            log(f"puerta error red: {type(e).__name__}")
            return False
        m = re.search(r"(__Host-admira_puerta=[^;,\s]+)", sc)
        if m:
            self.cookie = m.group(1)
            self.cookie_t = time.time()
            log("sesion dispositivo ok")
            return True
        log("sesion dispositivo fallo")
        return False

    def enviar_muestra(self, payload: dict) -> dict | None:
        if not self.cookie or (time.time() - self.cookie_t) > 6 * 3600:
            if not self.entrar():
                return None
        data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        for intento in range(2):
            req = urllib.request.Request(
                API_URL,
                data=data,
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "Origin": BASE_URL,
                    "Cookie": self.cookie,
                    "User-Agent": "admiranext-ojo-pantalla/1",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                if e.code in (401, 403) and intento == 0:
                    if self.entrar():
                        continue
                log(f"subida HTTP {e.code}")
                return None
            except Exception as e:
                log(f"subida error: {type(e).__name__}")
                return None
        return None


def procesar_imagen(im: Image.Image, config: dict, estado_prev: dict, dt_seg: float):
    regiones = config.get("regiones") or DEFAULT_CONFIG["regiones"]
    overview = crear_overview_privacidad(im, regiones)
    crops = {}
    pantallas = {}
    for sid in ("palacio", "fnac"):
        q = regiones.get(sid) or DEFAULT_CONFIG["regiones"][sid]
        crop = extraer_pantalla(im, q)
        crops[sid] = crop
        prev_s = estado_prev.get(sid, {}).get("small")
        prev_c = estado_prev.get(sid, {}).get("cong", 0.0)
        res, cur_s, cong = analizar_pantalla(crop, sid, prev_s, prev_c, dt_seg)
        estado_prev[sid] = {"small": cur_s, "cong": cong}
        pantallas[sid] = res
    return overview, crops, pantallas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="Captura una sola vez y sube a admira.live")
    ap.add_argument("--test-image", help="Modo prueba local sobre una imagen sin subir")
    ap.add_argument("--save-dir", help="Guardar overview y recortes en esta carpeta")
    args = ap.parse_args()

    if args.test_image:
        im = Image.open(args.test_image).convert("RGB")
        st = {}
        overview, crops, pantallas = procesar_imagen(im, DEFAULT_CONFIG, st, 20.0)
        if args.save_dir:
            os.makedirs(args.save_dir, exist_ok=True)
            overview.save(os.path.join(args.save_dir, "overview.jpg"), quality=80)
            crops["palacio"].save(os.path.join(args.save_dir, "palacio.jpg"), quality=82)
            crops["fnac"].save(os.path.join(args.save_dir, "fnac.jpg"), quality=82)
        print(json.dumps(pantallas, ensure_ascii=False, indent=2))
        return

    if not args.once and not adquirir_mutex():
        return

    log(f"ojo-pantalla iniciado pid={os.getpid()}")
    cli = ClienteAdmira()
    config = dict(DEFAULT_CONFIG)
    estado_prev = {}
    ultimo_t = time.time()

    while True:
        t0 = time.time()
        dt = max(1.0, t0 - ultimo_t)
        ultimo_t = t0
        try:
            im = capturar_fotograma()
            if im is not None:
                w, h = im.size
                overview, crops, pantallas = procesar_imagen(im, config, estado_prev, dt)
                if args.save_dir:
                    os.makedirs(args.save_dir, exist_ok=True)
                    overview.save(os.path.join(args.save_dir, "overview.jpg"), quality=80)
                    crops["palacio"].save(os.path.join(args.save_dir, "palacio.jpg"), quality=82)
                    crops["fnac"].save(os.path.join(args.save_dir, "fnac.jpg"), quality=82)
                payload = {
                    "accion": "muestra",
                    "camara": "Creative Live! Cam Sync 1080p V2",
                    "resolucion": f"{w}x{h}",
                    "pantallas": pantallas,
                    "imgs": {
                        "overview": img_a_jpeg_b64(overview, 74),
                        "palacio": img_a_jpeg_b64(crops["palacio"], 78),
                        "fnac": img_a_jpeg_b64(crops["fnac"], 78),
                    },
                }
                resp = cli.enviar_muestra(payload)
                if resp and resp.get("ok"):
                    if isinstance(resp.get("config"), dict):
                        config = resp["config"]
                    log(
                        f"ok palacio={pantallas['palacio']['semaforo']}({pantallas['palacio']['estado']}) "
                        f"fnac={pantallas['fnac']['semaforo']}({pantallas['fnac']['estado']})"
                    )
                    if args.once:
                        print(json.dumps({"ok": True, "pantallas": pantallas}, ensure_ascii=False))
                elif args.once:
                    print(json.dumps({"ok": False, "error": "envio_fallido", "pantallas": pantallas}, ensure_ascii=False))
            else:
                log("sin fotograma en este ciclo")
                if args.once:
                    print(json.dumps({"ok": False, "error": "sin_fotograma"}, ensure_ascii=False))
        except Exception as e:
            log(f"error ciclo: {type(e).__name__}: {e}")
            if args.once:
                print(json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False))

        if args.once:
            break
        intervalo = max(10, min(60, int(config.get("intervaloSeg") or 20)))
        dormir = max(2.0, intervalo - (time.time() - t0))
        time.sleep(dormir)


if __name__ == "__main__":
    main()
