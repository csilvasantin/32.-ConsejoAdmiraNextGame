"""Prueba local del ejecutor de energía: panel y admira falsos en 127.0.0.1; nada sale a la red."""
import importlib.util, json, os, threading, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
REC = {"panel": [], "admira": []}


class Panel(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _r(self, d):
        b = json.dumps(d).encode(); self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        assert self.headers.get("X-Panel-Token") == "tok-panel"
        self._r({"04": {"on": True, "ip": "10.1.2.3", "nombre": "X"}, "01": {"on": False}, "99": {"on": True}})
    def do_POST(self):
        assert self.headers.get("X-Panel-Token") == "tok-panel"
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        REC["panel"].append((self.path, d))
        if self.path == "/apagar":
            return self._r({"ok": True, "simulado": d["dry"], "pcs": {k: {"ok": True, "detalle": "simulado ssh u@10.1.2.3"} for k in d["pcs"]}})
        self._r({"ok": True, "simulado": d["dry"], "pcs": d["pcs"]})


class Admira(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _r(self, d):
        b = json.dumps(d).encode(); self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        assert self.headers.get("Authorization") == "Bearer " + "k" * 40
        self._r({"ok": True, "pendientes": [
            {"id": "a", "accion": "apagar", "pcs": ["04"], "simulado": False},
            {"id": "b", "accion": "encender", "pcs": ["03", "05"], "simulado": True},
            {"id": "c", "accion": "apagar", "pcs": ["04", "macstudio"], "simulado": True},
        ]})
    def do_POST(self):
        REC["admira"].append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self._r({"ok": True})


class T(unittest.TestCase):
    def test_vuelta_simulada(self):
        REC["panel"].clear(); REC["admira"].clear()
        p = ThreadingHTTPServer(("127.0.0.1", 0), Panel); a = ThreadingHTTPServer(("127.0.0.1", 0), Admira)
        for s in (p, a): threading.Thread(target=s.serve_forever, daemon=True).start()
        os.environ.update({"ADMIRA_PANEL_URL": "http://127.0.0.1:%d" % p.server_port, "ADMIRA_ENERGIA_URL": "http://127.0.0.1:%d/api" % a.server_port, "WIN95_ENERGIA_SECRET": "k" * 40})
        os.environ.pop("ADMIRA_ENERGIA_REAL", None)
        tf = os.path.join(AQUI, ".tok-test"); open(tf, "w").write("tok-panel"); os.environ["ADMIRA_PANEL_TOKEN_FILE"] = tf
        try:
            spec = importlib.util.spec_from_file_location("ej", os.path.join(AQUI, "energia-ejecutor.py")); ej = importlib.util.module_from_spec(spec); spec.loader.exec_module(ej)
            self.assertEqual(ej.vuelta(), 3)
        finally:
            os.remove(tf); p.shutdown(); a.shutdown()
        # Sin ADMIRA_ENERGIA_REAL=1, todo va al panel con dry=True, aunque la orden pida real.
        self.assertTrue(all(d["dry"] is True for _, d in REC["panel"]))
        self.assertEqual([x for x, _ in REC["panel"]], ["/apagar", "/encender"], "la orden con macstudio no llega al panel")
        lat = REC["admira"][0]
        self.assertEqual(lat, {"tipo": "latido", "pcs": {"04": {"on": True}, "01": {"on": False}}})
        txt = json.dumps(REC["admira"])
        self.assertNotIn("10.1.2.3", txt); self.assertNotIn("u@", txt)
        c = [r for r in REC["admira"] if r.get("id") == "c"][0]
        self.assertFalse(c["ok"])

    def test_vuelta_real_respeta_simulado_de_la_orden(self):
        REC["panel"].clear(); REC["admira"].clear()
        p = ThreadingHTTPServer(("127.0.0.1", 0), Panel); a = ThreadingHTTPServer(("127.0.0.1", 0), Admira)
        for s in (p, a): threading.Thread(target=s.serve_forever, daemon=True).start()
        os.environ.update({"ADMIRA_PANEL_URL": "http://127.0.0.1:%d" % p.server_port, "ADMIRA_ENERGIA_URL": "http://127.0.0.1:%d/api" % a.server_port, "WIN95_ENERGIA_SECRET": "k" * 40, "ADMIRA_ENERGIA_REAL": "1"})
        tf = os.path.join(AQUI, ".tok-test-real"); open(tf, "w").write("tok-panel"); os.environ["ADMIRA_PANEL_TOKEN_FILE"] = tf
        try:
            spec = importlib.util.spec_from_file_location("ej_real", os.path.join(AQUI, "energia-ejecutor.py")); ej = importlib.util.module_from_spec(spec); spec.loader.exec_module(ej)
            self.assertTrue(ej.REAL)
            self.assertEqual(ej.vuelta(), 3)
        finally:
            os.remove(tf); p.shutdown(); a.shutdown(); os.environ.pop("ADMIRA_ENERGIA_REAL", None)
        self.assertEqual(REC["panel"][0], ("/apagar", {"pcs": ["04"], "dry": False}), "orden real llega al panel con dry=False")
        self.assertEqual(REC["panel"][1][0], "/encender")
        self.assertIs(REC["panel"][1][1]["dry"], True, "la orden marcada simulación sigue en dry")
        self.assertEqual(len(REC["panel"]), 2, "la orden con macstudio no llega al panel")
        txt = json.dumps(REC["admira"])
        self.assertNotIn("10.1.2.3", txt); self.assertNotIn("u@", txt)


class PanelModos(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _r(self, d, ctype="application/json"):
        b = d if isinstance(d, bytes) else json.dumps(d).encode()
        self.send_response(200); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        assert self.headers.get("X-Panel-Token") == "tok-panel"
        if self.path.startswith("/captura/"):
            return self._r(b"\xff\xd8\xff\xe0fake-jpeg", "image/jpeg")
        self._r({"02": {"on": True}})
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        REC["panel"].append((self.path, d))
        if self.path == "/modo":
            return self._r({"ok": True, "simulado": d["dry"], "pcs": {k: {"ok": True, "detalle": "modo %s ok u@10.1.2.3" % d["modo"]} for k in d["pcs"]}})
        self._r({"ok": True, "pcs": {k: {"ok": True} for k in d["pcs"]}})


class AdmiraModos(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _r(self, d):
        b = json.dumps(d).encode(); self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        self._r({"ok": True, "pendientes": [
            {"id": "m1", "accion": "trabajo", "pcs": ["02"], "simulado": False},
            {"id": "m2", "accion": "kiosko", "pcs": ["02", "macstudio"], "simulado": False},
            {"id": "m3", "accion": "captura", "pcs": ["02"], "simulado": False},
        ]})
    def do_POST(self):
        REC["admira"].append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self._r({"ok": True})
    def do_PUT(self):
        n = int(self.headers["Content-Length"]); REC["admira"].append({"tipo": "PUT", "ruta": self.path, "jpg": self.rfile.read(n)[:3].hex(), "auth": self.headers.get("Authorization") == "Bearer " + "k" * 40})
        self._r({"ok": True})


class TModos(unittest.TestCase):
    def test_modos_y_captura(self):
        REC["panel"].clear(); REC["admira"].clear()
        p = ThreadingHTTPServer(("127.0.0.1", 0), PanelModos); a = ThreadingHTTPServer(("127.0.0.1", 0), AdmiraModos)
        for s in (p, a): threading.Thread(target=s.serve_forever, daemon=True).start()
        os.environ.update({"ADMIRA_PANEL_URL": "http://127.0.0.1:%d" % p.server_port, "ADMIRA_ENERGIA_URL": "http://127.0.0.1:%d/api" % a.server_port, "WIN95_ENERGIA_SECRET": "k" * 40, "ADMIRA_ENERGIA_REAL": "1"})
        tf = os.path.join(AQUI, ".tok-test-modos"); open(tf, "w").write("tok-panel"); os.environ["ADMIRA_PANEL_TOKEN_FILE"] = tf
        try:
            spec = importlib.util.spec_from_file_location("ej_modos", os.path.join(AQUI, "energia-ejecutor.py")); ej = importlib.util.module_from_spec(spec); spec.loader.exec_module(ej)
            import time as _t; ej.time.sleep = lambda *_: None
            self.assertEqual(ej.vuelta(), 3)
            self.assertIn("hackeo", ej.MODOS)
        finally:
            os.remove(tf); p.shutdown(); a.shutdown(); os.environ.pop("ADMIRA_ENERGIA_REAL", None)
        rutas = [x for x, _ in REC["panel"]]
        self.assertEqual(rutas[0], "/modo"); self.assertEqual(REC["panel"][0][1], {"modo": "trabajo", "pcs": ["02"], "dry": False})
        self.assertIn("/captura", rutas, "tras un modo real se pide captura nueva")
        self.assertEqual(rutas.count("/modo"), 1, "la orden con macstudio no llega al panel")
        puts = [r for r in REC["admira"] if r.get("tipo") == "PUT"]
        self.assertTrue(puts and all(x["auth"] and x["ruta"].endswith("?captura=02") and x["jpg"] == "ffd8ff" for x in puts))
        res = {r["id"]: r for r in REC["admira"] if r.get("tipo") == "resultado"}
        self.assertTrue(res["m1"]["ok"]); self.assertFalse(res["m2"]["ok"]); self.assertTrue(res["m3"]["ok"])
        txt = json.dumps(REC["admira"])
        self.assertNotIn("10.1.2.3", txt); self.assertNotIn("u@", txt)


if __name__ == "__main__":
    unittest.main()
