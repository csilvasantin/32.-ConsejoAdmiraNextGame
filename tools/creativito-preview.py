#!/usr/bin/env python3
"""Vista previa local con el motor creativo real. Uso: python3 tools/creativito-preview.py --port 8827

Por defecto genera diseños con la sesión local de Codex. --engine council usa el token existente de máquina, solo en servidor, sin devolverlo al navegador.
No se crean credenciales. Solo escucha en 127.0.0.1 y acepta POST del mismo origen.
"""
import argparse
import json
import os
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
import mimetypes
import threading
import subprocess
import tempfile
import shutil
import re
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parent.parent
UPSTREAM = 'https://www.admira.live/api/council/ask-one'
DISNEY = 'https://www.admira.live/api/council/diseno'
ALLOWED = {'taller-preview.html', 'win95-asistente-taller.mjs', 'win95-asistente-diseno.mjs', 'win95-asistente-escena.mjs', 'admira-logo-retro.svg'}
ACTIVE = threading.BoundedSemaphore(1)


def machine_token():
    value = os.environ.get('COUNCIL_MACHINE_TOKEN') or os.environ.get('CONSUMOS_LECTURAS_TOKEN')
    if value:
        return value.strip()
    try:
        return (Path.home() / '.config/admira/consumos-lecturas.token').read_text().strip()
    except OSError:
        return ''


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        # No imprimir cuerpos de encargos, credenciales ni respuestas del modelo.
        pass

    def reply(self, status, value):
        data = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def valid_host(self):
        return self.headers.get('Host') in {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}

    def disney(self, body=None):
        token = machine_token()
        if not token:
            return self.reply(503, {'ok': False, 'error': 'Falta el acceso local de máquina. Abre https://www.admira.live/taller-preview con tu sesión de Admira 95.'})
        url = DISNEY
        if body is None:
            query = parse_qs(urlsplit(self.path).query)
            value = query.get('id', [''])[0]
            if set(query) != {'id'} or not re.fullmatch(r'[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}', value):
                return self.reply(400, {'ok': False, 'error': 'Identificador de encargo no válido.'})
            url += '?id=' + value
        req = Request(url, data=json.dumps(body).encode() if body is not None else None,
                      method='POST' if body is not None else 'GET',
                      headers={'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Council-Token': token})
        try:
            try:
                response = build_opener(NoRedirect()).open(req, timeout=40)
            except HTTPError as error:
                response = error
            with response:
                data = json.loads(response.read(200000))
                if not isinstance(data, dict):
                    raise ValueError()
                # El navegador nunca recibe cabeceras ni credenciales del proxy.
                allowed = {'ok', 'id', 'encargo', 'estado', 'consejero', 'generacion', 'canal', 'runtime_confirmado', 'error', 'content'}
                return self.reply(response.code, {k: v for k, v in data.items() if k in allowed})
        except (URLError, TimeoutError, ValueError):
            return self.reply(502, {'ok': False, 'error': 'No se pudo confirmar la conexión con Disney. Conserva el encargo y consulta de nuevo.'})

    def do_GET(self):
        if not self.valid_host():
            return self.reply(403, {'ok': False})
        if urlsplit(self.path).path == '/api/council/diseno':
            return self.disney()
        path = self.path.split('?', 1)[0].lstrip('/') or 'taller-preview.html'
        if path not in ALLOWED:
            return self.reply(404, {'ok': False, 'error': 'Ruta no disponible en esta vista previa.'})
        try:
            data = (ROOT / path).read_bytes()
        except OSError:
            return self.reply(404, {'ok': False})
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript' if path.endswith('.mjs') else mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if not self.valid_host() or self.headers.get('Origin') not in {f'http://127.0.0.1:{self.server.server_port}', f'http://localhost:{self.server.server_port}'}:
            return self.reply(403, {'ok': False, 'error': 'Usa el formulario de la vista previa local.'})
        if self.path == '/api/council/diseno':
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= 2500 or self.headers.get_content_type() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(size))
                if not isinstance(body, dict) or set(body) != {'id', 'encargo'}:
                    raise ValueError()
                if not isinstance(body['encargo'], str) or not 1 <= len(body['encargo']) <= 800:
                    raise ValueError()
                if not isinstance(body['id'], str) or not re.fullmatch(r'[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}', body['id']):
                    raise ValueError()
            except (ValueError, TypeError):
                return self.reply(400, {'ok': False, 'error': 'El encargo no es válido.'})
            return self.disney(body)
        if self.path != '/api/council/ask-one':
            return self.reply(404, {'ok': False})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 10000 or self.headers.get_content_type() != 'application/json':
                raise ValueError()
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict) or not isinstance(body.get('encargo'), str) or not 1 <= len(body['encargo']) <= 800:
                raise ValueError()
        except (ValueError, TypeError):
            return self.reply(400, {'ok': False, 'error': 'El encargo no es válido.'})
        token = machine_token() if self.server.engine == 'council' else ''
        if self.server.engine == 'council' and not token:
            return self.reply(503, {'ok': False, 'error': 'Falta el acceso local de máquina al motor del Consejo.'})
        if not ACTIVE.acquire(blocking=False):
            return self.reply(429, {'ok': False, 'error': 'Ya hay un diseño en curso. Espera a que termine.'})
        try:
            if self.server.engine == 'codex':
                binary = shutil.which('codex')
                if not binary:
                    return self.reply(503, {'ok': False, 'error': 'Codex no está instalado en este equipo.'})
                with tempfile.TemporaryDirectory(prefix='creativito-') as folder:
                    output = Path(folder) / 'diseno.json'
                    prompt = 'Responde solo con un JSON {titulo,piezas} de un boceto vectorial 600x240. Máximo 12 piezas con tipo path (d,fill), rect (x,y,width,height,fill), circle (cx,cy,r,fill) o text (x,y,tamano,texto,fill). No uses herramientas, comandos, archivos, red ni servicios externos. Encargo: ' + body['encargo']
                    result = subprocess.run([binary, 'exec', '--ephemeral', '--sandbox', 'read-only', '--skip-git-repo-check', '-C', folder, '-o', str(output), '-'], input=prompt, text=True, capture_output=True, timeout=150)
                    if result.returncode or not output.exists():
                        return self.reply(503, {'ok': False, 'error': 'El motor local no pudo completar el diseño. Revisa la sesión de Codex y reintenta.'})
                    content = output.read_text()[:100000]
                    return self.reply(200, {'ok': True, 'content': content})
            payload = json.dumps({'tipo': 'diseno', 'encargo': body['encargo']}).encode()
            req = Request(UPSTREAM, data=payload, method='POST', headers={'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Council-Token': token})
            with build_opener(NoRedirect()).open(req, timeout=100) as response:
                if 'application/json' not in response.headers.get('Content-Type', ''):
                    return self.reply(502, {'ok': False, 'error': 'El motor ha devuelto una página en lugar del diseño.'})
                data = json.loads(response.read(100000))
                # Solo sale lo necesario para dibujar; no reenviar metadatos de cuenta.
                if not data.get('ok'):
                    return self.reply(502, {'ok': False, 'error': 'El motor no pudo completar el diseño.'})
                return self.reply(200, {'ok': True, 'content': str(data.get('content') or data.get('texto') or '')})
        except HTTPError as e:
            status = 401 if e.code in (401, 403) else 502
            return self.reply(status, {'ok': False, 'error': 'El motor rechazó el acceso de esta máquina.' if status == 401 else 'El motor creativo ha fallado. Puedes reintentar.'})
        except (URLError, TimeoutError, ValueError, subprocess.TimeoutExpired):
            return self.reply(502, {'ok': False, 'error': 'No se pudo completar la conexión con el motor creativo.'})
        finally:
            ACTIVE.release()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8827)
    parser.add_argument('--engine', choices=['codex','council'], default='codex', help='Codex usa la sesión local; council usa el acceso de máquina de Admira.')
    args = parser.parse_args()
    print(f'Vista previa: http://127.0.0.1:{args.port}/taller-preview.html', flush=True)
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    server.engine = args.engine
    server.serve_forever()
