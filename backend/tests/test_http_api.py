"""Real HTTP contract tests against an ephemeral local development API server."""
import json
import threading
import unittest
from unittest.mock import patch
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.api.server import CatalogHandler
from database.seed import seed

PROJECT = Path(__file__).resolve().parents[2]
BUNDLED = json.loads((PROJECT/'frontend/src/data/anatomy-plan.json').read_text())


class HttpCatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        seed()  # project-local development SQLite, no external server
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), CatalogHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.origin = 'http://127.0.0.1:' + str(cls.server.server_port)

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)

    def request_json(self, endpoint, method='GET'):
        request = Request(self.origin+endpoint, method=method)
        try:
            with urlopen(request, timeout=5) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            return error.code, json.load(error)

    def post_practice(self, payload, headers=None, endpoint='/api/practice/generate'):
        request = Request(self.origin + endpoint, data=json.dumps(payload).encode(), headers=headers or {'Content-Type': 'application/json'}, method='POST')
        try:
            with urlopen(request, timeout=5) as response: return response.status, json.load(response)
        except HTTPError as error: return error.code, json.load(error)

    @patch.dict('os.environ', {}, clear=True)
    def test_practice_missing_key_and_status(self):
        status, result = self.request_json('/api/practice/status')
        self.assertEqual(status, 200)
        self.assertFalse(result['configured'])
        self.assertNotIn('key', result)
        status, body = self.post_practice({'kind': 'flashcards', 'subject': 'Anatomy', 'topic': 'HttpTestMissingTopic', 'difficulty': 'light', 'count': 2})
        self.assertEqual(status, 503)
        self.assertIn('not configured', body['error'])

        # Fetch endpoint reports prompt without requiring Gemini key
        f_status, f_body = self.post_practice(
            {'kind': 'mcqs', 'subject': 'Anatomy', 'topic': 'HttpTestMissingTopic', 'difficulty': 'light', 'count': 2, 'mix': {'clinical': 1, 'theoretical': 1, 'image': 0}},
            endpoint='/api/practice/fetch',
        )
        self.assertEqual(f_status, 200)
        self.assertTrue(f_body['promptRequired'])
        self.assertIn('No light questions found for HttpTestMissingTopic', f_body['message'])

    def test_practice_invalid_input_and_origin(self):
        self.assertEqual(self.post_practice({})[0], 400)
        self.assertEqual(self.post_practice({}, {'Content-Type': 'text/plain'})[0], 415)
        self.assertEqual(self.post_practice({}, {'Content-Type': 'application/json', 'Origin': 'https://untrusted.example'})[0], 403)

    @patch('backend.api.server.practice_service.generate', return_value={'items': [{'front': 'Test prompt', 'back': 'Test answer'}]})
    def test_practice_response(self, generate):
        status, result = self.post_practice({'kind': 'flashcards'})
        self.assertEqual(status, 200)
        self.assertEqual(result['items'][0]['front'], 'Test prompt')
        generate.assert_called_once_with({'kind': 'flashcards'})

    def test_health(self):
        status, body = self.request_json('/api/health')
        self.assertEqual(status, 200)
        self.assertEqual(body['status'], 'ok')

    def test_catalog_contract_matches_bundle(self):
        status, body = self.request_json('/api/catalog')
        self.assertEqual(status, 200)
        self.assertEqual(body, BUNDLED)

    def test_search(self):
        status, body = self.request_json('/api/units?q=brachial')
        self.assertEqual(status, 200)
        self.assertTrue(any('brachial' in item['title'].lower() for item in body['items']))

    def test_missing_unit_and_read_only(self):
        self.assertEqual(self.request_json('/api/units/not-found')[0], 404)
        self.assertEqual(self.request_json('/api/catalog', 'POST')[0], 405)


if __name__ == '__main__':
    unittest.main()
