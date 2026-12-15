import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(__dirname, '../src/features/progress/progressStorage.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
});

function createStoreHarness() {
  const store = new Map();
  let activeSession = { hasEntered: false, isGuest: true, user: null, storageMode: 'guest' };
  let fetchHandler = async () => ({ ok: true, headers: new Map([['Content-Type', 'application/json']]), json: async () => ({ study: [], quizzes: [] }) });

  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  const exportsObject = {};
  const context = {
    exports: exportsObject,
    require(specifier) {
      if (specifier === '../auth/authStorage') return { readAuthSession: () => activeSession };
      if (specifier === '../../lib/apiBase') return { apiUrl: (p) => p };
      throw new Error(`Unexpected import ${specifier}`);
    },
    localStorage,
    window: { setTimeout, clearTimeout },
    fetch: (...args) => fetchHandler(...args),
    AbortController,
    Date,
    Math,
    JSON,
    Map,
    Array,
    Object,
    Boolean,
    Number,
    String,
  };
  vm.runInNewContext(compiled.outputText, context, { filename: 'progressStorage.cjs' });

  return {
    mod: exportsObject,
    store,
    setSession(s) {
      activeSession = s;
    },
    setFetch(fn) {
      fetchHandler = fn;
    },
  };
}

function makeJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (h) => (h.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
  };
}

(async () => {
  let checks = 0;

  // 1. Account-isolated pending progress queues
  {
    const h = createStoreHarness();
    const requests = [];
    h.setFetch(async (url, opts) => {
      requests.push({ url, auth: opts?.headers?.Authorization, body: opts?.body ? JSON.parse(opts.body) : null });
      throw new Error('offline');
    });

    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'user-a', email: 'a@example.com', name: 'A', role: 'student', title: 'MBBS' },
      token: 'token-a',
      storageMode: 'sqlite',
    });
    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
      completed: true,
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(h.mod.getPendingSyncQueue('user:user-a').length, 1);

    // Switch to User B and ensure User B never flushes User A's queue
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'user-b', email: 'b@example.com', name: 'B', role: 'student', title: 'MBBS' },
      token: 'token-b',
      storageMode: 'sqlite',
    });
    requests.length = 0;
    h.setFetch(async (url, opts) => {
      requests.push({ url, auth: opts?.headers?.Authorization });
      return makeJsonResponse(200, { studentKey: 'user:user-b', study: [], quizzes: [] });
    });
    await h.mod.fetchAndSyncProgress('user:user-b');
    assert.equal(requests.some((r) => r.auth === 'Bearer token-b' && r.url === '/api/progress/study'), false);
    assert.equal(h.mod.getPendingSyncQueue('user:user-a').length, 1);

    // Cross-account flush call is also ignored when active user differs
    const cross = await h.mod.flushPendingSync('user:user-a');
    assert.equal(cross.flushed, 0);

    // Switch back to User A and verify User A's queue flushes with token-a
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'user-a', email: 'a@example.com', name: 'A', role: 'student', title: 'MBBS' },
      token: 'token-a',
      storageMode: 'sqlite',
    });
    const flushedA = await h.mod.flushPendingSync('user:user-a');
    assert.equal(flushedA.flushed, 1);
    assert.equal(h.mod.getPendingSyncQueue('user:user-a').length, 0);
    checks++;
  }

  // 2. Retry failures (500 retryable vs 400 permanent)
  {
    const h = createStoreHarness();
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'u-retry', email: 'r@example.com', name: 'R', role: 'student', title: 'MBBS' },
      token: 'tok-r',
      storageMode: 'sqlite',
    });
    h.setFetch(async () => makeJsonResponse(500, { error: 'boom' }));
    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(h.mod.getPendingSyncQueue('user:u-retry').length, 1);
    assert.match(h.mod.getLastSyncWarning(), /500/);

    // Permanent 400 should not poison queue indefinitely
    h.setFetch(async () => makeJsonResponse(400, { error: 'bad request' }));
    const res = await h.mod.flushPendingSync('user:u-retry');
    assert.equal(res.remaining, 0);
    assert.match(h.mod.getLastSyncWarning(), /400/);
    checks++;
  }

  // 3. Concurrent in-flight fetchAndSyncProgress vs local write
  {
    const h = createStoreHarness();
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'u-race', email: 'race@example.com', name: 'Race', role: 'student', title: 'MBBS' },
      token: 'tok-race',
      storageMode: 'sqlite',
    });

    let resolveFetch;
    h.setFetch(async (url) => {
      if (url === '/api/progress') {
        return new Promise((res) => {
          resolveFetch = () =>
            res(
              makeJsonResponse(200, {
                studentKey: 'user:u-race',
                study: [
                  {
                    id: 'user:u-race:U-REMOTE:s1',
                    studentKey: 'user:u-race',
                    subject: 'Anatomy',
                    sectionTitle: 'S01',
                    unitId: 'U-REMOTE',
                    unitTitle: 'Remote Unit',
                    sessionId: 's1',
                    sessionTitle: 'S1',
                    completed: true,
                    visits: 1,
                    firstVisitedAt: '2026-01-01T00:00:00Z',
                    lastVisitedAt: '2026-01-01T00:00:00Z',
                    completedAt: '2026-01-01T00:00:00Z',
                  },
                ],
                quizzes: [],
              })
            );
        });
      }
      throw new Error('offline');
    });

    const syncPromise = h.mod.fetchAndSyncProgress('user:u-race');
    await new Promise((r) => setTimeout(r, 5));

    // Mutate locally while fetch is in flight
    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U-LOCAL',
      unitTitle: 'Local In-Flight Unit',
      sessionId: 's1',
      sessionTitle: 'S1',
      completed: true,
    });

    resolveFetch();
    const merged = await syncPromise;
    const ids = new Set(merged.study.map((s) => s.unitId));
    assert.equal(ids.has('U-REMOTE'), true);
    assert.equal(ids.has('U-LOCAL'), true);
    checks++;
  }

  // 4. Completion OR-merge on visit vs explicit completion reset
  {
    const h = createStoreHarness();
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'u-comp', email: 'c@example.com', name: 'C', role: 'student', title: 'MBBS' },
      token: 'tok-c',
      storageMode: 'sqlite',
    });

    const postedPayloads = [];
    h.setFetch(async (url, opts) => {
      if (url === '/api/progress/study') {
        postedPayloads.push(JSON.parse(opts.body));
        return makeJsonResponse(200, { ok: true });
      }
      return makeJsonResponse(200, {
        studentKey: 'user:u-comp',
        study: [
          {
            id: 'user:u-comp:U1:s1',
            studentKey: 'user:u-comp',
            subject: 'Anatomy',
            sectionTitle: '',
            unitId: 'U1',
            unitTitle: 'Unit 1',
            sessionId: 's1',
            sessionTitle: 'S1',
            completed: true,
            visits: 3,
            firstVisitedAt: '2026-01-01T00:00:00Z',
            lastVisitedAt: '2026-01-01T00:00:00Z',
            completedAt: '2026-01-01T00:00:00Z',
          },
        ],
        quizzes: [],
      });
    });

    // Newer plain visit locally, older remote completed=true -> OR keeps completed=true (#19)
    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
    });
    const afterVisitSync = await h.mod.fetchAndSyncProgress('user:u-comp');
    assert.equal(afterVisitSync.study[0].completed, true);

    // Subsequent plain visit sends completed=true (#21)
    postedPayloads.length = 0;
    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(postedPayloads[0].completed, true);

    // Explicit un-complete (completed: false) must NOT be resurrected by older remote completed=true
    const resetRec = h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
      completed: false,
    });
    assert.equal(resetRec.completed, false);
    const afterResetSync = await h.mod.fetchAndSyncProgress('user:u-comp');
    assert.equal(afterResetSync.study[0].completed, false);
    checks++;
  }

  // 5. Clear-progress durability and tombstone
  {
    const h = createStoreHarness();
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'u-clr', email: 'clr@example.com', name: 'Clr', role: 'student', title: 'MBBS' },
      token: 'tok-clr',
      storageMode: 'sqlite',
    });
    h.setFetch(async (url) => {
      if (url === '/api/progress/clear') return makeJsonResponse(500, { error: 'server down' });
      return makeJsonResponse(200, { ok: true });
    });

    h.mod.recordSubtopicStudy({
      subject: 'Anatomy',
      unitId: 'U1',
      unitTitle: 'Unit 1',
      sessionId: 's1',
      sessionTitle: 'S1',
      completed: true,
    });

    // Server error aborts local wipe (#22)
    const failedClear = await h.mod.clearStudentProgress('user:u-clr');
    assert.equal(failedClear, false);
    assert.equal(h.mod.readLocalStudentProgress('user:u-clr').study.length, 1);

    // Server 200 clears local and stale remote items before clearedAt are ignored
    h.setFetch(async (url) => {
      if (url === '/api/progress/clear') return makeJsonResponse(200, { ok: true });
      return makeJsonResponse(200, {
        studentKey: 'user:u-clr',
        study: [
          {
            id: 'user:u-clr:U1:s1',
            studentKey: 'user:u-clr',
            subject: 'Anatomy',
            sectionTitle: '',
            unitId: 'U1',
            unitTitle: 'Unit 1',
            sessionId: 's1',
            sessionTitle: 'S1',
            completed: true,
            visits: 1,
            firstVisitedAt: '2020-01-01T00:00:00Z',
            lastVisitedAt: '2020-01-01T00:00:00Z',
            completedAt: '2020-01-01T00:00:00Z',
          },
        ],
        quizzes: [],
      });
    });
    const okClear = await h.mod.clearStudentProgress('user:u-clr');
    assert.equal(okClear, true);
    const afterClearSync = await h.mod.fetchAndSyncProgress('user:u-clr');
    assert.equal(afterClearSync.study.length, 0);
    checks++;
  }

  // 6. migrateLocalProgressKey timestamp + completion merge + getActiveStudentKey null safety + remote validation
  {
    const h = createStoreHarness();
    assert.equal(h.mod.getActiveStudentKey({ hasEntered: true, isGuest: false, user: { id: '', email: undefined } }), 'guest');

    h.store.set(
      h.mod.STUDENT_PROGRESS_KEY,
      JSON.stringify({
        'user:old@example.com': {
          studentKey: 'user:old@example.com',
          study: [
            {
              id: 's-1',
              studentKey: 'user:old@example.com',
              subject: 'Anatomy',
              sectionTitle: '',
              unitId: 'U1',
              unitTitle: 'U1',
              sessionId: 's1',
              sessionTitle: 'S1',
              completed: true,
              visits: 5,
              firstVisitedAt: '2026-01-01T00:00:00Z',
              lastVisitedAt: '2026-01-01T00:00:00Z',
              completedAt: '2026-01-01T00:00:00Z',
            },
          ],
          quizzes: [],
        },
        'user:new@example.com': {
          studentKey: 'user:new@example.com',
          study: [
            {
              id: 's-1',
              studentKey: 'user:new@example.com',
              subject: 'Anatomy',
              sectionTitle: '',
              unitId: 'U1',
              unitTitle: 'U1',
              sessionId: 's1',
              sessionTitle: 'S1',
              completed: false,
              visits: 2,
              firstVisitedAt: '2026-02-01T00:00:00Z',
              lastVisitedAt: '2026-02-01T00:00:00Z',
              completedAt: '',
            },
          ],
          quizzes: [],
        },
      })
    );
    h.mod.migrateLocalProgressKey('old@example.com', 'new@example.com');
    const migrated = h.mod.readLocalStudentProgress('user:new@example.com');
    assert.equal(migrated.study[0].completed, true);
    assert.equal(migrated.study[0].visits, 5);
    assert.equal(migrated.study[0].lastVisitedAt, '2026-02-01T00:00:00Z');

    // Malformed remote payload (#73)
    h.setSession({
      hasEntered: true,
      isGuest: false,
      user: { id: 'new@example.com', email: 'new@example.com', name: 'N', role: 'student', title: 'MBBS' },
      token: 'tok-n',
      storageMode: 'sqlite',
    });
    h.setFetch(async () => makeJsonResponse(200, { study: 'not-an-array', quizzes: [{ bad: true }] }));
    const safeResult = await h.mod.fetchAndSyncProgress('user:new@example.com');
    assert.equal(safeResult.study.length, 1);
    checks++;
  }

  console.log(`PASS: ${checks} progress storage regression check suites`);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
