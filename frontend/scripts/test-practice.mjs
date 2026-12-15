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
const { automaticMix, readWishlist, saveWishlist, isQuestion, isFlashcard } = exportsObject;
const plain = v => JSON.parse(JSON.stringify(v));
for (let n = 1; n <= 30; n++) {
  assert.equal(automaticMix(n).image, 0);
  const counts = Object.values(automaticMix(n));
  assert.equal(counts.reduce((a,b) => a+b, 0), n);
  assert(counts.every(v => Number.isInteger(v) && v >= 0));
}
const card = { id:'1', subject:'Anatomy', module:'', difficulty:'easy', generatedAt:'2026-11-19T00:00:00Z', model:'test', reviewStatus:'ai-unreviewed', front:'Prompt', back:'Answer' };
assert(isFlashcard(card));
assert(!isFlashcard({ ...card, back: null }));
assert.deepEqual(plain(readWishlist()), []);
assert(saveWishlist([card]));
assert.deepEqual(plain(readWishlist()), [card]);
assert(saveWishlist([card, card]));
assert.equal(readWishlist().length, 1);
assert(saveWishlist([]));
assert.deepEqual(plain(readWishlist()), []);
stored = '{'; assert.deepEqual(plain(readWishlist()), []);
stored = JSON.stringify([null, {}, card]); assert.deepEqual(plain(readWishlist()), [card]);
storageRef = { getItem() { throw Error(); }, setItem() { throw Error(); } };
assert.deepEqual(plain(readWishlist()), []); assert.equal(saveWishlist([card]), false);
assert(isQuestion({ ...card, type:'clinical', question:'Question', explanation:'Why', options:['A','B','C','D'], answerIndex:0 }));
assert(!isQuestion({ ...card, type:'clinical', question:'Question', explanation:'Why', options:['A','B','C','D'], answerIndex:4 }));
console.log('PASS: all 30 automatic mixes, wishlist persistence/removal/deduplication, invalid and blocked storage, response guards.');
