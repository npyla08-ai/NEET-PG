"""Unit and HTTP contract tests for per-student study progress and quiz score history."""
import json
from http.server import ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.request import Request, urlopen

from backend.api.server import CatalogHandler
from backend.services import auth_service, progress_service


class ProgressServiceTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / 'test_progress.sqlite3'

    def tearDown(self):
        self.tmpdir.cleanup()

    def test_per_student_isolation_and_quiz_updates(self):
        progress_service.record_study({
            'studentKey': 'student-a',
            'subject': 'Anatomy',
            'sectionTitle': 'Upper Limb',
            'unitId': 'ANAT-S02-C02-U01',
            'unitTitle': 'Boundaries and contents of axilla',
            'sessionId': 'ANAT-S02-C02-U01-s1',
            'sessionTitle': 'Axillary inlet, base, and walls',
            'completed': False,
        }, path=self.db_path)

        # Mark completed on second visit
        res = progress_service.record_study({
            'studentKey': 'student-a',
            'subject': 'Anatomy',
            'sectionTitle': 'Upper Limb',
            'unitId': 'ANAT-S02-C02-U01',
            'unitTitle': 'Boundaries and contents of axilla',
            'sessionId': 'ANAT-S02-C02-U01-s1',
            'sessionTitle': 'Axillary inlet, base, and walls',
            'completed': True,
        }, path=self.db_path)
        self.assertTrue(res['item']['completed'])
        self.assertEqual(res['item']['visits'], 2)

        # Save improving quiz attempts for student-a
        progress_service.upsert_quiz({
            'id': 'quiz-1',
            'studentKey': 'student-a',
            'subject': 'Anatomy',
            'subtopic': 'Boundaries and contents of axilla',
            'totalQuestions': 10,
            'answeredQuestions': 10,
            'correctAnswers': 6,
            'startedAt': '2026-12-01T10:00:00Z',
        }, path=self.db_path)
        progress_service.upsert_quiz({
            'id': 'quiz-2',
            'studentKey': 'student-a',
            'subject': 'Anatomy',
            'subtopic': 'Boundaries and contents of axilla',
            'totalQuestions': 10,
            'answeredQuestions': 10,
            'correctAnswers': 9,
            'startedAt': '2026-12-01T11:00:00Z',
        }, path=self.db_path)

        # Student B should have empty progress
        b_data = progress_service.get_progress('student-b', path=self.db_path)
        self.assertEqual(len(b_data['study']), 0)
        self.assertEqual(len(b_data['quizzes']), 0)

        a_data = progress_service.get_progress('student-a', path=self.db_path)
        self.assertEqual(len(a_data['study']), 1)
        self.assertEqual(len(a_data['quizzes']), 2)
        self.assertEqual(a_data['quizzes'][0]['percentage'], 60.0)
        self.assertEqual(a_data['quizzes'][1]['percentage'], 90.0)

    def test_completion_preserve_reset_and_clear_isolation(self):
        progress_service.record_study({
            'studentKey': 'student-x',
            'subject': 'Anatomy',
            'unitId': 'ANAT-S01-C01-U01',
            'unitTitle': 'Anatomical position',
            'sessionId': 's1',
            'sessionTitle': 'Position',
            'completed': True,
        }, path=self.db_path)
        progress_service.record_study({
            'studentKey': 'student-y',
            'subject': 'Anatomy',
            'unitId': 'ANAT-S01-C01-U01',
            'unitTitle': 'Anatomical position',
            'sessionId': 's1',
            'sessionTitle': 'Position',
            'completed': True,
        }, path=self.db_path)

        # Visit with omitted completed preserves completion
        keep = progress_service.record_study({
            'studentKey': 'student-x',
            'subject': 'Anatomy',
            'unitId': 'ANAT-S01-C01-U01',
            'unitTitle': 'Anatomical position',
            'sessionId': 's1',
            'sessionTitle': 'Position',
        }, path=self.db_path)
        self.assertTrue(keep['item']['completed'])

        # Explicit completed=False resets completion
        reset = progress_service.record_study({
            'studentKey': 'student-x',
            'subject': 'Anatomy',
            'unitId': 'ANAT-S01-C01-U01',
            'unitTitle': 'Anatomical position',
            'sessionId': 's1',
            'sessionTitle': 'Position',
            'completed': False,
        }, path=self.db_path)
        self.assertFalse(reset['item']['completed'])
        self.assertEqual(reset['item']['completedAt'], '')

        # Clearing student-x must not affect student-y
        progress_service.clear_progress('student-x', path=self.db_path)
        self.assertEqual(len(progress_service.get_progress('student-x', path=self.db_path)['study']), 0)
        self.assertEqual(len(progress_service.get_progress('student-y', path=self.db_path)['study']), 1)


class HttpProgressTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmpdir = tempfile.TemporaryDirectory()
        cls.orig_db = progress_service.DB_PATH
        cls.orig_auth_db = auth_service.DB_PATH
        progress_service.DB_PATH = Path(cls.tmpdir.name) / 'http_progress.sqlite3'
        auth_service.DB_PATH = Path(cls.tmpdir.name) / 'http_auth.sqlite3'
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), CatalogHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.origin = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)
        progress_service.DB_PATH = cls.orig_db
        auth_service.DB_PATH = cls.orig_auth_db
        cls.tmpdir.cleanup()

    def request_json(self, path, method='GET', payload=None, headers=None):
        from urllib.error import HTTPError
        req_headers = dict(headers or {})
        data = None
        if payload is not None:
            data = json.dumps(payload).encode('utf-8')
            req_headers.setdefault('Content-Type', 'application/json')
        req = Request(self.origin + path, data=data, headers=req_headers, method=method)
        try:
            with urlopen(req, timeout=5) as resp:
                return resp.status, json.load(resp)
        except HTTPError as err:
            return err.code, json.load(err)

    def test_progress_and_user_state_isolation(self):
        # Unauthenticated requests rejected
        status, _ = self.request_json('/api/progress')
        self.assertEqual(status, 401)
        status, _ = self.request_json('/api/user-state')
        self.assertEqual(status, 401)
        status, _ = self.request_json('/api/catalog/verify-unit', 'POST', {'unitId': 'ANAT-S01-C01-U01'})
        self.assertEqual(status, 401)

        # Register Student A and Student B
        _, stu_a = self.request_json('/api/auth/register', 'POST', {
            'email': 'stua@iso.edu',
            'password': 'passwordA',
            'name': 'Student A',
            'role': 'student',
        })
        _, stu_b = self.request_json('/api/auth/register', 'POST', {
            'email': 'stub@iso.edu',
            'password': 'passwordB',
            'name': 'Student B',
            'role': 'student',
        })
        headers_a = {'Authorization': f"Bearer {stu_a['token']}"}
        headers_b = {'Authorization': f"Bearer {stu_b['token']}"}

        # Student cannot verify curriculum topics (403 Forbidden)
        status, _ = self.request_json('/api/catalog/verify-unit', 'POST', {'unitId': 'ANAT-S01-C01-U01'}, headers=headers_a)
        self.assertEqual(status, 403)

        # Student A records study, quiz & personal state (even trying spoofed studentKey)
        status, _ = self.request_json('/api/progress/study', 'POST', {
            'studentKey': f"user:{stu_b['user']['id']}",
            'subject': 'Anatomy',
            'unitId': 'ANAT-S02-C01-U01',
            'unitTitle': 'Clavicle & scapula osteology',
            'sessionId': 's1',
            'sessionTitle': 'Clavicle osteology',
            'completed': True,
        }, headers=headers_a)
        self.assertEqual(status, 200)

        status, _ = self.request_json('/api/progress/quiz', 'POST', {
            'id': 'q-http-1',
            'subject': 'Pathology',
            'subtopic': 'Cell Injury',
            'totalQuestions': 5,
            'answeredQuestions': 5,
            'correctAnswers': 4,
        }, headers=headers_a)
        self.assertEqual(status, 200)

        status, _ = self.request_json('/api/progress/attempt', 'POST', {
            'id': 'att-1',
            'questionId': 'shared-q-99',
            'quizAttemptId': 'q-http-1',
            'subject': 'Pathology',
            'topic': 'Cell Injury',
            'difficulty': 'light',
            'selectedIndex': 1,
            'correct': True,
        }, headers=headers_a)
        self.assertEqual(status, 200)

        status, _ = self.request_json('/api/user-state', 'POST', {
            'bookmarks': ['ANAT-S02-C01-U01'],
            'recent': ['ANAT-S02-C01-U01'],
            'wishlist': [{'id': 'fc-1', 'front': 'Q', 'back': 'A'}],
            'mcqWishlist': [{'id': 'mcq-1', 'question': 'Saved MCQ?', 'answerIndex': 0}],
        }, headers=headers_a)
        self.assertEqual(status, 200)

        # Student A sees own data under user:<id>
        status, data_a = self.request_json('/api/progress', headers=headers_a)
        self.assertEqual(status, 200)
        self.assertEqual(data_a['studentKey'], f"user:{stu_a['user']['id']}")
        self.assertEqual(len(data_a['study']), 1)
        self.assertEqual(len(data_a['quizzes']), 1)
        self.assertEqual(len(data_a['attempts']), 1)
        self.assertEqual(data_a['attempts'][0]['questionId'], 'shared-q-99')
        self.assertEqual(data_a['quizzes'][0]['percentage'], 80.0)

        status, state_a = self.request_json('/api/user-state', headers=headers_a)
        self.assertEqual(status, 200)
        self.assertEqual(state_a['bookmarks'], ['ANAT-S02-C01-U01'])
        self.assertEqual(len(state_a['wishlist']), 1)
        self.assertEqual(len(state_a['mcqWishlist']), 1)

        # Student B MUST see zero data even if spoofing studentKey=user:<stu_a_id>
        status, data_b = self.request_json(f"/api/progress?studentKey=user:{stu_a['user']['id']}", headers=headers_b)
        self.assertEqual(status, 200)
        self.assertEqual(data_b['studentKey'], f"user:{stu_b['user']['id']}")
        self.assertEqual(len(data_b['study']), 0)
        self.assertEqual(len(data_b['quizzes']), 0)
        self.assertEqual(len(data_b['attempts']), 0)

        status, state_b = self.request_json('/api/user-state', headers=headers_b)
        self.assertEqual(status, 200)
        self.assertEqual(state_b['bookmarks'], [])
        self.assertEqual(state_b['recent'], [])
        self.assertEqual(state_b['wishlist'], [])
        self.assertEqual(state_b['mcqWishlist'], [])


if __name__ == '__main__':
    unittest.main()
