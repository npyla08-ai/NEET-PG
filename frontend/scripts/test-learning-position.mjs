import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source = readFileSync(new URL('../src/features/learning/learningPosition.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
const records = new Map();
let storageRef = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
const exportsObject = {};
vm.runInNewContext(code, {
  exports: exportsObject,
  require(specifier) {
    if (specifier === '../progress/progressStorage') return { getActiveStudentKey: () => 'guest' };
    throw new Error(`Unexpected import ${specifier}`);
  },
  get localStorage() { return storageRef; },
  JSON,
});
const { readLearningPosition, saveLearningPosition } = exportsObject;
const plain = v => ({ sessionId: v.sessionId, mode: v.mode });
const sessions = ['first', 'second'];
const start = { sessionId: 'first', mode: 'study' };
assert.deepEqual(plain(readLearningPosition('a', sessions)), start);
assert.equal(saveLearningPosition('a', { sessionId: 'second', mode: 'lab' }), true);
assert.deepEqual(plain(readLearningPosition('a', sessions)), { sessionId: 'second', mode: 'lab' });
assert.deepEqual(plain(readLearningPosition('b', sessions)), start);
saveLearningPosition('b', { sessionId: 'second', mode: 'revision' });
saveLearningPosition('a', start);
assert.deepEqual(plain(readLearningPosition('a', sessions)), start);
assert.deepEqual(plain(readLearningPosition('b', sessions)), { sessionId: 'second', mode: 'revision' });
const key = 'pg-notebook:learning-position:v1:guest:a';
for (const invalid of ['{', 'null', 'false', '42', '[]', '{"sessionId":"removed","mode":"unknown"}']) {
  records.set(key, invalid);
  assert.deepEqual(plain(readLearningPosition('a', sessions)), start);
}
records.set(key, JSON.stringify({ sessionId: 'second', mode: 'revision' }));
assert.deepEqual(plain(readLearningPosition('a', ['second', 'first'])), { sessionId: 'second', mode: 'revision' });
assert.deepEqual(plain(readLearningPosition('a', ['first'])), { sessionId: 'first', mode: 'revision' });
storageRef = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
assert.deepEqual(plain(readLearningPosition('a', sessions)), start);
assert.equal(saveLearningPosition('a', start), false);
console.log('PASS: reading position persistence, lesson isolation, restart, corrupt data, session changes and blocked storage.');
