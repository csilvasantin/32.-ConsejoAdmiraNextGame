import importlib.util
import io
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('preview', Path(__file__).with_name('creativito-preview.py'))
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)
ID = '22222222-2222-4222-8222-222222222222'


def handler(method='POST', origin='http://127.0.0.1:8827', payload=None):
    obj = preview.Handler.__new__(preview.Handler)
    obj.server = SimpleNamespace(server_port=8827)
    obj.path = '/api/council/diseno' + ('?id=' + ID if method == 'GET' else '')
    raw = json.dumps(payload or {'id': ID, 'encargo': 'Logo Adobe'}).encode()
    from email.message import Message
    obj.headers = Message()
    for key, value in {'Host': '127.0.0.1:8827', 'Origin': origin, 'Content-Type': 'application/json', 'Content-Length': str(len(raw))}.items():
        obj.headers[key] = value
    obj.rfile = io.BytesIO(raw)
    obj.result = None
    obj.reply = lambda status, data: setattr(obj, 'result', (status, data))
    return obj


class ProxyTests(unittest.TestCase):
    def test_origin_externo_no_entrega(self):
        obj = handler(origin='https://example.com')
        obj.disney = lambda *a: self.fail('No reenviar sin Origin local')
        obj.do_POST()
        self.assertEqual(obj.result[0], 403)

    def test_valida_destino_cuerpo_e_id(self):
        obj = handler(payload={'id': ID, 'encargo': 'Logo', 'url': 'https://example.com'})
        obj.disney = lambda *a: self.fail('No reenviar campos extras')
        obj.do_POST()
        self.assertEqual(obj.result[0], 400)
        obj = handler(method='GET')
        obj.path += '&url=https://example.com'
        with patch.object(preview, 'machine_token', return_value='fixture-token'):
            obj.do_GET()
        self.assertEqual(obj.result[0], 400)

    def test_proxy_fijo_sin_secretos_en_respuesta(self):
        obj = handler()
        response = io.BytesIO(json.dumps({'ok': True, 'encargo': 88, 'estado': 'pending', 'authorization': 'no-publicar'}).encode())
        response.code = 202
        def abrir(request, timeout):
            self.assertEqual(request.full_url, preview.DISNEY)
            self.assertEqual(request.headers['X-council-token'], 'fixture-token')
            self.assertEqual(json.loads(request.data)['id'], ID)
            self.assertEqual(timeout, 40)
            return response
        with patch.object(preview, 'machine_token', return_value='fixture-token'), patch.object(preview, 'build_opener', return_value=SimpleNamespace(open=abrir)):
            obj.do_POST()
        self.assertEqual(obj.result, (202, {'ok': True, 'encargo': 88, 'estado': 'pending'}))


if __name__ == '__main__':
    unittest.main()
