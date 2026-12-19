import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const reactUrl = pathToFileURL(require.resolve('react')).href;
const runtimeUrl = pathToFileURL(require.resolve('react/jsx-runtime')).href;

function compile(file, extra = {}) {
  const url = new URL(file, import.meta.url);
  let code = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  for (const [from, to] of Object.entries({ 'react/jsx-runtime': runtimeUrl, react: reactUrl, ...extra })) {
    code = code.replaceAll(`"${from}"`, JSON.stringify(to)).replaceAll(`'${from}'`, JSON.stringify(to));
  }
  return `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
}

const apiBaseUrl = compile('../src/lib/apiBase.ts');
const i18nUrl = compile('../src/features/i18n/translationContext.tsx', { '../../lib/apiBase': apiBaseUrl });
const mod = await import(i18nUrl);

// Verify supported languages match requested set
assert.deepEqual(
  mod.APP_LANGUAGES.map((l) => l.code),
  ['en', 'te', 'hi', 'ta', 'kn', 'ml'],
);

// Verify technical IDs, paths, numbers are excluded while medical text is included
assert.equal(mod.isTranslatableString('ANAT-S01-C01-U02'), false);
assert.equal(mod.isTranslatableString('media/joint_movements/clip.mp4'), false);
assert.equal(mod.isTranslatableString('A', 'pin'), false);
assert.equal(mod.isTranslatableString('12 / 30'), false);
assert.equal(mod.isTranslatableString('Supination and pronation of the forearm'), true);
assert.equal(mod.isTranslatableString('brachial', 'id'), false);
assert.equal(mod.isTranslatableString('Anatomy', 'subject'), true);

// Verify object collection and recursive translation application
const sample = {
  id: 'ANAT-S01-C01-U02',
  title: 'Joint Movements',
  difficulty: 'light',
  targets: [
    { pin: 'A', ask: 'Identify the Pronation movement', options: ['Pronation', 'Supination'] },
  ],
};

const collected = new Set();
mod.collectTranslatableStrings(sample, collected);
assert(collected.has('Joint Movements'));
assert(collected.has('Identify the Pronation movement'));
assert(collected.has('Pronation'));
assert(!collected.has('ANAT-S01-C01-U02'));
assert(!collected.has('light'));
assert(!collected.has('A'));

const lookup = new Map([
  ['Joint Movements', 'కీళ్ళ కదలికలు (Joint Movements)'],
  ['Identify the Pronation movement', 'ప్రొనేషన్ కదలికను గుర్తించండి (Pronation)'],
  ['Pronation', 'ప్రొనేషన్ (Pronation)'],
  ['Supination', 'సుపినేషన్ (Supination)'],
]);

const translated = mod.applyTranslatedStrings(sample, (s) => lookup.get(s) ?? s);
assert.equal(translated.id, 'ANAT-S01-C01-U02');
assert.equal(translated.difficulty, 'light');
assert.equal(translated.title, 'కీళ్ళ కదలికలు (Joint Movements)');
assert.equal(translated.targets[0].pin, 'A');
assert.equal(translated.targets[0].ask, 'ప్రొనేషన్ కదలికను గుర్తించండి (Pronation)');
assert.deepEqual(translated.targets[0].options, ['ప్రొనేషన్ (Pronation)', 'సుపినేషన్ (Supination)']);

console.log('PASS: translation filter rules, string collection, recursive object translation, and canonical key preservation.');
