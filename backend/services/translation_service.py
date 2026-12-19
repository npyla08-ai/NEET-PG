"""Gemini-powered medical translation service with persistent shared SQLite caching.

Translates NEET-PG subject info, lesson text, MCQs, flashcards, spotters, and animation
labels into Telugu, Hindi, Tamil, Kannada, or Malayalam while keeping key English
anatomical/medical terminology in brackets for exam clarity.
"""
from contextlib import closing
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

_CUSTOM_DB_DIR = os.environ.get('PG_DB_DIR', '').strip()
DB_PATH = (Path(_CUSTOM_DB_DIR) if _CUSTOM_DB_DIR else Path(__file__).resolve().parents[2] / 'database') / 'translations.sqlite3'

DEFAULT_TRANSLATE_MODEL = 'gemini-2.5-flash'
MAX_BATCH_TEXTS = 60
MAX_TEXT_CHARS = 8000

SUPPORTED_LANGUAGES = {
    'en': {'name': 'English', 'native': 'English'},
    'te': {'name': 'Telugu', 'native': 'తెలుగు'},
    'hi': {'name': 'Hindi', 'native': 'हिन्दी'},
    'ta': {'name': 'Tamil', 'native': 'தமிழ்'},
    'kn': {'name': 'Kannada', 'native': 'ಕನ್ನಡ'},
    'ml': {'name': 'Malayalam', 'native': 'മലയാളം'},
}


class TranslationError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize(path: Path | None = None) -> None:
    db_path = path or DB_PATH
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(db_path)) as db, db:
        db.execute('''
        CREATE TABLE IF NOT EXISTS translations (
            cache_key TEXT PRIMARY KEY NOT NULL,
            target_lang TEXT NOT NULL,
            source_hash TEXT NOT NULL,
            source_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            model TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )
        ''')
        db.execute('CREATE INDEX IF NOT EXISTS idx_trans_lang_hash ON translations(target_lang, source_hash)')
        db.execute('PRAGMA user_version = 1')


def configuration() -> dict:
    model = (os.environ.get('GEMINI_TRANSLATE_MODEL') or os.environ.get('GEMINI_MODEL') or DEFAULT_TRANSLATE_MODEL).strip()
    return {
        'configured': bool(os.environ.get('GEMINI_API_KEY', '').strip()),
        'model': model or DEFAULT_TRANSLATE_MODEL,
        'languages': SUPPORTED_LANGUAGES,
    }


def _cache_key(target_lang: str, text: str) -> tuple[str, str]:
    src_hash = hashlib.sha256(text.encode('utf-8')).hexdigest()
    return f'{target_lang}:{src_hash}', src_hash


def _provider_error(error: HTTPError) -> TranslationError:
    code = error.code
    if code == 429:
        return TranslationError('Gemini translation quota or rate limit reached. Please try again in a moment.', 429)
    if code in (401, 403):
        return TranslationError('Gemini rejected access for translation. Check GEMINI_API_KEY on the backend.', 503)
    if code == 404:
        return TranslationError('Configured Gemini translation model was not found.', 503)
    if code in (500, 502, 503, 504):
        return TranslationError('Gemini translation service is temporarily unavailable. Please try again.', 503)
    return TranslationError(f'Gemini translation failed (HTTP {code}).', 502)


def _request_gemini(request: Request) -> dict:
    deadline = time.monotonic() + 60
    for attempt in range(3):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError()
        try:
            with urlopen(request, timeout=remaining) as response:
                return json.load(response)
        except HTTPError as err:
            if err.code in (500, 502, 503, 504) and attempt < 2:
                err.close()
                time.sleep(min(0.5 * (attempt + 1), max(0, deadline - time.monotonic())))
                continue
            failure = _provider_error(err)
            err.close()
            raise failure from None


def _translate_uncached_via_gemini(texts: list[str], target_lang: str) -> list[str]:
    cfg = configuration()
    if not cfg['configured']:
        raise TranslationError('Gemini API key is not configured on the backend. Start the Python backend with GEMINI_API_KEY.', 503)
    model = cfg['model']
    if not re.fullmatch(r'[a-zA-Z0-9._-]+', model):
        raise TranslationError('Invalid Gemini translation model setting.', 503)

    lang_info = SUPPORTED_LANGUAGES[target_lang]
    instructions = (
        f"You are an expert Indian medical educator translating NEET-PG study material into {lang_info['name']} ({lang_info['native']}). "
        'Follow these strict rules:\n'
        '1. Translate EVERY text item in the input array completely and naturally into the target script/language.\n'
        '2. Keep ALL English anatomical, clinical, physiological, pathological, and medical terminology in brackets right beside the translated term '
        "(for example: '<translated term> (Brachial plexus)', '<translated term> (Pronation)', '<translated term> (Inferior vena cava)').\n"
        '3. If an item is already purely a short anatomical label or heading, provide the regional translation followed by the English medical term in brackets, '
        'keeping it concise so it fits UI buttons and diagram callout badges cleanly.\n'
        '4. Preserve formatting markers such as **bold**, numbers, symbols (✓, ✕, →, °, ×), and units accurately.\n'
        '5. Return JSON with key "translations" containing an array of strings with the EXACT SAME LENGTH and EXACT SAME ORDER as the input array.'
    )

    schema = {
        'type': 'object',
        'properties': {
            'translations': {
                'type': 'array',
                'items': {'type': 'string'},
                'minItems': len(texts),
                'maxItems': len(texts),
            }
        },
        'required': ['translations'],
        'additionalProperties': False,
    }
    body = {
        'systemInstruction': {'parts': [{'text': instructions}]},
        'contents': [{'role': 'user', 'parts': [{'text': json.dumps({'targetLanguage': lang_info['name'], 'texts': texts}, ensure_ascii=False)}]}],
        'generationConfig': {
            'responseMimeType': 'application/json',
            'responseJsonSchema': schema,
            'maxOutputTokens': 16000,
        },
    }
    req = Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
        data=json.dumps(body).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'x-goog-api-key': os.environ['GEMINI_API_KEY'],
        },
        method='POST',
    )
    try:
        raw = _request_gemini(req)
        candidate = raw.get('candidates', [])[0]
        if candidate.get('finishReason') != 'STOP':
            raise TranslationError('Translation response was incomplete. Please try again.', 502)
        content = ''.join(p.get('text', '') for p in candidate['content']['parts'] if not p.get('thought'))
        parsed = json.loads(content)
        translated = parsed.get('translations') if isinstance(parsed, dict) else None
    except TranslationError:
        raise
    except (TimeoutError, socket.timeout):
        raise TranslationError('Gemini translation timed out. Please try again.', 504) from None
    except URLError:
        raise TranslationError('Backend could not reach Gemini for translation.', 502) from None
    except (ValueError, KeyError, IndexError, TypeError):
        raise TranslationError('Gemini returned an unreadable translation payload.', 502) from None

    if not isinstance(translated, list) or len(translated) != len(texts):
        raise TranslationError('Gemini translation count mismatch. Please try again.', 502)
    return [str(t).strip() or orig for orig, t in zip(texts, translated)]


def translate_batch(data: dict, path: Path | None = None) -> dict:
    if not isinstance(data, dict):
        raise TranslationError('Expected a JSON object.')
    target_lang = str(data.get('targetLang') or '').strip().lower()
    if target_lang not in SUPPORTED_LANGUAGES:
        raise TranslationError('Unsupported target language. Choose en, te, hi, ta, kn, or ml.')

    texts = data.get('texts')
    if not isinstance(texts, list):
        raise TranslationError('texts must be a list of strings.')
    if len(texts) > MAX_BATCH_TEXTS:
        raise TranslationError(f'At most {MAX_BATCH_TEXTS} strings can be translated per request.')

    cleaned_texts: list[str] = []
    for item in texts:
        if not isinstance(item, str):
            raise TranslationError('Every entry in texts must be a string.')
        if len(item) > MAX_TEXT_CHARS:
            raise TranslationError(f'Each text entry must be at most {MAX_TEXT_CHARS} characters.')
        cleaned_texts.append(item)

    if target_lang == 'en' or not cleaned_texts:
        return {
            'targetLang': target_lang,
            'translations': cleaned_texts,
            'cachedCount': len(cleaned_texts),
            'generatedCount': 0,
        }

    initialize(path)
    cfg = configuration()
    unique_missing: list[str] = []
    unique_missing_set: set[str] = set()
    resolved: dict[str, str] = {}

    with closing(connect(path)) as db:
        for text in cleaned_texts:
            if not text.strip():
                resolved[text] = text
                continue
            c_key, _ = _cache_key(target_lang, text)
            row = db.execute('SELECT translated_text FROM translations WHERE cache_key = ?', (c_key,)).fetchone()
            if row:
                resolved[text] = row['translated_text']
            elif text not in unique_missing_set:
                unique_missing_set.add(text)
                unique_missing.append(text)

    generated_count = 0
    if unique_missing:
        translated_missing = _translate_uncached_via_gemini(unique_missing, target_lang)
        now = datetime.now(timezone.utc).isoformat()
        with closing(connect(path)) as db, db:
            for src_text, dst_text in zip(unique_missing, translated_missing):
                c_key, src_hash = _cache_key(target_lang, src_text)
                db.execute(
                    '''
                    INSERT OR REPLACE INTO translations
                    (cache_key, target_lang, source_hash, source_text, translated_text, model, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ''',
                    (c_key, target_lang, src_hash, src_text, dst_text, cfg['model'], now),
                )
                resolved[src_text] = dst_text
        generated_count = len(unique_missing)

    output = [resolved.get(text, text) for text in cleaned_texts]
    return {
        'targetLang': target_lang,
        'translations': output,
        'cachedCount': len(cleaned_texts) - generated_count,
        'generatedCount': generated_count,
    }
