"""NotebookLM-style Audio Overview generation and persistent shared caching per topic.
Generates a two-speaker Faculty + Aspirant revision script via Gemini, optionally synthesizes
a multi-speaker WAV audio file via Gemini TTS, and caches both permanently in SQLite + disk
so subsequent students play the saved audio at zero additional API cost.
"""
from base64 import b64decode
from contextlib import closing
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import wave

_CUSTOM_DB_DIR = os.environ.get('PG_DB_DIR', '').strip()
_CUSTOM_AUDIO_DIR = os.environ.get('PG_AUDIO_DIR', '').strip()
DB_PATH = (Path(_CUSTOM_DB_DIR) if _CUSTOM_DB_DIR else Path(__file__).resolve().parents[2] / 'database') / 'audio_library.sqlite3'
AUDIO_DIR = Path(_CUSTOM_AUDIO_DIR) if _CUSTOM_AUDIO_DIR else Path(__file__).resolve().parents[1] / 'media' / 'audio'

DEFAULT_SCRIPT_MODEL = 'gemini-2.5-flash'
DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts'

_TOPIC_LOCKS_GUARD = threading.Lock()
_TOPIC_LOCKS: dict[str, threading.Lock] = {}


class AudioError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def _lock_for_unit(unit_id: str) -> threading.Lock:
    with _TOPIC_LOCKS_GUARD:
        lock = _TOPIC_LOCKS.get(unit_id)
        if lock is None:
            lock = threading.Lock()
            _TOPIC_LOCKS[unit_id] = lock
        return lock


def connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize(path: Path | None = None) -> None:
    db_path = path or DB_PATH
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(db_path)) as db, db:
        db.execute('''
        CREATE TABLE IF NOT EXISTS audio_overviews (
            unit_id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            highlights_json TEXT NOT NULL DEFAULT '[]',
            script_json TEXT NOT NULL DEFAULT '[]',
            audio_filename TEXT NOT NULL DEFAULT '',
            duration_sec REAL NOT NULL DEFAULT 0,
            has_audio_file INTEGER NOT NULL DEFAULT 0,
            script_model TEXT NOT NULL DEFAULT '',
            tts_model TEXT NOT NULL DEFAULT '',
            generated_by TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )
        ''')


def _safe_filename(unit_id: str) -> str:
    cleaned = re.sub(r'[^a-zA-Z0-9._-]+', '_', unit_id.strip())
    return f'{cleaned}.wav'


def get_audio_file_path(unit_id: str, audio_dir: Path | None = None) -> Path | None:
    target_dir = audio_dir or AUDIO_DIR
    candidate = target_dir / _safe_filename(unit_id)
    if candidate.is_file():
        return candidate
    return None


def _row_to_payload(row: sqlite3.Row, audio_dir: Path | None = None) -> dict:
    try:
        highlights = json.loads(row['highlights_json'])
        if not isinstance(highlights, list):
            highlights = []
    except Exception:
        highlights = []
    try:
        script = json.loads(row['script_json'])
        if not isinstance(script, list):
            script = []
    except Exception:
        script = []

    has_file = bool(row['has_audio_file']) and (
        get_audio_file_path(row['unit_id'], audio_dir=audio_dir) is not None
    )
    unit_id = row['unit_id']
    return {
        'exists': True,
        'unitId': unit_id,
        'title': row['title'],
        'summary': row['summary'],
        'highlights': highlights,
        'script': script,
        'hasAudioFile': has_file,
        'audioUrl': f'/api/audio/file/{unit_id}' if has_file else None,
        'durationSec': row['duration_sec'],
        'scriptModel': row['script_model'],
        'ttsModel': row['tts_model'],
        'generatedBy': row['generated_by'],
        'createdAt': row['created_at'],
    }


def get_audio(unit_id: str, path: Path | None = None, audio_dir: Path | None = None) -> dict:
    cleaned_id = (unit_id or '').strip()[:80]
    if not cleaned_id:
        raise AudioError('unitId is required.', 400)
    initialize(path)
    with closing(connect(path)) as db:
        row = db.execute('SELECT * FROM audio_overviews WHERE unit_id = ?', (cleaned_id,)).fetchone()
    if not row:
        return {'exists': False, 'unitId': cleaned_id}
    return _row_to_payload(row, audio_dir=audio_dir)


def _request_gemini_json(model: str, api_key: str, body: dict, timeout_sec: float = 75.0) -> dict:
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'
    req = Request(
        url,
        data=json.dumps(body).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'x-goog-api-key': api_key},
        method='POST',
    )
    deadline = time.monotonic() + timeout_sec
    for attempt in range(2):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError()
        try:
            with urlopen(req, timeout=remaining) as resp:
                return json.load(resp)
        except HTTPError as err:
            if err.code in (500, 502, 503, 504) and attempt == 0:
                err.close()
                time.sleep(0.75)
                continue
            code = err.code
            err.close()
            if code == 429:
                raise AudioError('Gemini rate limit reached. Please wait a moment and try again.', 429) from None
            if code in (401, 403):
                raise AudioError('Gemini rejected the API key. Check backend configuration.', 503) from None
            if code == 404:
                raise AudioError(f'Gemini model {model} is unavailable for this API key.', 503) from None
            raise AudioError(f'Gemini audio request failed (HTTP {code}).', 502) from None


def _generate_dialogue_script(unit_id: str, title: str, context_text: str, api_key: str, model: str) -> dict:
    schema = {
        'type': 'object',
        'properties': {
            'summary': {'type': 'string'},
            'highlights': {'type': 'array', 'items': {'type': 'string'}, 'minItems': 3, 'maxItems': 5},
            'script': {
                'type': 'array',
                'minItems': 6,
                'maxItems': 14,
                'items': {
                    'type': 'object',
                    'properties': {
                        'speaker': {'type': 'string', 'enum': ['Dr. Meera (Faculty)', 'Arjun (Aspirant)']},
                        'text': {'type': 'string'},
                    },
                    'required': ['speaker', 'text'],
                    'additionalProperties': False,
                },
            },
        },
        'required': ['summary', 'highlights', 'script'],
        'additionalProperties': False,
    }
    instructions = (
        'You are producing a concise, high-yield NotebookLM-style NEET-PG medical Audio Overview podcast '
        'between Dr. Meera (Faculty) and Arjun (Aspirant). '
        'Base the discussion strictly on the supplied topic title and study material without inventing citations. '
        'Keep each turn natural, spoken-friendly (no markdown/bullet characters), and laser-focused on clinical '
        'understanding, anatomical relations, surgical landmarks, and classic NEET-PG exam traps. '
        'Keep total spoken length around 250-400 words so the audio runs ~1.5 to 2.5 minutes.'
    )
    user_payload = {
        'unitId': unit_id,
        'topicTitle': title,
        'studyNotes': context_text[:8000],
    }
    body = {
        'systemInstruction': {'parts': [{'text': instructions}]},
        'contents': [{'role': 'user', 'parts': [{'text': json.dumps(user_payload, ensure_ascii=False)}]}],
        'generationConfig': {
            'responseMimeType': 'application/json',
            'responseJsonSchema': schema,
            'maxOutputTokens': 4096,
        },
    }
    raw = _request_gemini_json(model, api_key, body, timeout_sec=60.0)
    candidate = raw.get('candidates', [{}])[0]
    parts = candidate.get('content', {}).get('parts', [])
    content = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
    parsed = json.loads(content)
    if not isinstance(parsed, dict) or not isinstance(parsed.get('script'), list) or len(parsed['script']) == 0:
        raise AudioError('Gemini returned an invalid audio script.', 502)
    return parsed


def _pcm_to_wav_bytes(pcm_bytes: bytes, sample_rate: int = 24000, channels: int = 1, sample_width: int = 2) -> tuple[bytes, float]:
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(sample_width)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    frame_count = len(pcm_bytes) // max(1, channels * sample_width)
    duration = round(frame_count / float(sample_rate), 1)
    return buf.getvalue(), duration


def _extract_sample_rate(mime_type: str) -> int:
    match = re.search(r'rate=(\d+)', mime_type or '')
    if match:
        return max(8000, min(96000, int(match.group(1))))
    return 24000


def _synthesize_tts_wav(script: list[dict], api_key: str, tts_model: str) -> tuple[bytes | None, float]:
    """Synthesize multi-speaker WAV audio via Gemini TTS; returns (None, estimated_sec) if unavailable."""
    lines = []
    word_count = 0
    for turn in script:
        speaker_label = 'DrMeera' if 'Meera' in str(turn.get('speaker', '')) else 'Arjun'
        spoken = str(turn.get('text', '')).strip()
        if spoken:
            lines.append(f'{speaker_label}: {spoken}')
            word_count += len(spoken.split())

    estimated_sec = round(max(15.0, (word_count / 145.0) * 60.0), 1)
    if not lines:
        return None, estimated_sec

    prompt = (
        'Read aloud the following educational NEET-PG medical revision conversation naturally at a clear teaching pace:\n\n'
        + '\n'.join(lines)
    )
    body = {
        'contents': [{'role': 'user', 'parts': [{'text': prompt}]}],
        'generationConfig': {
            'responseModalities': ['AUDIO'],
            'speechConfig': {
                'multiSpeakerVoiceConfig': {
                    'speakerVoiceConfigs': [
                        {
                            'speaker': 'DrMeera',
                            'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': 'Kore'}},
                        },
                        {
                            'speaker': 'Arjun',
                            'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': 'Puck'}},
                        },
                    ]
                }
            },
        },
    }
    try:
        raw = _request_gemini_json(tts_model, api_key, body, timeout_sec=80.0)
        parts = raw.get('candidates', [{}])[0].get('content', {}).get('parts', [])
        for part in parts:
            inline = part.get('inlineData')
            if isinstance(inline, dict) and inline.get('data'):
                audio_bytes = b64decode(inline['data'])
                mime = str(inline.get('mimeType', 'audio/L16;codec=pcm;rate=24000'))
                if 'wav' in mime.lower():
                    return audio_bytes, estimated_sec
                sample_rate = _extract_sample_rate(mime)
                return _pcm_to_wav_bytes(audio_bytes, sample_rate=sample_rate)
    except (AudioError, TimeoutError, socket.timeout, URLError, ValueError, KeyError, OSError):
        # Gracefully fall back to cached transcript + browser Speech Synthesis player
        return None, estimated_sec
    return None, estimated_sec


def generate_audio(
    data: dict,
    generated_by: str = '',
    force_regenerate: bool = False,
    path: Path | None = None,
    audio_dir: Path | None = None,
) -> dict:
    if not isinstance(data, dict):
        raise AudioError('Expected a JSON object.', 400)
    unit_id = str(data.get('unitId') or '').strip()[:80]
    title = str(data.get('title') or '').strip()[:200]
    context_text = str(data.get('contextText') or title).strip()
    if not unit_id or not title:
        raise AudioError('unitId and title are required.', 400)

    lock = _lock_for_unit(unit_id)
    with lock:
        if not force_regenerate:
            existing = get_audio(unit_id, path=path, audio_dir=audio_dir)
            if existing.get('exists'):
                return {**existing, 'cached': True}

        api_key = os.environ.get('GEMINI_API_KEY', '').strip()
        if not api_key:
            raise AudioError('Gemini is not configured. Set GEMINI_API_KEY on the backend.', 503)

        configured_model = os.environ.get('GEMINI_MODEL', DEFAULT_SCRIPT_MODEL).strip() or DEFAULT_SCRIPT_MODEL
        if not re.fullmatch(r'[a-zA-Z0-9._-]+', configured_model):
            configured_model = DEFAULT_SCRIPT_MODEL
        tts_model = os.environ.get('GEMINI_TTS_MODEL', DEFAULT_TTS_MODEL).strip() or DEFAULT_TTS_MODEL

        try:
            script_payload = _generate_dialogue_script(unit_id, title, context_text, api_key, configured_model)
        except (TimeoutError, socket.timeout):
            raise AudioError('Gemini timed out while writing the audio overview script.', 504) from None
        except URLError:
            raise AudioError('Backend could not reach Gemini. Check your network connection.', 502) from None
        except (ValueError, KeyError, IndexError, TypeError):
            raise AudioError('Gemini returned an unreadable script response.', 502) from None

        script = script_payload.get('script', [])
        summary = str(script_payload.get('summary', '')).strip()
        highlights = [str(h).strip() for h in script_payload.get('highlights', []) if str(h).strip()]

        wav_bytes, duration_sec = _synthesize_tts_wav(script, api_key, tts_model)
        target_dir = audio_dir or AUDIO_DIR
        filename = _safe_filename(unit_id)
        has_audio_file = 0

        if wav_bytes:
            target_dir.mkdir(parents=True, exist_ok=True)
            (target_dir / filename).write_bytes(wav_bytes)
            has_audio_file = 1

        now = datetime.now(timezone.utc).isoformat()
        initialize(path)
        with closing(connect(path)) as db, db:
            db.execute(
                '''
                INSERT INTO audio_overviews (
                    unit_id, title, summary, highlights_json, script_json,
                    audio_filename, duration_sec, has_audio_file,
                    script_model, tts_model, generated_by, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(unit_id) DO UPDATE SET
                    title = excluded.title,
                    summary = excluded.summary,
                    highlights_json = excluded.highlights_json,
                    script_json = excluded.script_json,
                    audio_filename = excluded.audio_filename,
                    duration_sec = excluded.duration_sec,
                    has_audio_file = excluded.has_audio_file,
                    script_model = excluded.script_model,
                    tts_model = excluded.tts_model,
                    generated_by = excluded.generated_by,
                    created_at = excluded.created_at
                ''',
                (
                    unit_id,
                    title,
                    summary,
                    json.dumps(highlights, ensure_ascii=False),
                    json.dumps(script, ensure_ascii=False),
                    filename if has_audio_file else '',
                    duration_sec,
                    has_audio_file,
                    configured_model,
                    tts_model if has_audio_file else 'browser-speech',
                    generated_by,
                    now,
                ),
            )
            row = db.execute('SELECT * FROM audio_overviews WHERE unit_id = ?', (unit_id,)).fetchone()

        return {**_row_to_payload(row, audio_dir=audio_dir), 'cached': False}
