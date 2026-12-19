import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source = readFileSync(new URL('../src/features/practice/practice.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
let stored = null;
let storageRef = { getItem: () => stored, setItem: (_, value) => { stored = value; } };
const exportsObject = {};
vm.runInNewContext(code, {
  exports: exportsObject,
  require(specifier) {
    if (specifier === '../progress/progressStorage') return { getActiveStudentKey: () => 'user:test-student' };
    if (specifier === '../../lib/apiBase') return { apiUrl: p => p };
    throw new Error(`Unexpected import ${specifier}`);
  },
  get localStorage() { return storageRef; },
  Math,
  JSON,
  Set,
  Array,
  Number,
  Object,
  Error,
  DOMException,
});
const { automaticMix, readWishlist, saveWishlist, readMcqWishlist, saveMcqWishlist, groupPracticeBySubjectAndTopic, isQuestion, isFlashcard } = exportsObject;
const plain = v => JSON.parse(JSON.stringify(v));
for (let n = 1; n <= 30; n++) {
  assert.equal(automaticMix(n).image, 0);
  const counts = Object.values(automaticMix(n));
  assert.equal(counts.reduce((a,b) => a+b, 0), n);
  assert(counts.every(v => Number.isInteger(v) && v >= 0));
}
const card = { id:'1', subject:'Anatomy', module:'', difficulty:'easy', generatedAt:'2026-11-19T00:00:00Z', model:'test', reviewStatus:'ai-unreviewed', front:'Prompt', back:'Answer' };
const mcq = { id:'q1', subject:'Anatomy', module:'Upper limb', difficulty:'moderate', generatedAt:'2026-11-19T00:00:00Z', model:'test', reviewStatus:'ai-unreviewed', type:'clinical', question:'Question?', options:['A','B','C','D'], answerIndex:1, explanation:'Why' };
assert(isFlashcard(card));
assert(!isFlashcard({ ...card, back: null }));
assert.deepEqual(plain(readWishlist()), []);
assert(saveWishlist([card]));
assert.deepEqual(plain(readWishlist()), [card]);
assert(saveWishlist([card, card]));
assert.equal(readWishlist().length, 1);
assert(saveWishlist([]));
assert.deepEqual(plain(readWishlist()), []);
assert.deepEqual(plain(readMcqWishlist()), []);
assert(saveMcqWishlist([mcq]));
assert.deepEqual(plain(readMcqWishlist()), [mcq]);
assert(saveMcqWishlist([mcq, mcq]));
assert.equal(readMcqWishlist().length, 1);
assert(saveMcqWishlist([]));
assert.deepEqual(plain(readMcqWishlist()), []);
stored = '{'; assert.deepEqual(plain(readWishlist()), []); assert.deepEqual(plain(readMcqWishlist()), []);
stored = JSON.stringify([null, {}, mcq]); assert.deepEqual(plain(readMcqWishlist()), [mcq]);
stored = JSON.stringify([null, {}, card]); assert.deepEqual(plain(readWishlist()), [card]);
storageRef = { getItem() { throw Error(); }, setItem() { throw Error(); } };
assert.deepEqual(plain(readWishlist()), []); assert.equal(saveWishlist([card]), false);
assert.deepEqual(plain(readMcqWishlist()), []); assert.equal(saveMcqWishlist([mcq]), false);
assert(isQuestion({ ...card, type:'clinical', question:'Question', explanation:'Why', options:['A','B','C','D'], answerIndex:0 }));
assert(!isQuestion({ ...card, type:'clinical', question:'Question', explanation:'Why', options:['A','B','C','D'], answerIndex:4 }));
const grouped = plain(groupPracticeBySubjectAndTopic([
  { ...mcq, id: 'g1', subject: 'Pathology', module: 'Cell Injury' },
  { ...mcq, id: 'g2', subject: 'Anatomy', module: 'Thorax' },
  { ...mcq, id: 'g3', subject: 'Anatomy', module: 'Upper limb' },
  { ...mcq, id: 'g4', subject: 'Anatomy', module: 'Thorax' },
]));
assert.deepEqual(grouped.map(g => [g.subject, g.total, g.topics.map(t => [t.topic, t.items.length])]), [
  ['Anatomy', 3, [['Thorax', 2], ['Upper limb', 1]]],
  ['Pathology', 1, [['Cell Injury', 1]]],
]);
console.log('PASS: all 30 automatic mixes, wishlist persistence/removal/deduplication, subject/topic grouping, invalid and blocked storage, response guards.');
