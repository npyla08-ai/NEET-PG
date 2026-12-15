import sqlite3
import tempfile
import unittest
from pathlib import Path

from database import database


class DatabaseMigrationTests(unittest.TestCase):
    def test_migrates_legacy_nullable_pk_and_missing_grouping(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / 'legacy_catalog.sqlite3'
            conn = sqlite3.connect(db_path)
            with conn:
                conn.executescript(
                    '''
                    CREATE TABLE sections (id TEXT PRIMARY KEY, title TEXT NOT NULL);
                    CREATE TABLE chapters (
                      id TEXT PRIMARY KEY,
                      section_id TEXT NOT NULL REFERENCES sections(id),
                      title TEXT NOT NULL
                    );
                    CREATE TABLE units (
                      id TEXT PRIMARY KEY,
                      chapter_id TEXT NOT NULL REFERENCES chapters(id),
                      title TEXT NOT NULL,
                      status TEXT NOT NULL CHECK(status IN ('planning-unverified', 'medically-verified'))
                    );
                    INSERT INTO sections VALUES ('S01', 'General Anatomy');
                    INSERT INTO sections VALUES (NULL, 'Corrupt Row');
                    INSERT INTO chapters VALUES ('C01', 'S01', 'Terms');
                    INSERT INTO units VALUES ('U01', 'C01', 'Anatomical position', 'planning-unverified');
                    '''
                )
            conn.close()

            database.initialize(db_path)

            with database.connect(db_path) as migrated:
                version = migrated.execute('PRAGMA user_version').fetchone()[0]
                self.assertEqual(version, database.SCHEMA_VERSION)

                unit_cols = {
                    row['name']: row for row in migrated.execute('PRAGMA table_info(units)').fetchall()
                }
                self.assertIn('grouping', unit_cols)
                self.assertEqual(unit_cols['id']['notnull'], 1)

                sections = migrated.execute('SELECT id, title FROM sections').fetchall()
                self.assertEqual([(r['id'], r['title']) for r in sections], [('S01', 'General Anatomy')])

                with self.assertRaises(sqlite3.IntegrityError):
                    migrated.execute("INSERT INTO sections VALUES (NULL, 'Should fail')")


if __name__ == '__main__':
    unittest.main()
