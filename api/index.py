"""Vercel Python Serverless API entrypoint wrapping backend/api/server.py."""
import os
from pathlib import Path
import shutil
import sys
from urllib.parse import parse_qs, urlencode, urlparse

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

IS_VERCEL = bool(os.environ.get('VERCEL', '').strip())
_STATEFUL_EPHEMERAL_PREFIXES = ('/api/auth', '/api/progress', '/api/user-state', '/api/catalog/verify-unit')


def _prepare_vercel_writable_storage() -> None:
    """Copy read-only SQLite snapshots into /tmp so warm invocations can read/append safely."""
    if not IS_VERCEL:
        return
    tmp_db_dir = Path('/tmp/pg_notebook_db')
    tmp_audio_dir = Path('/tmp/pg_notebook_audio')
    tmp_db_dir.mkdir(parents=True, exist_ok=True)
    tmp_audio_dir.mkdir(parents=True, exist_ok=True)

    src_db_dir = ROOT_DIR / 'database'
    for filename in ('catalog.sqlite3', 'question_bank.sqlite3'):
        src = src_db_dir / filename
        dst = tmp_db_dir / filename
        if src.is_file() and not dst.is_file():
            shutil.copy2(src, dst)
            try:
                dst.chmod(0o644)
            except OSError:
                pass

    os.environ.setdefault('PG_DB_DIR', str(tmp_db_dir))
    os.environ.setdefault('PG_AUDIO_DIR', str(tmp_audio_dir))


_prepare_vercel_writable_storage()

from backend.api.server import CatalogHandler, load_env_file  # noqa: E402
from database.database import DB_PATH as CATALOG_DB_PATH  # noqa: E402
from database.seed import seed  # noqa: E402

load_env_file()
if not CATALOG_DB_PATH.is_file():
    seed(CATALOG_DB_PATH)


class handler(CatalogHandler):
    """Vercel serverless HTTP handler inheriting CatalogHandler routing, CORS, and Gemini endpoints."""

    def _normalize_vercel_path(self) -> str:
        parsed = urlparse(self.path)
        params = parse_qs(parsed.query, keep_blank_values=True)
        rewritten = params.pop('__path', None)
        if rewritten:
            subpath = rewritten[0].lstrip('/')
            clean_path = f'/api/{subpath}' if subpath else '/api/health'
        else:
            clean_path = parsed.path
        clean_query = urlencode(params, doseq=True)
        self.path = f'{clean_path}?{clean_query}' if clean_query else clean_path
        return clean_path

    def _respond_stateless_fallback(self) -> None:
        # Returning non-JSON 501 lets frontend authStorage/progressStorage fall back cleanly to browser storage.
        msg = b'Stateful SQLite persistence is disabled on serverless Vercel; using browser storage.'
        self.send_response(501)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(msg)))
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(msg)

    def _is_blocked_on_stateless_vercel(self, path: str) -> bool:
        return IS_VERCEL and any(
            path == prefix or path.startswith(f'{prefix}/') for prefix in _STATEFUL_EPHEMERAL_PREFIXES
        )

    def do_OPTIONS(self):
        self._normalize_vercel_path()
        return super().do_OPTIONS()

    def do_GET(self):
        clean_path = self._normalize_vercel_path()
        if self._is_blocked_on_stateless_vercel(clean_path):
            return self._respond_stateless_fallback()
        return super().do_GET()

    def do_POST(self):
        clean_path = self._normalize_vercel_path()
        if self._is_blocked_on_stateless_vercel(clean_path):
            return self._respond_stateless_fallback()
        return super().do_POST()
