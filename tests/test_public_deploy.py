import threading
import unittest
from unittest.mock import patch
from http.server import ThreadingHTTPServer
import requests
import app


class PublicDeploymentTests(unittest.TestCase):
    def test_public_routes_require_secret_and_never_expose_camera(self):
        with patch.object(app, 'PUBLIC_MODE', True), patch.object(app, 'API_TOKEN', 'x' * 64):
            server = ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            base = f'http://127.0.0.1:{server.server_port}'
            headers = {'X-EnglishLens-Token': 'x' * 64}
            try:
                self.assertEqual(requests.get(base + '/healthz', timeout=3).status_code, 200)
                self.assertEqual(requests.get(base + '/api/status', timeout=3).status_code, 401)
                self.assertEqual(requests.get(base + '/api/status', headers=headers, timeout=3).status_code, 200)
                for path in ('/api/frame', '/api/stream'):
                    self.assertEqual(requests.get(base + path, headers=headers, timeout=3).status_code, 403)
                self.assertEqual(requests.post(base + '/api/camera/connect', headers=headers, json={'ip': '127.0.0.1'}, timeout=3).status_code, 403)
                self.assertEqual(requests.post(base + '/api/infer', data=b'x', timeout=3).status_code, 401)
            finally:
                server.shutdown()
                server.server_close()
                worker.join()
