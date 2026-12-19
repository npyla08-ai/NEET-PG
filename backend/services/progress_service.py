"""Per-student subject/subtopic study progress and MCQ quiz score history in SQLite."""
from contextlib import closing
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3

DB_PATH = Path(__file__).resolve().parents[2] / 'database' / 'progress.sqlite3'


def connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize(path: Path | None = None) -> None:
    db_path = path or DB_PATH
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(db_path)) as db, db:
        db.execute('''
        CREATE TABLE IF NOT EXISTS study_progress (
            id TEXT PRIMARY KEY NOT NULL,
            student_key TEXT NOT NULL,
            subject TEXT NOT NULL,
            section_title TEXT NOT NULL DEFAULT '',
            unit_id TEXT NOT NULL,
            unit_title TEXT NOT NULL,
            session_id TEXT NOT NULL,
            session_title TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            visits INTEGER NOT NULL DEFAULT 1,
            first_visited_at TEXT NOT NULL,
            last_visited_at TEXT NOT NULL,
            completed_at TEXT NOT NULL DEFAULT ''
        )
        ''')
        db.execute('''
        CREATE UNIQUE INDEX IF NOT EXISTS idx_study_unique
        ON study_progress(student_key, unit_id, session_id)
        ''')
        db.execute('''
        CREATE TABLE IF NOT EXISTS quiz_attempts (
            id TEXT PRIMARY KEY NOT NULL,
            student_key TEXT NOT NULL,
            subject TEXT NOT NULL,
            subtopic TEXT NOT NULL DEFAULT 'General',
            unit_id TEXT NOT NULL DEFAULT '',
            difficulty TEXT NOT NULL DEFAULT 'moderate',
            total_questions INTEGER NOT NULL,
            answered_questions INTEGER NOT NULL,
            correct_answers INTEGER NOT NULL,
            percentage REAL NOT NULL,
            source TEXT NOT NULL DEFAULT 'bank',
            started_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        ''')
        db.execute('CREATE INDEX IF NOT EXISTS idx_quiz_student ON quiz_attempts(student_key, updated_at)')
        db.execute('''
        CREATE TABLE IF NOT EXISTS user_state (
            student_key TEXT PRIMARY KEY NOT NULL,
            bookmarks_json TEXT NOT NULL DEFAULT '[]',
            recent_json TEXT NOT NULL DEFAULT '[]',
            wishlist_json TEXT NOT NULL DEFAULT '[]',
            mcq_wishlist_json TEXT NOT NULL DEFAULT '[]',
            updated_at TEXT NOT NULL
        )
        ''')
        cols = {row['name'] for row in db.execute('PRAGMA table_info(user_state)').fetchall()}
        if 'mcq_wishlist_json' not in cols:
            db.execute("ALTER TABLE user_state ADD COLUMN mcq_wishlist_json TEXT NOT NULL DEFAULT '[]'")
        db.execute('''
        CREATE TABLE IF NOT EXISTS student_attempts (
            id TEXT PRIMARY KEY NOT NULL,
            user_id TEXT NOT NULL,
            question_id TEXT NOT NULL,
            quiz_attempt_id TEXT NOT NULL DEFAULT '',
            subject TEXT NOT NULL,
            topic TEXT NOT NULL DEFAULT '',
            difficulty TEXT NOT NULL DEFAULT 'moderate',
            selected_index INTEGER NOT NULL,
            correct INTEGER NOT NULL,
            attempted_at TEXT NOT NULL
        )
        ''')
        db.execute('CREATE INDEX IF NOT EXISTS idx_attempts_user_question ON student_attempts(user_id, question_id)')
        db.execute('CREATE INDEX IF NOT EXISTS idx_attempts_user_time ON student_attempts(user_id, attempted_at)')
        db.execute('PRAGMA user_version = 2')


def _study_to_dict(row: sqlite3.Row) -> dict:
    return {
        'id': row['id'],
        'studentKey': row['student_key'],
        'subject': row['subject'],
        'sectionTitle': row['section_title'],
        'unitId': row['unit_id'],
        'unitTitle': row['unit_title'],
        'sessionId': row['session_id'],
        'sessionTitle': row['session_title'],
        'completed': bool(row['completed']),
        'visits': row['visits'],
        'firstVisitedAt': row['first_visited_at'],
        'lastVisitedAt': row['last_visited_at'],
        'completedAt': row['completed_at'],
    }


def _quiz_to_dict(row: sqlite3.Row) -> dict:
    return {
        'id': row['id'],
        'studentKey': row['student_key'],
        'subject': row['subject'],
        'subtopic': row['subtopic'],
        'unitId': row['unit_id'],
        'difficulty': row['difficulty'],
        'totalQuestions': row['total_questions'],
        'answeredQuestions': row['answered_questions'],
        'correctAnswers': row['correct_answers'],
        'percentage': row['percentage'],
        'source': row['source'],
        'startedAt': row['started_at'],
        'updatedAt': row['updated_at'],
    }


def _attempt_to_dict(row: sqlite3.Row) -> dict:
    return {
        'id': row['id'],
        'userId': row['user_id'],
        'questionId': row['question_id'],
        'quizAttemptId': row['quiz_attempt_id'],
        'subject': row['subject'],
        'topic': row['topic'],
        'difficulty': row['difficulty'],
        'selectedIndex': row['selected_index'],
        'correct': bool(row['correct']),
        'attemptedAt': row['attempted_at'],
    }


def get_progress(student_key: str, path: Path | None = None) -> dict:
    key = (student_key or 'guest').strip()[:160] or 'guest'
    initialize(path)
    with closing(connect(path)) as db:
        study_rows = db.execute(
            'SELECT * FROM study_progress WHERE student_key = ? ORDER BY last_visited_at DESC',
            (key,),
        ).fetchall()
        quiz_rows = db.execute(
            'SELECT * FROM quiz_attempts WHERE student_key = ? ORDER BY started_at ASC',
            (key,),
        ).fetchall()
        attempt_rows = db.execute(
            'SELECT * FROM student_attempts WHERE user_id = ? ORDER BY attempted_at DESC LIMIT 500',
            (key,),
        ).fetchall()
    return {
        'studentKey': key,
        'study': [_study_to_dict(r) for r in study_rows],
        'quizzes': [_quiz_to_dict(r) for r in quiz_rows],
        'attempts': [_attempt_to_dict(r) for r in attempt_rows],
    }


def record_study(data: dict, path: Path | None = None) -> dict:
    student_key = str(data.get('studentKey') or 'guest').strip()[:160] or 'guest'
    subject = str(data.get('subject') or 'Anatomy').strip()[:100] or 'Anatomy'
    section_title = str(data.get('sectionTitle') or '').strip()[:120]
    unit_id = str(data.get('unitId') or '').strip()[:80]
    unit_title = str(data.get('unitTitle') or '').strip()[:200]
    session_id = str(data.get('sessionId') or 'overview').strip()[:80] or 'overview'
    session_title = str(data.get('sessionTitle') or unit_title).strip()[:200]
    completed_flag = data.get('completed')

    if not unit_id or not unit_title:
        raise ValueError('unitId and unitTitle are required')

    initialize(path)
    now = datetime.now(timezone.utc).isoformat()
    row_id = f'{student_key}:{unit_id}:{session_id}'

    with closing(connect(path)) as db, db:
        existing = db.execute(
            'SELECT * FROM study_progress WHERE student_key = ? AND unit_id = ? AND session_id = ?',
            (student_key, unit_id, session_id),
        ).fetchone()

        if existing:
            next_completed = existing['completed']
            next_completed_at = existing['completed_at']
            if completed_flag is True:
                next_completed = 1
                next_completed_at = existing['completed_at'] or now
            elif completed_flag is False:
                next_completed = 0
                next_completed_at = ''
            db.execute(
                '''
                UPDATE study_progress
                SET subject = ?, section_title = ?, unit_title = ?, session_title = ?,
                    completed = ?, visits = visits + 1, last_visited_at = ?, completed_at = ?
                WHERE id = ?
                ''',
                (subject, section_title, unit_title, session_title, next_completed, now, next_completed_at, existing['id']),
            )
            row = db.execute('SELECT * FROM study_progress WHERE id = ?', (existing['id'],)).fetchone()
        else:
            is_comp = 1 if completed_flag is True else 0
            comp_at = now if is_comp else ''
            db.execute(
                '''
                INSERT INTO study_progress
                (id, student_key, subject, section_title, unit_id, unit_title, session_id, session_title, completed, visits, first_visited_at, last_visited_at, completed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
                ''',
                (row_id, student_key, subject, section_title, unit_id, unit_title, session_id, session_title, is_comp, now, now, comp_at),
            )
            row = db.execute('SELECT * FROM study_progress WHERE id = ?', (row_id,)).fetchone()

    return {'ok': True, 'item': _study_to_dict(row)}


def upsert_quiz(data: dict, path: Path | None = None) -> dict:
    attempt_id = str(data.get('id') or '').strip()[:120]
    student_key = str(data.get('studentKey') or 'guest').strip()[:160] or 'guest'
    subject = str(data.get('subject') or 'Anatomy').strip()[:100] or 'Anatomy'
    subtopic = str(data.get('subtopic') or 'General').strip()[:200] or 'General'
    unit_id = str(data.get('unitId') or '').strip()[:80]
    difficulty = str(data.get('difficulty') or 'moderate').strip()[:40]
    source = str(data.get('source') or 'bank').strip()[:40]
    total_q = max(1, int(data.get('totalQuestions') or 1))
    answered_q = max(0, int(data.get('answeredQuestions') or 0))
    correct_a = max(0, min(answered_q, int(data.get('correctAnswers') or 0)))
    percentage = round((correct_a / answered_q) * 100.0, 1) if answered_q > 0 else 0.0
    now = datetime.now(timezone.utc).isoformat()
    started_at = str(data.get('startedAt') or now)[:60]

    if not attempt_id:
        raise ValueError('id is required')

    initialize(path)
    with closing(connect(path)) as db, db:
        db.execute(
            '''
            INSERT INTO quiz_attempts
            (id, student_key, subject, subtopic, unit_id, difficulty, total_questions, answered_questions, correct_answers, percentage, source, started_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                answered_questions = excluded.answered_questions,
                correct_answers = excluded.correct_answers,
                percentage = excluded.percentage,
                updated_at = excluded.updated_at
            ''',
            (attempt_id, student_key, subject, subtopic, unit_id, difficulty, total_q, answered_q, correct_a, percentage, source, started_at, now),
        )
        row = db.execute('SELECT * FROM quiz_attempts WHERE id = ?', (attempt_id,)).fetchone()

    return {'ok': True, 'item': _quiz_to_dict(row)}


def record_question_attempt(data: dict, path: Path | None = None) -> dict:
    user_id = str(data.get('userId') or data.get('studentKey') or '').strip()[:160]
    question_id = str(data.get('questionId') or '').strip()[:120]
    quiz_attempt_id = str(data.get('quizAttemptId') or '').strip()[:120]
    subject = str(data.get('subject') or 'Anatomy').strip()[:100] or 'Anatomy'
    topic = str(data.get('topic') or '').strip()[:200]
    difficulty = str(data.get('difficulty') or 'moderate').strip()[:40]
    selected_index = int(data.get('selectedIndex') if data.get('selectedIndex') is not None else -1)
    correct = 1 if bool(data.get('correct')) else 0
    if not user_id or not question_id:
        raise ValueError('userId and questionId are required')
    now = datetime.now(timezone.utc).isoformat()
    attempt_id = str(data.get('id') or f'{user_id}:{question_id}:{quiz_attempt_id or now}')[:160]
    initialize(path)
    with closing(connect(path)) as db, db:
        db.execute(
            '''
            INSERT INTO student_attempts
            (id, user_id, question_id, quiz_attempt_id, subject, topic, difficulty, selected_index, correct, attempted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                selected_index = excluded.selected_index,
                correct = excluded.correct,
                attempted_at = excluded.attempted_at
            ''',
            (attempt_id, user_id, question_id, quiz_attempt_id, subject, topic, difficulty, selected_index, correct, now),
        )
        row = db.execute('SELECT * FROM student_attempts WHERE id = ?', (attempt_id,)).fetchone()
    return {'ok': True, 'item': _attempt_to_dict(row)}


def clear_progress(student_key: str, path: Path | None = None) -> dict:
    key = (student_key or 'guest').strip()[:160] or 'guest'
    initialize(path)
    with closing(connect(path)) as db, db:
        db.execute('DELETE FROM study_progress WHERE student_key = ?', (key,))
        db.execute('DELETE FROM quiz_attempts WHERE student_key = ?', (key,))
        db.execute('DELETE FROM student_attempts WHERE user_id = ?', (key,))
    return {'ok': True}


def migrate_student_key(old_key: str, new_key: str, path: Path | None = None) -> dict:
    src = (old_key or '').strip()[:160]
    dst = (new_key or '').strip()[:160]
    if not src or not dst or src == dst:
        return {'ok': True, 'migrated': False}
    initialize(path)
    with closing(connect(path)) as db, db:
        db.execute('UPDATE OR IGNORE study_progress SET student_key = ? WHERE student_key = ?', (dst, src))
        db.execute('DELETE FROM study_progress WHERE student_key = ?', (src,))
        db.execute('UPDATE quiz_attempts SET student_key = ? WHERE student_key = ?', (dst, src))
        db.execute('UPDATE OR IGNORE student_attempts SET user_id = ? WHERE user_id = ?', (dst, src))
        db.execute('DELETE FROM student_attempts WHERE user_id = ?', (src,))
        src_state = db.execute('SELECT * FROM user_state WHERE student_key = ?', (src,)).fetchone()
        if src_state:
            dst_state = db.execute('SELECT * FROM user_state WHERE student_key = ?', (dst,)).fetchone()
            if not dst_state:
                db.execute(
                    'UPDATE user_state SET student_key = ? WHERE student_key = ?',
                    (dst, src),
                )
            else:
                db.execute('DELETE FROM user_state WHERE student_key = ?', (src,))
    return {'ok': True, 'migrated': True}


def _parse_json_list(raw: str | None) -> list:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _clean_id_dicts(items: object) -> list[dict]:
    if not isinstance(items, list):
        return []
    seen = set()
    cleaned = []
    for item in items:
        if isinstance(item, dict) and isinstance(item.get('id'), str) and item['id'] not in seen:
            seen.add(item['id'])
            cleaned.append(item)
    return cleaned


def get_user_state(student_key: str, path: Path | None = None) -> dict:
    key = (student_key or '').strip()[:160]
    if not key:
        raise ValueError('studentKey is required')
    initialize(path)
    with closing(connect(path)) as db:
        row = db.execute('SELECT * FROM user_state WHERE student_key = ?', (key,)).fetchone()
    if not row:
        return {
            'studentKey': key,
            'bookmarks': [],
            'recent': [],
            'wishlist': [],
            'mcqWishlist': [],
            'updatedAt': '',
        }
    return {
        'studentKey': key,
        'bookmarks': [str(x) for x in _parse_json_list(row['bookmarks_json']) if isinstance(x, str)],
        'recent': [str(x) for x in _parse_json_list(row['recent_json']) if isinstance(x, str)],
        'wishlist': [x for x in _parse_json_list(row['wishlist_json']) if isinstance(x, dict)],
        'mcqWishlist': [x for x in _parse_json_list(row['mcq_wishlist_json']) if isinstance(x, dict)],
        'updatedAt': row['updated_at'],
    }


def save_user_state(student_key: str, data: dict, path: Path | None = None) -> dict:
    key = (student_key or '').strip()[:160]
    if not key:
        raise ValueError('studentKey is required')
    if not isinstance(data, dict):
        raise ValueError('Invalid JSON payload')

    current = get_user_state(key, path=path)
    bookmarks = data.get('bookmarks', current['bookmarks'])
    recent = data.get('recent', current['recent'])
    wishlist = data.get('wishlist', current['wishlist'])
    mcq_wishlist = data.get('mcqWishlist', current['mcqWishlist'])

    if not isinstance(bookmarks, list):
        bookmarks = current['bookmarks']
    if not isinstance(recent, list):
        recent = current['recent']
    if not isinstance(wishlist, list):
        wishlist = current['wishlist']
    if not isinstance(mcq_wishlist, list):
        mcq_wishlist = current['mcqWishlist']

    clean_bookmarks = list(dict.fromkeys(str(x) for x in bookmarks if isinstance(x, str)))[:500]
    clean_recent = list(dict.fromkeys(str(x) for x in recent if isinstance(x, str)))[:24]
    clean_wishlist = _clean_id_dicts(wishlist)
    clean_mcq_wishlist = _clean_id_dicts(mcq_wishlist)

    now = datetime.now(timezone.utc).isoformat()
    initialize(path)
    with closing(connect(path)) as db, db:
        db.execute(
            '''
            INSERT INTO user_state (student_key, bookmarks_json, recent_json, wishlist_json, mcq_wishlist_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(student_key) DO UPDATE SET
                bookmarks_json = excluded.bookmarks_json,
                recent_json = excluded.recent_json,
                wishlist_json = excluded.wishlist_json,
                mcq_wishlist_json = excluded.mcq_wishlist_json,
                updated_at = excluded.updated_at
            ''',
            (
                key,
                json.dumps(clean_bookmarks, ensure_ascii=False),
                json.dumps(clean_recent, ensure_ascii=False),
                json.dumps(clean_wishlist, ensure_ascii=False),
                json.dumps(clean_mcq_wishlist, ensure_ascii=False),
                now,
            ),
        )

    return get_user_state(key, path=path)
