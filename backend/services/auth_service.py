"""SQLite-backed authentication service for PG Notebook Students and Medical Reviewers.
Uses Python standard library hashlib.pbkdf2_hmac and secrets for zero-dependency security.
"""
from contextlib import closing
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
from pathlib import Path
import secrets
import sqlite3
import uuid

DB_PATH = Path(__file__).resolve().parents[2] / 'database' / 'auth.sqlite3'
VALID_ROLES = {'student', 'faculty'}
SESSION_DAYS = 30


class AuthError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON')
    return connection


def initialize(path: Path | None = None) -> None:
    db_path = path or DB_PATH
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(db_path)) as db, db:
        db.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY NOT NULL,
            email TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('student', 'faculty')),
            title TEXT NOT NULL DEFAULT '',
            specialty TEXT NOT NULL DEFAULT '',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        ''')
        db.execute('''
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY NOT NULL,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        )
        ''')
        db.execute('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)')
        db.execute('CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)')
        db.execute('PRAGMA user_version = 1')


def _hash_password(password: str, salt_hex: str | None = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 120_000)
    return f'{salt.hex()}:{digest.hex()}'


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, expected_hex = stored_hash.split(':', 1)
    except ValueError:
        return False
    candidate = _hash_password(password, salt_hex)
    return hmac.compare_digest(candidate, f'{salt_hex}:{expected_hex}')


def _public_user(row: sqlite3.Row | dict) -> dict:
    return {
        'id': row['id'],
        'email': row['email'],
        'name': row['name'],
        'role': row['role'],
        'title': row['title'],
        'specialty': row['specialty'],
        'createdAt': row['created_at'],
    }


def _create_session(db: sqlite3.Connection, user_id: str) -> str:
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=SESSION_DAYS)
    token = secrets.token_urlsafe(32)
    db.execute('DELETE FROM sessions WHERE expires_at <= ?', (now.isoformat(),))
    db.execute(
        'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
        (token, user_id, now.isoformat(), expires.isoformat()),
    )
    return token


def _validate_email(email: str) -> str:
    cleaned = (email or '').strip().lower()
    if not cleaned or '@' not in cleaned or '.' not in cleaned.split('@', 1)[-1]:
        raise AuthError(400, 'Please enter a valid email address.')
    if len(cleaned) > 160:
        raise AuthError(400, 'Email address is too long.')
    return cleaned


def register(data: dict, path: Path | None = None) -> dict:
    if not isinstance(data, dict):
        raise AuthError(400, 'Invalid JSON payload.')

    email = _validate_email(data.get('email', ''))
    password = str(data.get('password', ''))
    name = str(data.get('name', '')).strip()
    role = str(data.get('role', 'student')).strip().lower()
    title = str(data.get('title', '')).strip()[:120]
    specialty = str(data.get('specialty', '')).strip()[:120]

    if role not in VALID_ROLES:
        raise AuthError(400, 'Role must be student or faculty.')
    if not name or len(name) < 2:
        raise AuthError(400, 'Please enter your full name.')
    if len(name) > 120:
        raise AuthError(400, 'Name is too long.')
    if len(password) < 6:
        raise AuthError(400, 'Password must be at least 6 characters.')
    if len(password) > 256:
        raise AuthError(400, 'Password is too long.')

    if role == 'faculty' and not title:
        title = 'MD / MS (Medical Reviewer)'
    elif role == 'student' and not title:
        title = 'NEET-PG Aspirant'

    initialize(path)
    now = datetime.now(timezone.utc).isoformat()
    user_id = str(uuid.uuid4())
    password_hash = _hash_password(password)

    with closing(connect(path)) as db, db:
        existing = db.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
        if existing:
            raise AuthError(409, 'An account with this email already exists. Please sign in instead.')
        db.execute(
            'INSERT INTO users (id, email, name, role, title, specialty, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            (user_id, email, name, role, title, specialty, password_hash, now),
        )
        token = _create_session(db, user_id)
        row = db.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()

    return {'user': _public_user(row), 'token': token}


def login(data: dict, path: Path | None = None) -> dict:
    if not isinstance(data, dict):
        raise AuthError(400, 'Invalid JSON payload.')

    email = _validate_email(data.get('email', ''))
    password = str(data.get('password', ''))
    requested_role = str(data.get('role', '')).strip().lower()

    if not password:
        raise AuthError(400, 'Password is required.')
    if len(password) > 256:
        raise AuthError(401, 'Invalid email or password.')

    initialize(path)
    with closing(connect(path)) as db, db:
        row = db.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
        if not row or not _verify_password(password, row['password_hash']):
            raise AuthError(401, 'Invalid email or password.')
        if requested_role and requested_role in VALID_ROLES and row['role'] != requested_role:
            role_label = 'Medical Reviewer / Faculty' if row['role'] == 'faculty' else 'Student'
            raise AuthError(403, f'This email is registered as {role_label}. Please switch tabs to sign in.')
        token = _create_session(db, row['id'])

    return {'user': _public_user(row), 'token': token}


def get_session_user(token: str, path: Path | None = None) -> dict | None:
    cleaned = (token or '').strip()
    if not cleaned:
        return None
    initialize(path)
    now_iso = datetime.now(timezone.utc).isoformat()
    with closing(connect(path)) as db, db:
        row = db.execute(
            '''
            SELECT u.*, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            ''',
            (cleaned,),
        ).fetchone()
        if not row:
            return None
        if row['expires_at'] <= now_iso:
            db.execute('DELETE FROM sessions WHERE token = ?', (cleaned,))
            return None
        return _public_user(row)


def logout(token: str, path: Path | None = None) -> dict:
    cleaned = (token or '').strip()
    if cleaned:
        initialize(path)
        with closing(connect(path)) as db, db:
            db.execute('DELETE FROM sessions WHERE token = ?', (cleaned,))
    return {'ok': True}


def update_account(token: str, data: dict, path: Path | None = None) -> dict:
    if not isinstance(data, dict):
        raise AuthError(400, 'Invalid JSON payload.')
    cleaned_token = (token or '').strip()
    if not cleaned_token:
        raise AuthError(401, 'Not authenticated.')

    initialize(path)
    now_iso = datetime.now(timezone.utc).isoformat()

    with closing(connect(path)) as db, db:
        session_row = db.execute(
            '''
            SELECT u.*, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            ''',
            (cleaned_token,),
        ).fetchone()
        if not session_row:
            raise AuthError(401, 'Session expired or invalid. Please sign in again.')
        if session_row['expires_at'] <= now_iso:
            db.execute('DELETE FROM sessions WHERE token = ?', (cleaned_token,))
            raise AuthError(401, 'Session expired. Please sign in again.')

        old_email = session_row['email']
        next_name = session_row['name']
        next_email = session_row['email']
        next_password_hash = session_row['password_hash']
        changed = False

        if 'name' in data and data['name'] is not None:
            candidate_name = str(data['name']).strip()
            if len(candidate_name) < 2:
                raise AuthError(400, 'User name must be at least 2 characters.')
            if len(candidate_name) > 120:
                raise AuthError(400, 'User name is too long.')
            if candidate_name != next_name:
                next_name = candidate_name
                changed = True

        if 'email' in data and data['email'] is not None:
            candidate_email = _validate_email(str(data['email']))
            if candidate_email != next_email:
                conflict = db.execute(
                    'SELECT id FROM users WHERE email = ? AND id != ?',
                    (candidate_email, session_row['id']),
                ).fetchone()
                if conflict:
                    raise AuthError(409, 'An account with this email already exists.')
                next_email = candidate_email
                changed = True

        new_password = data.get('newPassword')
        if new_password is not None and str(new_password) != '':
            current_password = str(data.get('currentPassword') or '')
            if not current_password or not _verify_password(current_password, session_row['password_hash']):
                raise AuthError(401, 'Current password is incorrect.')
            new_pw_str = str(new_password)
            if len(new_pw_str) < 6:
                raise AuthError(400, 'New password must be at least 6 characters.')
            if len(new_pw_str) > 256:
                raise AuthError(400, 'New password is too long.')
            next_password_hash = _hash_password(new_pw_str)
            changed = True

        if not changed:
            return {
                'user': _public_user(session_row),
                'previousEmail': old_email,
                'emailChanged': False,
            }

        db.execute(
            'UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?',
            (next_name, next_email, next_password_hash, session_row['id']),
        )
        updated = db.execute('SELECT * FROM users WHERE id = ?', (session_row['id'],)).fetchone()

    return {
        'user': _public_user(updated),
        'previousEmail': old_email,
        'emailChanged': old_email != next_email,
    }
