// Contract tests for the frontend catalog service; Node + TypeScript only.
// After dependencies are installed: npm run test:contract
// Without local dependencies, NODE_PATH="$(npm root -g)" node scripts/test-catalog-contract.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const bundled = require('../src/data/anatomy-plan.json');
const source = fs.readFileSync(path.join(__dirname, '../src/services/catalogApi.ts'), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}});
const exportsObject = {};
let fetchImpl;
const context = {
  exports: exportsObject,
  require(specifier) {
    if (specifier === '../data/anatomy-plan.json') return bundled;
    if (specifier === '../features/auth/authStorage') return { readAuthSession: () => ({ token: '' }) };
    if (specifier === '../lib/apiBase') return { API_PREFIX: '/api', apiUrl: p => p };
    throw Error(`Unexpected import ${specifier}`);
  },
  fetch: (...args) => fetchImpl(...args),
  AbortController,
  Error,
};
vm.runInNewContext(compiled.outputText, context, {filename: 'catalogApi.cjs'});
const {API_PREFIX, validateCatalog, fetchCatalog} = exportsObject;
function copy() { return structuredClone(bundled); }
(async () => {
  let checks = 0;
  function check(value, expected, reason) {assert.equal(value, expected, reason); checks++;}
  check(validateCatalog(bundled), true, 'Original catalog must pass');
  let sample = copy(); sample.units.pop(); check(validateCatalog(sample), false, 'Reject truncated catalog');
  sample = copy(); sample.units[1].id = sample.units[0].id; check(validateCatalog(sample), false, 'Reject duplicate unit IDs');
  sample = copy(); sample.units[0].chapterId = 'missing-chapter'; check(validateCatalog(sample), false, 'Reject broken chapter links');
  sample = copy(); sample.units[0].status = 'medically-approved'; check(validateCatalog(sample), false, 'Never accept unreviewed content as approved');
  sample = copy(); sample.sections[0].chapterIds = ['missing-chapter']; check(validateCatalog(sample), false, 'Reject missing section links');
  let requestedUrl;
  let requestedOptions;
  fetchImpl = async (url, options) => {requestedUrl = url; requestedOptions = options; return {ok:true,json:async()=>copy()};};
  const controller = new AbortController();
  const catalog = await fetchCatalog(controller.signal);
  check(catalog.units.length, bundled.units.length, 'API catalog accepted');
  check(requestedUrl, `${API_PREFIX}/catalog`, 'Use same-origin API path');
  check(requestedOptions?.cache, 'no-store', 'Catalog fetch disables caching');
  check(requestedOptions?.signal, controller.signal, 'Catalog fetch forwards AbortSignal');
  fetchImpl = async () => ({ok:false,status:503});
  await assert.rejects(fetchCatalog(), /503/); checks++;
  fetchImpl = async () => ({ok:true,json:async()=>({sections:[],chapters:[],units:[]})});
  await assert.rejects(fetchCatalog(), /inconsistent syllabus/); checks++;
  console.log(`PASS: ${checks} frontend catalog contract checks`);
})().catch(error => {console.error(error); process.exitCode = 1;});
