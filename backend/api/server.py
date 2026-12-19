"""Local development API with read-only catalog and Gemini practice generation.
Future FastAPI migration can reuse services/catalog_service.py unchanged.
"""
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, unquote

# Local Vite development origins plus optional comma-separated CORS_ALLOWED_ORIGINS for deployed frontends.
DEV_ORIGINS = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"}


def get_allowed_origins() -> set[str]:
    extra = os.environ.get('CORS_ALLOWED_ORIGINS', '')
    origins = set(DEV_ORIGINS)
    for item in extra.split(','):
        cleaned = item.strip().rstrip('/')
        if cleaned:
            origins.add(cleaned)
    for vercel_env in ('VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL'):
        host = os.environ.get(vercel_env, '').strip().rstrip('/')
        if host:
            origins.add(host if host.startswith(('http://', 'https://')) else f'https://{host}')
    return origins
from ..services import catalog_service as svc
from ..services import practice_service
from ..services import auth_service
from ..services import progress_service
from ..services import audio_overview_service
from ..services import translation_service

GENERATION_LOCK = threading.BoundedSemaphore(2)
TRANSLATION_LOCK = threading.BoundedSemaphore(4)

class CatalogHandler(BaseHTTPRequestHandler):
    def _is_allowed_origin(self, origin: str) -> bool:
        if not origin:
            return True
        if origin in get_allowed_origins():
            return True
        req_host = self.headers.get('Host', '').strip().lower()
        return bool(req_host and urlparse(origin).netloc.lower() == req_host)

    def _send_cors_headers(self):
        origin = self.headers.get('Origin', '').rstrip('/')
        if origin and self._is_allowed_origin(origin):
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')

    def respond(self, status: int, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        origin = self.headers.get('Origin', '').rstrip('/')
        if origin and not self._is_allowed_origin(origin):
            return self.respond(403, {'error': 'Origin not allowed'})
        self.send_response(204)
        self.send_header('Content-Length', '0')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self._send_cors_headers()
        self.end_headers()

    def respond_audio_file(self, file_path):
        data = file_path.read_bytes()
        total = len(data)
        range_header = self.headers.get('Range', '')
        origin = self.headers.get('Origin', '').rstrip('/')
        allowed = get_allowed_origins()
        if range_header.startswith('bytes='):
            spec = range_header.removeprefix('bytes=').strip()
            parts = spec.split('-', 1)
            try:
                start = int(parts[0]) if parts[0] else 0
                end = int(parts[1]) if len(parts) > 1 and parts[1] else total - 1
            except ValueError:
                return self.respond(416, {'error': 'Invalid range'})
            start = max(0, start)
            end = min(total - 1, end)
            if start > end or start >= total:
                return self.respond(416, {'error': 'Range not satisfiable'})
            chunk = data[start:end + 1]
            self.send_response(206)
            self.send_header('Content-Type', 'audio/wav')
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Range', f'bytes {start}-{end}/{total}')
            self.send_header('Content-Length', str(len(chunk)))
            self.send_header('Cache-Control', 'public, max-age=86400')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if origin in allowed:
                self.send_header('Access-Control-Allow-Origin', origin)
                self.send_header('Vary', 'Origin')
            self.end_headers()
            self.wfile.write(chunk)
            return

        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav')
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(total))
        self.send_header('Cache-Control', 'public, max-age=86400')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if origin in allowed:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.end_headers()
        self.wfile.write(data)

    def _authenticated_user(self, body_token: str = ''):
        auth_header = self.headers.get('Authorization', '')
        token = auth_header.removeprefix('Bearer ').strip() if auth_header.startswith('Bearer ') else str(body_token or '').strip()
        return auth_service.get_session_user(token) if token else None

    def _resolved_student_key(self, user: dict) -> str:
        student_key = f"user:{user['id']}"
        legacy_key = f"user:{str(user.get('email', '')).lower()}"
        if legacy_key and legacy_key != student_key:
            progress_service.migrate_student_key(legacy_key, student_key)
        return student_key

    def do_GET(self):
        parsed = urlparse(self.path)
        params = parse_qs(parsed.query)
        path = parsed.path
        if path == '/api/practice/status': return self.respond(200, practice_service.configuration())
        if path == '/api/translate/status': return self.respond(200, translation_service.configuration())
        if path == '/api/practice/bank':
            kind = params.get('kind', ['mcqs'])[0]
            subject = params.get('subject', [''])[0]
            topic = (params.get('topic') or params.get('module') or [''])[0]
            difficulty = params.get('difficulty', ['moderate'])[0]
            try:
                return self.respond(200, practice_service.bank_stats(kind, subject, topic, difficulty))
            except ValueError as err:
                return self.respond(400, {'error': str(err)})
        if path == '/api/progress':
            user = self._authenticated_user()
            if not user:
                return self.respond(401, {'error': 'Authentication required'})
            return self.respond(200, progress_service.get_progress(self._resolved_student_key(user)))
        if path == '/api/user-state':
            user = self._authenticated_user()
            if not user:
                return self.respond(401, {'error': 'Authentication required'})
            return self.respond(200, progress_service.get_user_state(self._resolved_student_key(user)))
        if path == '/api/audio':
            user = self._authenticated_user()
            if not user:
                return self.respond(401, {'error': 'Authentication required'})
            try:
                return self.respond(200, audio_overview_service.get_audio(params.get('unitId', [''])[0]))
            except audio_overview_service.AudioError as err:
                return self.respond(err.status, {'error': str(err)})
        if path.startswith('/api/audio/file/'):
            unit_id = unquote(path.removeprefix('/api/audio/file/')).strip()
            file_path = audio_overview_service.get_audio_file_path(unit_id)
            if not file_path:
                return self.respond(404, {'error': 'Audio file not found'})
            return self.respond_audio_file(file_path)
        if path == '/api/health': return self.respond(200, {'status':'ok','stage':'phase-1-development'})
        if path == '/api/auth/me':
            user = self._authenticated_user()
            return self.respond(200, {'user': user}) if user else self.respond(401, {'error': 'Not authenticated'})
        if path == '/api/catalog': return self.respond(200, svc.full_catalog())
        if path == '/api/sections': return self.respond(200, {'items':svc.list_sections()})
        if path == '/api/chapters': return self.respond(200, {'items':svc.list_chapters(params.get('section',[None])[0])})
        if path == '/api/units': return self.respond(200, {'items':svc.list_units(params.get('chapter',[None])[0],params.get('q',[''])[0][:100])})
        if path.startswith('/api/units/'):
            unit = svc.get_unit(path.removeprefix('/api/units/'))
            return self.respond(200,unit) if unit else self.respond(404,{'error':'unit not found'})
        return self.respond(404, {'error':'not found'})

    def do_POST(self):
        parsed_path = urlparse(self.path).path
        allowed_post_paths = {
            '/api/practice/fetch',
            '/api/practice/generate',
            '/api/translate',
            '/api/catalog/verify-unit',
            '/api/auth/register',
            '/api/auth/login',
            '/api/auth/logout',
            '/api/auth/update',
            '/api/progress/study',
            '/api/progress/quiz',
            '/api/progress/attempt',
            '/api/progress/clear',
            '/api/user-state',
            '/api/audio/generate',
        }
        if parsed_path not in allowed_post_paths:
            return self.respond(405, {'error': 'method not allowed'})
        # Local development only; reject cross-site form posts before spending API quota.
        origin = self.headers.get('Origin', '').rstrip('/')
        if origin and not self._is_allowed_origin(origin):
            return self.respond(403, {'error': 'Origin not allowed'})
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            return self.respond(415, {'error': 'Use application/json'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 262_144:
                return self.respond(413, {'error': 'Request is empty or too large'})
            data = json.loads(self.rfile.read(size))
        except (ValueError, UnicodeError):
            return self.respond(400, {'error': 'Invalid JSON request'})

        if parsed_path in {'/api/auth/register', '/api/auth/login', '/api/auth/logout', '/api/auth/update'}:
            try:
                if parsed_path == '/api/auth/register':
                    return self.respond(200, auth_service.register(data))
                if parsed_path == '/api/auth/login':
                    return self.respond(200, auth_service.login(data))
                auth_header = self.headers.get('Authorization', '')
                token = auth_header.removeprefix('Bearer ').strip() if auth_header.startswith('Bearer ') else str(data.get('token', ''))
                if parsed_path == '/api/auth/update':
                    result = auth_service.update_account(token, data)
                    student_key = f"user:{result['user']['id']}"
                    if result.get('emailChanged'):
                        progress_service.migrate_student_key(f"user:{str(result.get('previousEmail', '')).lower()}", student_key)
                    return self.respond(200, {'user': result['user']})
                return self.respond(200, auth_service.logout(token))
            except auth_service.AuthError as error:
                return self.respond(error.status, {'error': str(error)})

        if parsed_path in {'/api/progress/study', '/api/progress/quiz', '/api/progress/attempt', '/api/progress/clear', '/api/user-state'}:
            user = self._authenticated_user(data.get('token', '') if isinstance(data, dict) else '')
            if not user:
                return self.respond(401, {'error': 'Authentication required'})
            student_key = self._resolved_student_key(user)
            try:
                if parsed_path == '/api/user-state':
                    return self.respond(200, progress_service.save_user_state(student_key, data))
                payload = dict(data) if isinstance(data, dict) else {}
                payload['studentKey'] = student_key
                if parsed_path == '/api/progress/study':
                    return self.respond(200, progress_service.record_study(payload))
                if parsed_path == '/api/progress/quiz':
                    return self.respond(200, progress_service.upsert_quiz(payload))
                if parsed_path == '/api/progress/attempt':
                    payload['userId'] = student_key
                    return self.respond(200, progress_service.record_question_attempt(payload))
                return self.respond(200, progress_service.clear_progress(student_key))
            except ValueError as err:
                return self.respond(400, {'error': str(err)})

        if parsed_path == '/api/catalog/verify-unit':
            user = self._authenticated_user(data.get('token', '') if isinstance(data, dict) else '')
            if not user:
                return self.respond(401, {'error': 'Sign in as Medical Reviewer / Faculty to verify topics.'})
            if user.get('role') != 'faculty':
                return self.respond(403, {'error': 'Only Medical Reviewer / Faculty accounts can verify topics.'})
            unit_id = data.get('unitId', '')
            reviewer_name = data.get('reviewerName') or user.get('name', '')
            reviewer_title = data.get('reviewerTitle') or user.get('title', '')
            notes = data.get('notes', '')
            if not unit_id:
                return self.respond(400, {'error': 'unitId is required'})
            res = svc.verify_unit_permanently(unit_id, reviewer_name, reviewer_title, notes)
            return self.respond(200, res)

        if parsed_path == '/api/audio/generate':
            user = self._authenticated_user(data.get('token', '') if isinstance(data, dict) else '')
            if not user:
                return self.respond(401, {'error': 'Sign in to generate or listen to Audio Overviews.'})
            force_regen = bool(data.get('forceRegenerate', False)) if isinstance(data, dict) else False
            if force_regen and user.get('role') != 'faculty':
                return self.respond(403, {'error': 'Only Medical Reviewer / Faculty accounts can regenerate audio.'})
            try:
                res = audio_overview_service.generate_audio(
                    data,
                    generated_by=str(user.get('name') or user.get('email') or 'Learner'),
                    force_regenerate=force_regen,
                )
                return self.respond(200, res)
            except audio_overview_service.AudioError as err:
                return self.respond(err.status, {'error': str(err)})

        if parsed_path == '/api/practice/fetch':
            try:
                return self.respond(200, practice_service.fetch_questions(data))
            except practice_service.PracticeError as error:
                return self.respond(error.status, {'error': str(error)})

        if parsed_path == '/api/translate':
            if not TRANSLATION_LOCK.acquire(blocking=False):
                return self.respond(429, {'error': 'Translation is busy. Please try again shortly.'})
            try:
                return self.respond(200, translation_service.translate_batch(data))
            except translation_service.TranslationError as error:
                return self.respond(error.status, {'error': str(error)})
            finally:
                TRANSLATION_LOCK.release()

        if not GENERATION_LOCK.acquire(blocking=False):
            return self.respond(429, {'error': 'Generation is busy. Please try again shortly.'})
        try:
            user = self._authenticated_user(data.get('token', '') if isinstance(data, dict) else '')
            if user and isinstance(user.get('id'), str):
                return self.respond(200, practice_service.generate(data, created_by=user['id']))
            return self.respond(200, practice_service.generate(data))
        except practice_service.PracticeError as error:
            return self.respond(error.status, {'error': str(error)})
        finally:
            GENERATION_LOCK.release()


def load_env_file():
    from pathlib import Path
    current = Path(__file__).resolve().parent
    for candidate in (current / '.env', current.parent / '.env', current.parent.parent / '.env'):
        if candidate.is_file():
            try:
                with open(candidate, 'r', encoding='utf-8') as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith('#') and '=' in line:
                            k, v = line.split('=', 1)
                            k, v = k.strip(), v.strip().strip('"').strip("'")
                            if k and k not in os.environ:
                                os.environ[k] = v
                break
            except OSError:
                pass


if __name__ == '__main__':
    import os
    load_env_file()
    from database.seed import seed
    seed()
    host = os.environ.get('HOST', '127.0.0.1')
    port = int(os.environ.get('PORT', '8765'))
    print(f'Public catalog API: http://{host}:{port}/api/health')
    ThreadingHTTPServer((host,port),CatalogHandler).serve_forever()
