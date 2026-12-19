"""Shared question bank storage categorized by (kind, subject, topic, difficulty).

Generated questions and flashcards live in the common `questions` SQLite table so every
student reuses previously generated questions with zero redundant AI calls, while
individual student attempts and scores are tracked separately in `progress.sqlite3`.
"""
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import random
import sqlite3
import uuid

_CUSTOM_DB_DIR = os.environ.get('PG_DB_DIR', '').strip()
DB_PATH = (Path(_CUSTOM_DB_DIR) if _CUSTOM_DB_DIR else Path(__file__).resolve().parents[2] / 'database') / 'question_bank.sqlite3'

SCHEMA_VERSION = 2
VALID_DIFFICULTIES = ('light', 'moderate', 'high')
DIFFICULTY_ALIASES = {
    'light': 'light',
    'easy': 'light',
    'moderate': 'moderate',
    'medium': 'moderate',
    'high': 'high',
    'hard': 'high',
}


def normalize_difficulty(value: str | None) -> str:
    cleaned = (value or '').strip().lower()
    if cleaned in DIFFICULTY_ALIASES:
        return DIFFICULTY_ALIASES[cleaned]
    raise ValueError("Difficulty must be 'light', 'moderate', or 'high'.")


def connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def _norm(text: str) -> str:
    return ' '.join((text or '').strip().split()).casefold()


def _extract_content_key(item: dict, kind: str) -> str:
    if kind == 'mcqs':
        return _norm(item.get('question', '') or item.get('question_text', ''))
    return _norm(item.get('front', '') or item.get('question_text', ''))


def _extract_question_fields(item: dict, kind: str) -> tuple[str, str, str, str]:
    if kind == 'mcqs':
        q_text = str(item.get('question') or item.get('question_text') or '').strip()
        raw_options = item.get('options') if isinstance(item.get('options'), list) else []
        options_json = json.dumps([str(o) for o in raw_options], ensure_ascii=False)
        ans_idx = item.get('answerIndex')
        if isinstance(ans_idx, int) and 0 <= ans_idx < len(raw_options):
            correct_answer = str(raw_options[ans_idx])
        else:
            correct_answer = str(item.get('correct_answer') or '')
        explanation = str(item.get('explanation') or '').strip()
        return q_text, options_json, correct_answer, explanation

    front = str(item.get('front') or item.get('question_text') or '').strip()
    back = str(item.get('back') or item.get('correct_answer') or '').strip()
    return front, '[]', back, str(item.get('explanation') or back).strip()


def _ensure_metadata(
    item: dict,
    subject: str = '',
    topic: str = '',
    difficulty: str = 'moderate',
) -> dict:
    res = dict(item)
    canonical_diff = DIFFICULTY_ALIASES.get(str(res.get('difficulty') or difficulty).strip().lower(), difficulty)
    if 'id' not in res or not res['id']:
        res['id'] = str(uuid.uuid4())
    if 'subject' not in res or not res['subject']:
        res['subject'] = subject or 'Anatomy'
    res['module'] = str(res.get('module') if res.get('module') is not None else topic)
    res['difficulty'] = canonical_diff
    if 'generatedAt' not in res or not res['generatedAt']:
        res['generatedAt'] = datetime.now(timezone.utc).isoformat()
    if 'model' not in res or not res['model']:
        res['model'] = 'gemini-3.5-flash-lite'
    if 'reviewStatus' not in res or not res['reviewStatus']:
        res['reviewStatus'] = 'ai-unreviewed'
    return res


def _create_questions_schema(db: sqlite3.Connection) -> None:
    db.execute('''
    CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL DEFAULT 'mcqs' CHECK(kind IN ('mcqs', 'flashcards')),
        subject TEXT NOT NULL,
        topic TEXT NOT NULL DEFAULT '',
        difficulty TEXT NOT NULL CHECK(difficulty IN ('light', 'moderate', 'high')),
        item_type TEXT NOT NULL DEFAULT '',
        question_text TEXT NOT NULL,
        options TEXT NOT NULL DEFAULT '[]',
        correct_answer TEXT NOT NULL DEFAULT '',
        explanation TEXT NOT NULL DEFAULT '',
        content_key TEXT NOT NULL,
        item_json TEXT NOT NULL,
        created_by TEXT NULL,
        created_at TEXT NOT NULL
    )
    ''')
    # Migration guard if a partial `questions` table existed without newer columns.
    cols = {row['name'] for row in db.execute('PRAGMA table_info(questions)').fetchall()}
    migrations = {
        'kind': "ALTER TABLE questions ADD COLUMN kind TEXT NOT NULL DEFAULT 'mcqs'",
        'topic': "ALTER TABLE questions ADD COLUMN topic TEXT NOT NULL DEFAULT ''",
        'item_type': "ALTER TABLE questions ADD COLUMN item_type TEXT NOT NULL DEFAULT ''",
        'question_text': "ALTER TABLE questions ADD COLUMN question_text TEXT NOT NULL DEFAULT ''",
        'options': "ALTER TABLE questions ADD COLUMN options TEXT NOT NULL DEFAULT '[]'",
        'correct_answer': "ALTER TABLE questions ADD COLUMN correct_answer TEXT NOT NULL DEFAULT ''",
        'explanation': "ALTER TABLE questions ADD COLUMN explanation TEXT NOT NULL DEFAULT ''",
        'content_key': "ALTER TABLE questions ADD COLUMN content_key TEXT NOT NULL DEFAULT ''",
        'item_json': "ALTER TABLE questions ADD COLUMN item_json TEXT NOT NULL DEFAULT '{}'",
        'created_by': 'ALTER TABLE questions ADD COLUMN created_by TEXT NULL',
    }
    for col, ddl in migrations.items():
        if col not in cols:
            db.execute(ddl)

    db.execute('CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject)')
    db.execute('CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic)')
    db.execute('CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(difficulty)')
    db.execute('CREATE INDEX IF NOT EXISTS idx_questions_filter ON questions(kind, lower(subject), lower(topic), difficulty)')
    db.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_unique ON questions(kind, lower(subject), lower(topic), difficulty, content_key)')


def _migrate_legacy_question_bank(db: sqlite3.Connection) -> None:
    legacy_exists = db.execute(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='question_bank'"
    ).fetchone()
    if not legacy_exists:
        return
    rows = db.execute(
        'SELECT id, kind, subject, module, difficulty, item_type, content_key, item_json, created_at FROM question_bank'
    ).fetchall()
    for row in rows:
        kind = row['kind'] if row['kind'] in ('mcqs', 'flashcards') else 'mcqs'
        subject = (row['subject'] or '').strip()
        topic = (row['module'] or '').strip()
        diff = DIFFICULTY_ALIASES.get(str(row['difficulty'] or 'moderate').strip().lower(), 'moderate')
        try:
            parsed = json.loads(row['item_json']) if row['item_json'] else {}
        except Exception:
            parsed = {}
        clean_item = _ensure_metadata(
            {**parsed, 'id': row['id'], 'difficulty': diff},
            subject=subject,
            topic=topic,
            difficulty=diff,
        )
        q_text, options_json, correct_answer, explanation = _extract_question_fields(clean_item, kind)
        c_key = row['content_key'] or _extract_content_key(clean_item, kind)
        if not c_key or not q_text:
            continue
        db.execute(
            '''
            INSERT OR IGNORE INTO questions
            (id, kind, subject, topic, difficulty, item_type, question_text, options, correct_answer, explanation, content_key, item_json, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
            ''',
            (
                row['id'],
                kind,
                subject,
                topic,
                diff,
                row['item_type'] or clean_item.get('type', ''),
                q_text,
                options_json,
                correct_answer,
                explanation,
                c_key,
                json.dumps(clean_item, ensure_ascii=False),
                row['created_at'],
            ),
        )


def initialize(path: Path | None = None) -> None:
    db_path = path or DB_PATH
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(db_path)) as db, db:
        _create_questions_schema(db)
        _migrate_legacy_question_bank(db)
        db.execute(f'PRAGMA user_version = {SCHEMA_VERSION}')


def get_bank_stats(
    kind: str,
    subject: str,
    topic: str = '',
    difficulty: str = 'moderate',
    path: Path | None = None,
) -> dict:
    """Strictly filters counts by (kind, subject, topic, difficulty) without mixing difficulties."""
    initialize(path)
    n_subj = _norm(subject)
    n_topic = _norm(topic)
    canon_diff = normalize_difficulty(difficulty)
    with closing(connect(path)) as db:
        rows = db.execute(
            '''
            SELECT item_type, COUNT(*) as cnt
            FROM questions
            WHERE kind = ? AND lower(subject) = ? AND lower(topic) = ? AND difficulty = ?
            GROUP BY item_type
            ''',
            (kind, n_subj, n_topic, canon_diff),
        ).fetchall()

    counts = {row['item_type']: row['cnt'] for row in rows}
    total = sum(counts.values())
    return {
        'total': total,
        'clinical': counts.get('clinical', 0),
        'theoretical': counts.get('theoretical', 0),
        'difficulty': canon_diff,
        'topic': topic.strip(),
        'subject': subject.strip(),
    }


def list_existing_keys(
    kind: str,
    subject: str,
    topic: str = '',
    difficulty: str = 'moderate',
    limit: int = 50,
    path: Path | None = None,
) -> list[str]:
    """Returns existing question texts/fronts for duplicate avoidance during regeneration."""
    initialize(path)
    n_subj = _norm(subject)
    n_topic = _norm(topic)
    canon_diff = normalize_difficulty(difficulty)
    with closing(connect(path)) as db:
        rows = db.execute(
            '''
            SELECT question_text FROM questions
            WHERE kind = ? AND lower(subject) = ? AND lower(topic) = ? AND difficulty = ?
            ORDER BY created_at DESC LIMIT ?
            ''',
            (kind, n_subj, n_topic, canon_diff, limit),
        ).fetchall()
    return [row['question_text'] for row in rows if row['question_text']]


def save_items(
    items: list[dict],
    kind: str,
    subject: str,
    topic: str = '',
    difficulty: str | None = None,
    created_by: str | None = None,
    path: Path | None = None,
) -> int:
    initialize(path)
    if not items:
        return 0
    now = datetime.now(timezone.utc).isoformat()
    clean_subject = subject.strip()
    clean_topic = topic.strip()
    inserted = 0
    with closing(connect(path)) as db, db:
        for item in items:
            content_key = _extract_content_key(item, kind)
            if not content_key:
                continue
            item_id = item.get('id') or str(uuid.uuid4())
            item_type = str(item.get('type', ''))
            raw_diff = difficulty or item.get('difficulty') or 'moderate'
            canon_diff = normalize_difficulty(raw_diff)
            clean_item = _ensure_metadata(
                {**item, 'id': item_id},
                subject=clean_subject,
                topic=clean_topic,
                difficulty=canon_diff,
            )
            q_text, options_json, correct_answer, explanation = _extract_question_fields(clean_item, kind)
            item_json = json.dumps(clean_item, ensure_ascii=False)
            cur = db.execute(
                '''
                INSERT OR IGNORE INTO questions
                (id, kind, subject, topic, difficulty, item_type, question_text, options, correct_answer, explanation, content_key, item_json, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    item_id,
                    kind,
                    clean_subject,
                    clean_topic,
                    canon_diff,
                    item_type,
                    q_text,
                    options_json,
                    correct_answer,
                    explanation,
                    content_key,
                    item_json,
                    (created_by or None),
                    now,
                ),
            )
            if cur.rowcount > 0:
                inserted += 1
    return inserted


def _fetch_matching_rows(
    kind: str,
    subject: str,
    topic: str,
    difficulty: str,
    path: Path | None = None,
) -> list[sqlite3.Row]:
    initialize(path)
    n_subj = _norm(subject)
    n_topic = _norm(topic)
    canon_diff = normalize_difficulty(difficulty)
    with closing(connect(path)) as db:
        return db.execute(
            '''
            SELECT item_type, item_json
            FROM questions
            WHERE kind = ? AND lower(subject) = ? AND lower(topic) = ? AND difficulty = ?
            ''',
            (kind, n_subj, n_topic, canon_diff),
        ).fetchall()


def get_bank_split_and_deficit(
    kind: str,
    subject: str,
    topic: str = '',
    difficulty: str = 'moderate',
    count: int = 10,
    mix: dict | None = None,
    path: Path | None = None,
) -> dict:
    """Strictly checks shared `questions` table by (kind, subject, topic, difficulty) and computes deficit."""
    canon_diff = normalize_difficulty(difficulty)
    rows = _fetch_matching_rows(kind, subject, topic, canon_diff, path=path)

    if not rows:
        return {
            'bank_items': [],
            'deficit_count': count,
            'deficit_mix': mix,
            'has_deficit': True,
        }

    if kind == 'mcqs' and mix:
        clin_target = mix.get('clinical', 0)
        theo_target = mix.get('theoretical', 0)

        clin_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows if r['item_type'] == 'clinical']
        theo_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows if r['item_type'] == 'theoretical']

        random.shuffle(clin_items)
        random.shuffle(theo_items)

        take_clin = clin_items[:clin_target]
        take_theo = theo_items[:theo_target]

        need_clin = clin_target - len(take_clin)
        need_theo = theo_target - len(take_theo)
        deficit_count = need_clin + need_theo

        deficit_mix = {'clinical': need_clin, 'theoretical': need_theo, 'image': 0} if deficit_count > 0 else None
        bank_items = take_clin + take_theo
        random.shuffle(bank_items)

        return {
            'bank_items': bank_items,
            'deficit_count': deficit_count,
            'deficit_mix': deficit_mix,
            'has_deficit': deficit_count > 0,
        }

    all_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows]
    random.shuffle(all_items)
    take_items = all_items[:count]
    deficit_count = max(0, count - len(take_items))
    return {
        'bank_items': take_items,
        'deficit_count': deficit_count,
        'deficit_mix': None,
        'has_deficit': deficit_count > 0,
    }


def get_jumbled_items(
    kind: str,
    subject: str,
    topic: str = '',
    difficulty: str = 'moderate',
    count: int = 10,
    mix: dict | None = None,
    path: Path | None = None,
) -> list[dict]:
    """Retrieves existing shared items strictly matching (kind, subject, topic, difficulty)."""
    canon_diff = normalize_difficulty(difficulty)
    rows = _fetch_matching_rows(kind, subject, topic, canon_diff, path=path)
    if not rows:
        return []

    if kind == 'mcqs' and mix:
        clinical_requested = mix.get('clinical', 0)
        theoretical_requested = mix.get('theoretical', 0)
        clinical_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows if r['item_type'] == 'clinical']
        theoretical_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows if r['item_type'] == 'theoretical']
        other_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows if r['item_type'] not in ('clinical', 'theoretical')]

        random.shuffle(clinical_items)
        random.shuffle(theoretical_items)
        random.shuffle(other_items)

        selected_clinical = clinical_items[:clinical_requested]
        selected_theoretical = theoretical_items[:theoretical_requested]
        combined = selected_clinical + selected_theoretical

        remaining = clinical_items[clinical_requested:] + theoretical_items[theoretical_requested:] + other_items
        random.shuffle(remaining)
        while len(combined) < count and remaining:
            combined.append(remaining.pop())

        random.shuffle(combined)
        return combined[:count]

    all_items = [_ensure_metadata(json.loads(r['item_json']), subject, topic, canon_diff) for r in rows]
    random.shuffle(all_items)
    return all_items[:count]
