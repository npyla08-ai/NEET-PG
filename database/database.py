from contextlib import closing
"""SQLite connection and versioned migrations for the public syllabus planning catalog."""
import os
from pathlib import Path
import sqlite3

_CUSTOM_DB_DIR = os.environ.get('PG_DB_DIR', '').strip()
DB_PATH = (Path(_CUSTOM_DB_DIR) if _CUSTOM_DB_DIR else Path(__file__).parent) / 'catalog.sqlite3'
SCHEMA_PATH = Path(__file__).parent / 'schema.sql'
SCHEMA_VERSION = 2


def connect(path: Path = DB_PATH) -> sqlite3.Connection:
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON')
    return connection


def _has_nullable_pk(connection: sqlite3.Connection, table: str) -> bool:
    cols = connection.execute(f'PRAGMA table_info({table})').fetchall()
    return any(col['name'] == 'id' and col['notnull'] == 0 for col in cols)


def _migrate_to_v1(connection: sqlite3.Connection) -> None:
    fields = {column[1] for column in connection.execute('PRAGMA table_info(units)')}
    if 'grouping' not in fields:
        connection.execute("ALTER TABLE units ADD COLUMN grouping TEXT NOT NULL DEFAULT ''")


def _migrate_to_v2(connection: sqlite3.Connection) -> None:
    """Rebuild tables if any primary key was created without explicit NOT NULL."""
    needs_rebuild = any(
        _has_nullable_pk(connection, tbl) for tbl in ('sections', 'chapters', 'units')
    )
    if not needs_rebuild:
        return
    connection.execute('PRAGMA foreign_keys = OFF')
    try:
        connection.executescript(
            '''
            CREATE TABLE sections_v2 (
              id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL
            );
            INSERT INTO sections_v2 (id, title)
              SELECT id, title FROM sections WHERE id IS NOT NULL;
            DROP TABLE sections;
            ALTER TABLE sections_v2 RENAME TO sections;

            CREATE TABLE chapters_v2 (
              id TEXT PRIMARY KEY NOT NULL,
              section_id TEXT NOT NULL REFERENCES sections(id),
              title TEXT NOT NULL
            );
            INSERT INTO chapters_v2 (id, section_id, title)
              SELECT id, section_id, title FROM chapters WHERE id IS NOT NULL;
            DROP TABLE chapters;
            ALTER TABLE chapters_v2 RENAME TO chapters;

            CREATE TABLE units_v2 (
              id TEXT PRIMARY KEY NOT NULL,
              chapter_id TEXT NOT NULL REFERENCES chapters(id),
              title TEXT NOT NULL,
              grouping TEXT NOT NULL DEFAULT '',
              status TEXT NOT NULL CHECK(status IN ('planning-unverified', 'medically-verified'))
            );
            INSERT INTO units_v2 (id, chapter_id, title, grouping, status)
              SELECT id, chapter_id, title, grouping, status FROM units WHERE id IS NOT NULL;
            DROP TABLE units;
            ALTER TABLE units_v2 RENAME TO units;

            CREATE INDEX IF NOT EXISTS idx_chapters_section ON chapters(section_id);
            CREATE INDEX IF NOT EXISTS idx_units_chapter ON units(chapter_id);
            '''
        )
        fk_violations = connection.execute('PRAGMA foreign_key_check').fetchall()
        if fk_violations:
            raise sqlite3.IntegrityError('Foreign key violation after v2 migration')
    finally:
        connection.execute('PRAGMA foreign_keys = ON')


def initialize(path: Path = DB_PATH) -> None:
    with closing(connect(path)) as connection, connection:
        existing_tables = {
            row['name']
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            ).fetchall()
        }
        if not {'sections', 'chapters', 'units'}.issubset(existing_tables):
            connection.executescript(SCHEMA_PATH.read_text(encoding='utf-8'))

        version = connection.execute('PRAGMA user_version').fetchone()[0]
        if version < 1:
            _migrate_to_v1(connection)
            connection.execute('PRAGMA user_version = 1')
        if version < 2:
            _migrate_to_v2(connection)
            connection.execute(f'PRAGMA user_version = {SCHEMA_VERSION}')
