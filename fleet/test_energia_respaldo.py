"""Pruebas del respaldo de Energía de AdmiraNeXT03. Sin red de Planeta ni cola real."""
import importlib.util, json, os, threading, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
RUTA = os.path.join(AQUI, "windows", "energia-respaldo.py")
REC = []


def cargar():
    spec = importlib.util.spec_from_file_location("respaldo", RUTA)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod._caido_desde = None
    return mod


class Admira(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _r(self, d):
        b = json.dumps(d).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        REC.append(("GET", self.path))
        self._r({"ok": True, "pendientes": [
            {"id": "m", "accion": "apagar_monitor", "pcs": ["04", "05"], "simulado": False},
            {"id": "d", "accion": "desarrollo", "pcs": ["01"], "simulado": True},
            {"id": "x", "accion": "apagar_monitor", "pcs": ["macstudio"], "simulado": False},
        ]})

    def do_POST(self):
        REC.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self._r({"ok": True})


class T(unittest.TestCase):
    def test_lista_blanca_incluye_apagar_monitor_y_desarrollo(self):
        ej = cargar()
        self.assertIn("apagar_monitor", ej.ACCIONES)
        self.assertIn("desarrollo", ej.ACCIONES)
        rechazo = ej.ejecutar({"id": "z", "accion": "apagar_monitor", "pcs": ["macstudio"], "simulado": True})
        self.assertFalse(rechazo["ok"])
        self.assertIn("fuera de la lista", rechazo["detalle"])
        ok = ej.ejecutar({"id": "a", "accion": "apagar_monitor", "pcs": ["05"], "simulado": True})
        self.assertTrue(ok["ok"])
        self.assertTrue(ok["simulado"])
        dev = ej.ejecutar({"id": "b", "accion": "desarrollo", "pcs": ["01"], "simulado": True})
        self.assertTrue(dev["ok"])

    def test_no_reclama_si_spark_responde(self):
        ej = cargar()
        ok, motivo = ej.puede_reclamar(ahora=100, spark_vivo=True)
        self.assertFalse(ok)
        self.assertEqual(motivo, "spark-en-lan")

    def test_espera_20s_y_exige_llaves(self):
        ej = cargar()
        ej.llave_admira = lambda: ""
        ej.hay_llave_ssh = lambda: False
        ok, motivo = ej.puede_reclamar(ahora=100, spark_vivo=False)
        self.assertFalse(ok)
        self.assertEqual(motivo, "spark-caido-esperando")
        ok, motivo = ej.puede_reclamar(ahora=119, spark_vivo=False)
        self.assertFalse(ok)
        ok, motivo = ej.puede_reclamar(ahora=121, spark_vivo=False)
        self.assertFalse(ok)
        self.assertEqual(motivo, "falta-llave-energia")
        ej.llave_admira = lambda: "k" * 40
        ok, motivo = ej.puede_reclamar(ahora=122, spark_vivo=False)
        self.assertFalse(ok)
        self.assertEqual(motivo, "falta-llave-ssh")
        ej.hay_llave_ssh = lambda: True
        ok, motivo = ej.puede_reclamar(ahora=123, spark_vivo=False)
        self.assertTrue(ok)
        self.assertEqual(motivo, "respaldo-activo")
        ok, motivo = ej.puede_reclamar(ahora=124, spark_vivo=True)
        self.assertFalse(ok)
        self.assertEqual(motivo, "spark-en-lan")

    def test_vuelta_acepta_apagar_monitor_y_desarrollo(self):
        REC.clear()
        srv = ThreadingHTTPServer(("127.0.0.1", 0), Admira)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        os.environ["ADMIRA_ENERGIA_URL"] = "http://127.0.0.1:%d/api" % srv.server_port
        os.environ["WIN95_ENERGIA_SECRET"] = "k" * 40
        os.environ.pop("ADMIRA_ENERGIA_REAL", None)
        try:
            ej = cargar()
            ej.puerto_abierto = lambda *a, **k: True
            self.assertEqual(ej.vuelta(), 3)
        finally:
            srv.shutdown()
            os.environ.pop("WIN95_ENERGIA_SECRET", None)
        resultados = {r["id"]: r for r in REC if isinstance(r, dict) and r.get("tipo") == "resultado"}
        self.assertTrue(resultados["m"]["ok"])
        self.assertTrue(resultados["d"]["ok"])
        self.assertFalse(resultados["x"]["ok"])
        self.assertIn("fuera de la lista", resultados["x"]["detalle"])


if __name__ == "__main__":
    unittest.main()
