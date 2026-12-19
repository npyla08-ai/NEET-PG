"""Unit and HTTP contract tests for Gemini batch medical translation and SQLite cache."""
import json
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.api.server import CatalogHandler
from backend.services import translation_service


class TranslationServiceTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / 'translations.sqlite3'
        translation_service.initialize(self.db_path)

    def tearDown(self):
        self.tmpdir.cleanup()

    def test_english_passthrough_no_api_call(self):
        res = translation_service.translate_batch(
            {'targetLang': 'en', 'texts': ['Brachial plexus', 'Pronation']},
            path=self.db_path,
        )
        self.assertEqual(res['targetLang'], 'en')
        self.assertEqual(res['translations'], ['Brachial plexus', 'Pronation'])
        self.assertEqual(res['generatedCount'], 0)
        self.assertEqual(res['cachedCount'], 2)

    def test_unsupported_language_and_invalid_payload(self):
        with self.assertRaises(translation_service.TranslationError) as ctx:
            translation_service.translate_batch({'targetLang': 'fr', 'texts': ['Hello']}, path=self.db_path)
        self.assertEqual(ctx.exception.status, 400)

        with self.assertRaises(translation_service.TranslationError):
            translation_service.translate_batch({'targetLang': 'te', 'texts': 'not-a-list'}, path=self.db_path)

        too_many = [f'Item {i}' for i in range(translation_service.MAX_BATCH_TEXTS + 1)]
        with self.assertRaises(translation_service.TranslationError):
            translation_service.translate_batch({'targetLang': 'te', 'texts': too_many}, path=self.db_path)

    @patch.dict('os.environ', {}, clear=True)
    def test_missing_api_key_returns_503(self):
        with self.assertRaises(translation_service.TranslationError) as ctx:
            translation_service.translate_batch({'targetLang': 'hi', 'texts': ['Anatomy']}, path=self.db_path)
        self.assertEqual(ctx.exception.status, 503)
        self.assertIn('GEMINI_API_KEY', str(ctx.exception))

    @patch.dict('os.environ', {'GEMINI_API_KEY': 'test-key'}, clear=True)
    def test_gemini_translation_caches_and_preserves_order(self):
        gemini_payload = {
            'candidates': [
                {
                    'finishReason': 'STOP',
                    'content': {
                        'parts': [
                            {
                                'text': json.dumps(
                                    {
                                        'translations': [
                                            'బ్రాకియల్ ప్లెక్సస్ (Brachial plexus)',
                                            'ప్రొనేషన్ (Pronation)',
                                        ]
                                    },
                                    ensure_ascii=False,
                                )
                            }
                        ]
                    },
                }
            ]
        }

        with patch('backend.services.translation_service._request_gemini', return_value=gemini_payload) as mock_req:
            first = translation_service.translate_batch(
                {'targetLang': 'te', 'texts': ['Brachial plexus', 'Pronation', 'Brachial plexus']},
                path=self.db_path,
            )
            self.assertEqual(mock_req.call_count, 1)
            self.assertEqual(
                first['translations'],
                [
                    'బ్రాకియల్ ప్లెక్సస్ (Brachial plexus)',
                    'ప్రొనేషన్ (Pronation)',
                    'బ్రాకియల్ ప్లెక్సస్ (Brachial plexus)',
                ],
            )
            self.assertEqual(first['generatedCount'], 2)
            self.assertEqual(first['cachedCount'], 1)

            # Second request for cached items should NOT hit Gemini API again
            second = translation_service.translate_batch(
                {'targetLang': 'te', 'texts': ['Pronation', 'Brachial plexus']},
                path=self.db_path,
            )
            self.assertEqual(mock_req.call_count, 1)
            self.assertEqual(second['generatedCount'], 0)
            self.assertEqual(second['cachedCount'], 2)
            self.assertEqual(
                second['translations'],
                ['ప్రొనేషన్ (Pronation)', 'బ్రాకియల్ ప్లెక్సస్ (Brachial plexus)'],
            )


class HttpTranslationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmpdir = tempfile.TemporaryDirectory()
        cls.db_path = Path(cls.tmpdir.name) / 'http_translations.sqlite3'
        cls.orig_db_path = translation_service.DB_PATH
        translation_service.DB_PATH = cls.db_path
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), CatalogHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.origin = 'http://127.0.0.1:' + str(cls.server.server_port)

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)
        translation_service.DB_PATH = cls.orig_db_path
        cls.tmpdir.cleanup()

    def request_json(self, endpoint, method='GET', payload=None):
        data = json.dumps(payload).encode('utf-8') if payload is not None else None
        headers = {'Content-Type': 'application/json'} if payload is not None else {}
        request = Request(self.origin + endpoint, data=data, headers=headers, method=method)
        try:
            with urlopen(request, timeout=5) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            return error.code, json.load(error)

    @patch.dict('os.environ', {'GEMINI_API_KEY': 'fake-key'}, clear=True)
    def test_status_and_post_translate_endpoint(self):
        status, info = self.request_json('/api/translate/status')
        self.assertEqual(status, 200)
        self.assertTrue(info['configured'])
        self.assertEqual(set(info['languages'].keys()), {'en', 'te', 'hi', 'ta', 'kn', 'ml'})

        fake_resp = {
            'candidates': [
                {
                    'finishReason': 'STOP',
                    'content': {
                        'parts': [{'text': json.dumps({'translations': ['अंतःश्वसन (Inspiration)']})}]
                    },
                }
            ]
        }
        with patch('backend.services.translation_service._request_gemini', return_value=fake_resp):
            code, res = self.request_json(
                '/api/translate',
                method='POST',
                payload={'targetLang': 'hi', 'texts': ['Inspiration']},
            )
            self.assertEqual(code, 200)
            self.assertEqual(res['translations'], ['अंतःश्वसन (Inspiration)'])
            self.assertEqual(res['generatedCount'], 1)

        bad_code, _ = self.request_json(
            '/api/translate',
            method='POST',
            payload={'targetLang': 'de', 'texts': ['Test']},
        )
        self.assertEqual(bad_code, 400)


if __name__ == '__main__':
    unittest.main()
