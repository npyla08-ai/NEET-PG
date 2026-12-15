"""Unit and HTTP contract tests for student and medical reviewer authentication."""
import json
from http.server import ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.api.server import CatalogHandler
from backend.services import auth_service


class AuthServiceTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / 'test_auth.sqlite3'

    def tearDown(self):
        self.tmpdir.cleanup()

    def test_register_and_login_student_and_faculty(self):
        student = auth_service.register({
            'email': 'Student@Example.com',
            'password': 'secret123',
            'name': 'Aarav Patel',
            'role': 'student',
            'title': 'NEET-PG 2027',
        }, path=self.db_path)
        self.assertEqual(student['user']['email'], 'student@example.com')
        self.assertEqual(student['user']['role'], 'student')
        self.assertTrue(student['token'])

        faculty = auth_service.register({
            'email': 'dr.sharma@hospital.org',
            'password': 'doctorpass',
            'name': 'Dr. Rajesh Sharma',
            'role': 'faculty',
            'title': 'MS (General Surgery) · Professor',
            'specialty': 'Surgical Anatomy',
        }, path=self.db_path)
        self.assertEqual(faculty['user']['role'], 'faculty')
        self.assertEqual(faculty['user']['title'], 'MS (General Surgery) · Professor')

        # Duplicate email rejected
        with self.assertRaises(auth_service.AuthError) as ctx:
            auth_service.register({
                'email': 'student@example.com',
                'password': 'anotherpassword',
                'name': 'Duplicate',
                'role': 'student',
            }, path=self.db_path)
        self.assertEqual(ctx.exception.status, 409)

        # Role mismatch on login rejected
        with self.assertRaises(auth_service.AuthError) as ctx_role:
            auth_service.login({
                'email': 'dr.sharma@hospital.org',
                'password': 'doctorpass',
                'role': 'student',
            }, path=self.db_path)
        self.assertEqual(ctx_role.exception.status, 403)

        # Valid login returns session token and user
        logged = auth_service.login({
            'email': 'dr.sharma@hospital.org',
            'password': 'doctorpass',
            'role': 'faculty',
        }, path=self.db_path)
        me = auth_service.get_session_user(logged['token'], path=self.db_path)
        self.assertIsNotNone(me)
        self.assertEqual(me['name'], 'Dr. Rajesh Sharma')

        # Logout invalidates session
        auth_service.logout(logged['token'], path=self.db_path)
        self.assertIsNone(auth_service.get_session_user(logged['token'], path=self.db_path))

    def test_update_name_email_and_password(self):
        student = auth_service.register({
            'email': 'old.name@example.com',
            'password': 'password1',
            'name': 'Rohan Mehta',
            'role': 'student',
        }, path=self.db_path)
        other = auth_service.register({
            'email': 'taken@example.com',
            'password': 'password2',
            'name': 'Other User',
            'role': 'student',
        }, path=self.db_path)
        self.assertNotEqual(student['user']['id'], other['user']['id'])

        # Duplicate email rejected
        with self.assertRaises(auth_service.AuthError) as ctx_dup:
            auth_service.update_account(student['token'], {
                'email': 'taken@example.com',
            }, path=self.db_path)
        self.assertEqual(ctx_dup.exception.status, 409)

        # Wrong current password rejected
        with self.assertRaises(auth_service.AuthError) as ctx_pw:
            auth_service.update_account(student['token'], {
                'currentPassword': 'wrong',
                'newPassword': 'newpassword99',
            }, path=self.db_path)
        self.assertEqual(ctx_pw.exception.status, 401)

        # Update name, email, and password
        res = auth_service.update_account(student['token'], {
            'name': 'Rohan Kumar Mehta',
            'email': 'rohan.new@example.com',
            'currentPassword': 'password1',
            'newPassword': 'newpassword99',
        }, path=self.db_path)
        self.assertTrue(res['emailChanged'])
        self.assertEqual(res['previousEmail'], 'old.name@example.com')
        self.assertEqual(res['user']['name'], 'Rohan Kumar Mehta')
        self.assertEqual(res['user']['email'], 'rohan.new@example.com')

        # Old password rejected, new password works
        with self.assertRaises(auth_service.AuthError):
            auth_service.login({'email': 'rohan.new@example.com', 'password': 'password1'}, path=self.db_path)
        logged = auth_service.login({'email': 'rohan.new@example.com', 'password': 'newpassword99'}, path=self.db_path)
        self.assertEqual(logged['user']['name'], 'Rohan Kumar Mehta')

    def test_password_max_length_and_expired_session_cleanup(self):
        with self.assertRaises(auth_service.AuthError) as ctx:
            auth_service.register({
                'email': 'longpw@example.com',
                'password': 'a' * 257,
                'name': 'Long PW',
                'role': 'student',
            }, path=self.db_path)
        self.assertEqual(ctx.exception.status, 400)

        user = auth_service.register({
            'email': 'cleanup@example.com',
            'password': 'validpassword',
            'name': 'Cleanup User',
            'role': 'student',
        }, path=self.db_path)
        with auth_service.connect(self.db_path) as db, db:
            db.execute(
                "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
                ('expired-tok', user['user']['id'], '2020-01-01T00:00:00+00:00', '2020-01-02T00:00:00+00:00'),
            )
        auth_service.login({'email': 'cleanup@example.com', 'password': 'validpassword'}, path=self.db_path)
        with auth_service.connect(self.db_path) as db:
            row = db.execute("SELECT token FROM sessions WHERE token = 'expired-tok'").fetchone()
            self.assertIsNone(row)


class HttpAuthApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmpdir = tempfile.TemporaryDirectory()
        cls.orig_db = auth_service.DB_PATH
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
        auth_service.DB_PATH = cls.orig_db
        cls.tmpdir.cleanup()

    def request_json(self, path, method='GET', payload=None, headers=None):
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

    def test_auth_http_flow(self):
        status, body = self.request_json('/api/auth/register', 'POST', {
            'email': 'dr.anita@med.edu',
            'password': 'strongpassword',
            'name': 'Dr. Anita Verma',
            'role': 'faculty',
            'title': 'MD Anatomy · Associate Professor',
            'specialty': 'Gross Anatomy',
        })
        self.assertEqual(status, 200)
        self.assertEqual(body['user']['role'], 'faculty')
        token = body['token']

        status, me_body = self.request_json('/api/auth/me', headers={'Authorization': f'Bearer {token}'})
        self.assertEqual(status, 200)
        self.assertEqual(me_body['user']['name'], 'Dr. Anita Verma')

        status, _ = self.request_json('/api/auth/logout', 'POST', {}, headers={'Authorization': f'Bearer {token}'})
        self.assertEqual(status, 200)

        status, unauth = self.request_json('/api/auth/me', headers={'Authorization': f'Bearer {token}'})
        self.assertEqual(status, 401)
        self.assertIn('error', unauth)

        status, login_body = self.request_json('/api/auth/login', 'POST', {
            'email': 'dr.anita@med.edu',
            'password': 'strongpassword',
            'role': 'faculty',
        })
        self.assertEqual(status, 200)
        self.assertEqual(login_body['user']['title'], 'MD Anatomy · Associate Professor')
        new_token = login_body['token']

        status, updated = self.request_json('/api/auth/update', 'POST', {
            'name': 'Dr. Anita K Verma',
            'email': 'dr.anita.verma@med.edu',
        }, headers={'Authorization': f'Bearer {new_token}'})
        self.assertEqual(status, 200)
        self.assertEqual(updated['user']['name'], 'Dr. Anita K Verma')
        self.assertEqual(updated['user']['email'], 'dr.anita.verma@med.edu')


if __name__ == '__main__':
    unittest.main()
