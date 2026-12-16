"""Persistent question bank storage per topic and module.
Stores generated MCQs and flashcards in SQLite so students can practice
jumbled questions with zero Gemini API calls, while allowing new questions
to be generated and appended to the topic's collection on demand.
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


def connect(path: Path = DB_PATH) -> sqlite3.Connection:
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    return connection


def initialize(path: Path = DB_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db, db:
        db.execute('''
        CREATE TABLE IF NOT EXISTS question_bank (
            id TEXT PRIMARY KEY,
            kind TEXT NOT NULL,
            subject TEXT NOT NULL,
            module TEXT NOT NULL DEFAULT '',
            difficulty TEXT NOT NULL DEFAULT 'moderate',
            item_type TEXT NOT NULL DEFAULT '',
            content_key TEXT NOT NULL,
            item_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        ''')
        db.execute('CREATE INDEX IF NOT EXISTS idx_qb_lookup ON question_bank(kind, subject, module)')
        db.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_qb_unique ON question_bank(kind, subject, module, content_key)')


def _norm(text: str) -> str:
    return (text or '').strip().casefold()


def _extract_content_key(item: dict, kind: str) -> str:
    if kind == 'mcqs':
        return _norm(item.get('question', ''))
    return _norm(item.get('front', ''))


def _ensure_metadata(item: dict, subject: str = '', module: str = '', difficulty: str = 'moderate') -> dict:
    res = dict(item)
    if 'id' not in res or not res['id']:
        res['id'] = str(uuid.uuid4())
    if 'subject' not in res or not res['subject']:
        res['subject'] = subject or 'Anatomy'
    if 'module' not in res:
        res['module'] = module
    if 'difficulty' not in res or not res['difficulty']:
        res['difficulty'] = difficulty
    if 'generatedAt' not in res or not res['generatedAt']:
        res['generatedAt'] = datetime.now(timezone.utc).isoformat()
    if 'model' not in res or not res['model']:
        res['model'] = 'gemini-3.5-flash-lite'
    if 'reviewStatus' not in res or not res['reviewStatus']:
        res['reviewStatus'] = 'ai-unreviewed'
    return res


def get_bank_stats(kind: str, subject: str, module: str = '', path: Path = DB_PATH) -> dict:
    initialize(path)
    n_subj = _norm(subject)
    n_mod = _norm(module)
    with closing(connect(path)) as db:
        if n_mod:
            rows = db.execute(
                'SELECT item_type, COUNT(*) as cnt FROM question_bank WHERE kind = ? AND lower(subject) = ? AND lower(module) = ? GROUP BY item_type',
                (kind, n_subj, n_mod)
            ).fetchall()
        else:
            rows = db.execute(
                'SELECT item_type, COUNT(*) as cnt FROM question_bank WHERE kind = ? AND lower(subject) = ? GROUP BY item_type',
                (kind, n_subj)
            ).fetchall()

        counts = {row['item_type']: row['cnt'] for row in rows}
        total = sum(counts.values())
        return {
            'total': total,
            'clinical': counts.get('clinical', 0),
            'theoretical': counts.get('theoretical', 0),
        }


def save_items(items: list[dict], kind: str, subject: str, module: str = '', path: Path = DB_PATH) -> int:
    initialize(path)
    if not items:
        return 0
    now = datetime.now(timezone.utc).isoformat()
    inserted = 0
    with closing(connect(path)) as db, db:
        for item in items:
            content_key = _extract_content_key(item, kind)
            if not content_key:
                continue
            item_id = item.get('id') or str(uuid.uuid4())
            item_type = item.get('type', '')
            difficulty = item.get('difficulty', 'moderate')
            clean_item = _ensure_metadata({**item, 'id': item_id}, subject=subject.strip(), module=module.strip(), difficulty=difficulty)
            item_json = json.dumps(clean_item, ensure_ascii=False)
            cur = db.execute('''
                INSERT OR IGNORE INTO question_bank (id, kind, subject, module, difficulty, item_type, content_key, item_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (item_id, kind, subject.strip(), module.strip(), difficulty, item_type, content_key, item_json, now))
            if cur.rowcount > 0:
                inserted += 1
    return inserted


def get_bank_split_and_deficit(kind: str, subject: str, module: str = '', count: int = 10, mix: dict | None = None, path: Path = DB_PATH) -> dict:
    """Retrieves available items from bank and computes the exact deficit needed from AI generation.
    Returns:
        bank_items: list of existing items (at most count)
        deficit_count: number of additional items needed to satisfy count
        deficit_mix: mix breakdown of deficit questions (for mcqs)
        has_deficit: bool indicating if existing items are fewer than requested count
    """
    initialize(path)
    n_subj = _norm(subject)
    n_mod = _norm(module)
    with closing(connect(path)) as db:
        if n_mod:
            rows = db.execute(
                'SELECT item_type, item_json FROM question_bank WHERE kind = ? AND lower(subject) = ? AND lower(module) = ?',
                (kind, n_subj, n_mod)
            ).fetchall()
        else:
            rows = db.execute(
                'SELECT item_type, item_json FROM question_bank WHERE kind = ? AND lower(subject) = ?',
                (kind, n_subj)
            ).fetchall()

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

        clin_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] == 'clinical']
        theo_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] == 'theoretical']
        other_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] not in ('clinical', 'theoretical')]

        random.shuffle(clin_items)
        random.shuffle(theo_items)
        random.shuffle(other_items)

        take_clin = clin_items[:clin_target]
        take_theo = theo_items[:theo_target]

        need_clin = clin_target - len(take_clin)
        need_theo = theo_target - len(take_theo)
        deficit_count = need_clin + need_theo

        deficit_mix = {'clinical': need_clin, 'theoretical': need_theo, 'image': 0} if deficit_count > 0 else None
        bank_items = take_clin + take_theo

        return {
            'bank_items': bank_items,
            'deficit_count': deficit_count,
            'deficit_mix': deficit_mix,
            'has_deficit': deficit_count > 0,
        }
    else:
        all_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows]
        random.shuffle(all_items)
        take_items = all_items[:count]
        deficit_count = max(0, count - len(take_items))

        return {
            'bank_items': take_items,
            'deficit_count': deficit_count,
            'deficit_mix': None,
            'has_deficit': deficit_count > 0,
        }


def get_jumbled_items(kind: str, subject: str, module: str = '', count: int = 10, mix: dict | None = None, path: Path = DB_PATH) -> list[dict]:
    initialize(path)
    n_subj = _norm(subject)
    n_mod = _norm(module)
    with closing(connect(path)) as db:
        if n_mod:
            rows = db.execute(
                'SELECT item_type, item_json FROM question_bank WHERE kind = ? AND lower(subject) = ? AND lower(module) = ?',
                (kind, n_subj, n_mod)
            ).fetchall()
        else:
            rows = db.execute(
                'SELECT item_type, item_json FROM question_bank WHERE kind = ? AND lower(subject) = ?',
                (kind, n_subj)
            ).fetchall()

    if not rows:
        return []

    if kind == 'mcqs' and mix:
        clinical_requested = mix.get('clinical', 0)
        theoretical_requested = mix.get('theoretical', 0)
        clinical_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] == 'clinical']
        theoretical_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] == 'theoretical']
        other_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows if r['item_type'] not in ('clinical', 'theoretical')]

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
    else:
        all_items = [_ensure_metadata(json.loads(r['item_json']), subject, module) for r in rows]
        random.shuffle(all_items)
        return all_items[:count]
