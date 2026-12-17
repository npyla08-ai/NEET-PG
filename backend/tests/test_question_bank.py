import json
import sqlite3
import unittest
from pathlib import Path
from backend.services import question_bank_service as qb

TEST_DB = Path(__file__).resolve().parent / 'test_qb.sqlite3'


class QuestionBankTests(unittest.TestCase):
    def setUp(self):
        if TEST_DB.exists():
            TEST_DB.unlink()

    def tearDown(self):
        if TEST_DB.exists():
            TEST_DB.unlink()

    def test_save_deduplicate_and_strict_difficulty_stats(self):
        items = [
            {'type': 'clinical', 'question': 'Question A', 'options': ['1', '2', '3', '4'], 'answerIndex': 0, 'explanation': 'Expl A'},
            {'type': 'theoretical', 'question': 'Question B', 'options': ['1', '2', '3', '4'], 'answerIndex': 1, 'explanation': 'Expl B'},
        ]
        inserted = qb.save_items(items, 'mcqs', 'Anatomy', 'Bones', difficulty='light', created_by='user-1', path=TEST_DB)
        self.assertEqual(inserted, 2)

        # Duplicate Question A + new Question C in same (subject, topic, difficulty)
        items2 = [
            {'type': 'clinical', 'question': 'question a', 'options': ['1', '2', '3', '4'], 'answerIndex': 0, 'explanation': 'Expl A'},
            {'type': 'theoretical', 'question': 'Question C', 'options': ['1', '2', '3', '4'], 'answerIndex': 2, 'explanation': 'Expl C'},
        ]
        inserted2 = qb.save_items(items2, 'mcqs', 'Anatomy', 'Bones', difficulty='light', created_by='user-2', path=TEST_DB)
        self.assertEqual(inserted2, 1)

        light_stats = qb.get_bank_stats('mcqs', 'Anatomy', 'Bones', difficulty='light', path=TEST_DB)
        self.assertEqual(light_stats['total'], 3)
        self.assertEqual(light_stats['clinical'], 1)
        self.assertEqual(light_stats['theoretical'], 2)

        # Different difficulty MUST stay isolated (zero mixing!)
        mod_stats = qb.get_bank_stats('mcqs', 'Anatomy', 'Bones', difficulty='moderate', path=TEST_DB)
        self.assertEqual(mod_stats['total'], 0)
        self.assertEqual(qb.get_jumbled_items('mcqs', 'Anatomy', 'Bones', difficulty='moderate', count=5, path=TEST_DB), [])

        # Verify explicit relational columns on `questions`
        with qb.connect(TEST_DB) as db:
            row = db.execute("SELECT * FROM questions WHERE question_text = 'Question A'").fetchone()
            self.assertEqual(row['subject'], 'Anatomy')
            self.assertEqual(row['topic'], 'Bones')
            self.assertEqual(row['difficulty'], 'light')
            self.assertEqual(json.loads(row['options']), ['1', '2', '3', '4'])
            self.assertEqual(row['correct_answer'], '1')
            self.assertEqual(row['explanation'], 'Expl A')
            self.assertEqual(row['created_by'], 'user-1')

    def test_migrates_legacy_question_bank_and_maps_difficulty(self):
        conn = sqlite3.connect(TEST_DB)
        with conn:
            conn.executescript('''
                CREATE TABLE question_bank (
                    id TEXT PRIMARY KEY,
                    kind TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    module TEXT NOT NULL DEFAULT '',
                    difficulty TEXT NOT NULL DEFAULT 'moderate',
                    item_type TEXT NOT NULL DEFAULT '',
                    content_key TEXT NOT NULL,
                    item_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
            ''')
            legacy_item = {
                'id': 'legacy-1',
                'type': 'clinical',
                'difficulty': 'easy',
                'question': 'Legacy humerus fracture nerve?',
                'options': ['Radial', 'Ulnar', 'Median', 'Axillary'],
                'answerIndex': 0,
                'explanation': 'Spiral groove injures radial nerve.',
            }
            conn.execute(
                'INSERT INTO question_bank VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                ('legacy-1', 'mcqs', 'Anatomy', 'Arm', 'easy', 'clinical', 'legacy humerus fracture nerve?', json.dumps(legacy_item), '2026-12-01T00:00:00Z'),
            )
        conn.close()

        qb.initialize(TEST_DB)
        stats = qb.get_bank_stats('mcqs', 'Anatomy', 'Arm', difficulty='light', path=TEST_DB)
        self.assertEqual(stats['total'], 1)
        items = qb.get_jumbled_items('mcqs', 'Anatomy', 'Arm', difficulty='light', count=2, path=TEST_DB)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['difficulty'], 'light')

    def test_jumbled_retrieval_and_shared_flashcards(self):
        items = [
            {'type': 'clinical', 'question': f'Clinical {i}', 'options': ['A', 'B', 'C', 'D'], 'answerIndex': 0, 'explanation': 'E'} for i in range(5)
        ] + [
            {'type': 'theoretical', 'question': f'Theory {i}', 'options': ['A', 'B', 'C', 'D'], 'answerIndex': 1, 'explanation': 'E'} for i in range(5)
        ]
        qb.save_items(items, 'mcqs', 'Anatomy', 'Joints', difficulty='high', path=TEST_DB)

        res = qb.get_jumbled_items('mcqs', 'Anatomy', 'Joints', difficulty='high', count=4, mix={'clinical': 2, 'theoretical': 2, 'image': 0}, path=TEST_DB)
        self.assertEqual(len(res), 4)
        self.assertEqual(sum(1 for r in res if r['type'] == 'clinical'), 2)
        self.assertEqual(sum(1 for r in res if r['type'] == 'theoretical'), 2)

        cards = [{'front': f'Front {i}', 'back': f'Back {i}'} for i in range(6)]
        qb.save_items(cards, 'flashcards', 'Anatomy', 'Muscles', difficulty='light', path=TEST_DB)
        self.assertEqual(qb.get_bank_stats('flashcards', 'Anatomy', 'Muscles', difficulty='light', path=TEST_DB)['total'], 6)
        self.assertEqual(len(qb.get_jumbled_items('flashcards', 'Anatomy', 'Muscles', difficulty='light', count=3, path=TEST_DB)), 3)

    def test_split_and_deficit_calculation(self):
        res_empty = qb.get_bank_split_and_deficit('mcqs', 'Anatomy', 'Nerves', difficulty='light', count=6, mix={'clinical': 3, 'theoretical': 3, 'image': 0}, path=TEST_DB)
        self.assertTrue(res_empty['has_deficit'])
        self.assertEqual(res_empty['deficit_count'], 6)
        self.assertEqual(len(res_empty['bank_items']), 0)

        items = [
            {'type': 'clinical', 'question': 'Clin 1', 'options': ['A', 'B', 'C', 'D'], 'answerIndex': 0, 'explanation': 'E'},
            {'type': 'clinical', 'question': 'Clin 2', 'options': ['A', 'B', 'C', 'D'], 'answerIndex': 0, 'explanation': 'E'},
            {'type': 'theoretical', 'question': 'Theo 1', 'options': ['A', 'B', 'C', 'D'], 'answerIndex': 1, 'explanation': 'E'},
        ]
        qb.save_items(items, 'mcqs', 'Anatomy', 'Nerves', difficulty='light', path=TEST_DB)

        # Strict isolation check: requesting 'moderate' must still see 0!
        res_wrong_diff = qb.get_bank_split_and_deficit('mcqs', 'Anatomy', 'Nerves', difficulty='moderate', count=6, mix={'clinical': 3, 'theoretical': 3, 'image': 0}, path=TEST_DB)
        self.assertEqual(len(res_wrong_diff['bank_items']), 0)
        self.assertEqual(res_wrong_diff['deficit_count'], 6)

        res_partial = qb.get_bank_split_and_deficit('mcqs', 'Anatomy', 'Nerves', difficulty='light', count=6, mix={'clinical': 3, 'theoretical': 3, 'image': 0}, path=TEST_DB)
        self.assertTrue(res_partial['has_deficit'])
        self.assertEqual(res_partial['deficit_count'], 3)
        self.assertEqual(res_partial['deficit_mix'], {'clinical': 1, 'theoretical': 2, 'image': 0})
        self.assertEqual(len(res_partial['bank_items']), 3)


if __name__ == '__main__':
    unittest.main()
