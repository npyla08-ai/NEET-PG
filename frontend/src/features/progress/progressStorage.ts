import { readAuthSession } from '../auth/authStorage';
import { apiUrl } from '../../lib/apiBase';

export const STUDENT_PROGRESS_KEY = 'pg-notebook:student-progress:v1';
export const PENDING_SYNC_KEY = 'pg-notebook:progress-pending:v1';
export const CLEARED_AT_KEY = 'pg-notebook:progress-cleared-at:v1';
export const DEFAULT_SUBJECT = 'Anatomy';

const MAX_PENDING_PER_ACCOUNT = 100;
const MAX_RETRY_ATTEMPTS = 8;

export interface StudyProgressRecord {
  id: string;
  studentKey: string;
  subject: string;
  sectionTitle: string;
  unitId: string;
  unitTitle: string;
  sessionId: string;
  sessionTitle: string;
  completed: boolean;
  visits: number;
  firstVisitedAt: string;
  lastVisitedAt: string;
  completedAt: string;
  completionUpdatedAt?: string;
}

export interface QuizAttemptRecord {
  id: string;
  studentKey: string;
  subject: string;
  subtopic: string;
  unitId: string;
  difficulty: string;
  totalQuestions: number;
  answeredQuestions: number;
  correctAnswers: number;
  percentage: number;
  source: string;
  startedAt: string;
  updatedAt: string;
}

export interface StudentProgressData {
  studentKey: string;
  study: StudyProgressRecord[];
  quizzes: QuizAttemptRecord[];
}

export interface PendingSyncItem {
  id: string;
  studentKey: string;
  endpoint: '/api/progress/study' | '/api/progress/quiz' | '/api/progress/attempt' | '/api/progress/clear';
  payload: unknown;
  queuedAt: string;
  attempts: number;
}

export interface SubtopicBreakdown {
  subtopic: string;
  unitId?: string;
  studyStatus: 'completed' | 'studied' | 'not-started';
  sessionsCompleted: number;
  sessionsStudied: number;
  quizAttempts: QuizAttemptRecord[];
  latestScore: number | null;
  bestScore: number | null;
  averageScore: number | null;
  improvementDelta: number | null;
  lastActivityAt: string;
}

export interface SubjectBreakdown {
  subject: string;
  subtopicsCompleted: number;
  subtopicsStudied: number;
  quizCount: number;
  totalAnswered: number;
  totalCorrect: number;
  averageScore: number | null;
  latestScore: number | null;
  bestScore: number | null;
  improvementDelta: number | null;
  subtopics: SubtopicBreakdown[];
}

let lastSyncWarning = '';

export function getLastSyncWarning(): string {
  return lastSyncWarning;
}

export function clearSyncWarning(): void {
  lastSyncWarning = '';
}

export function getActiveStudentKey(session = readAuthSession()): string {
  if (session.user) {
    const id = typeof session.user.id === 'string' ? session.user.id.trim() : '';
    const email = typeof session.user.email === 'string' ? session.user.email.trim().toLowerCase() : '';
    const identity = id || email;
    return identity ? `user:${identity}` : 'guest';
  }
  return 'guest';
}

function getLegacyEmailKey(session = readAuthSession()): string | null {
  const email = typeof session.user?.email === 'string' ? session.user.email.trim().toLowerCase() : '';
  if (!email) return null;
  const legacy = `user:${email}`;
  const current = getActiveStudentKey(session);
  return legacy !== current ? legacy : null;
}

function readJsonMap<T>(storageKey: string): Record<string, T> {
  const out: Record<string, T> = Object.create(null);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
    for (const [k, v] of Object.entries(parsed as Record<string, T>)) {
      if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return out;
  }
}

function readClearedAt(studentKey: string): string {
  const map = readJsonMap<string>(CLEARED_AT_KEY);
  return typeof map[studentKey] === 'string' ? map[studentKey] : '';
}

function writeClearedAt(studentKey: string, iso: string): void {
  try {
    const map = readJsonMap<string>(CLEARED_AT_KEY);
    map[studentKey] = iso;
    localStorage.setItem(CLEARED_AT_KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable */
  }
}

function readAllPendingQueues(): Record<string, PendingSyncItem[]> {
  const out: Record<string, PendingSyncItem[]> = Object.create(null);
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as unknown;
    // Safely migrate legacy global arrays only if each item has an explicit studentKey
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === 'object' && typeof (item as PendingSyncItem).studentKey === 'string') {
          const sk = (item as PendingSyncItem).studentKey;
          if (!out[sk]) out[sk] = [];
          out[sk].push(item as PendingSyncItem);
        }
      }
      return out;
    }
    if (!parsed || typeof parsed !== 'object') return out;
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && Array.isArray(v)) {
        out[k] = v.filter(
          (item): item is PendingSyncItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            (item as PendingSyncItem).studentKey === k &&
            typeof (item as PendingSyncItem).endpoint === 'string'
        );
      }
    }
    return out;
  } catch {
    return out;
  }
}

export function getPendingSyncQueue(studentKey = getActiveStudentKey()): PendingSyncItem[] {
  const queues = readAllPendingQueues();
  return Array.isArray(queues[studentKey]) ? queues[studentKey] : [];
}

function savePendingQueueForStudent(studentKey: string, items: PendingSyncItem[]): void {
  try {
    const queues = readAllPendingQueues();
    if (items.length === 0) {
      delete queues[studentKey];
    } else {
      queues[studentKey] = items.slice(-MAX_PENDING_PER_ACCOUNT);
    }
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(queues));
  } catch {
    /* storage unavailable */
  }
}

function enqueuePendingSync(
  studentKey: string,
  endpoint: PendingSyncItem['endpoint'],
  payload: unknown
): void {
  if (!studentKey || studentKey === 'guest') return;
  const current = getPendingSyncQueue(studentKey);
  const item: PendingSyncItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    studentKey,
    endpoint,
    payload,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  };
  if (endpoint === '/api/progress/clear') {
    savePendingQueueForStudent(studentKey, [item]);
    return;
  }
  savePendingQueueForStudent(studentKey, [...current, item]);
}

function readAllBuckets(): Record<string, StudentProgressData> {
  return readJsonMap<StudentProgressData>(STUDENT_PROGRESS_KEY);
}

function normalizeBucket(studentKey: string, bucket: StudentProgressData | undefined): StudentProgressData {
  if (!bucket || typeof bucket !== 'object') {
    return { studentKey, study: [], quizzes: [] };
  }
  return {
    studentKey,
    study: Array.isArray(bucket.study) ? bucket.study.filter(isStudyRecord) : [],
    quizzes: Array.isArray(bucket.quizzes) ? bucket.quizzes.filter(isQuizRecord) : [],
  };
}

function updateStudentBucket(
  studentKey: string,
  updater: (current: StudentProgressData) => StudentProgressData
): StudentProgressData {
  const all = readAllBuckets();
  const latest = normalizeBucket(studentKey, all[studentKey]);
  const next = updater(latest);
  all[studentKey] = next;
  try {
    localStorage.setItem(STUDENT_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
  return next;
}

function isStudyRecord(v: unknown): v is StudyProgressRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<StudyProgressRecord>;
  return (
    typeof r.id === 'string' &&
    typeof r.unitId === 'string' &&
    typeof r.unitTitle === 'string' &&
    typeof r.sessionId === 'string' &&
    typeof r.lastVisitedAt === 'string'
  );
}

function isQuizRecord(v: unknown): v is QuizAttemptRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<QuizAttemptRecord>;
  return (
    typeof r.id === 'string' &&
    typeof r.subject === 'string' &&
    typeof r.subtopic === 'string' &&
    typeof r.startedAt === 'string' &&
    typeof r.updatedAt === 'string'
  );
}

function mergeStudyLists(
  base: StudyProgressRecord[],
  incoming: StudyProgressRecord[],
  targetKey?: string
): StudyProgressRecord[] {
  const map = new Map<string, StudyProgressRecord>();
  for (const raw of [...base, ...incoming]) {
    const item: StudyProgressRecord = {
      ...raw,
      studentKey: targetKey ?? raw.studentKey,
      subject: typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : DEFAULT_SUBJECT,
      completed: Boolean(raw.completed),
      completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : '',
      completionUpdatedAt:
        typeof raw.completionUpdatedAt === 'string'
          ? raw.completionUpdatedAt
          : raw.completed && raw.completedAt
            ? raw.completedAt
            : '',
      firstVisitedAt:
        typeof raw.firstVisitedAt === 'string' && raw.firstVisitedAt ? raw.firstVisitedAt : raw.lastVisitedAt,
      visits: typeof raw.visits === 'number' && Number.isFinite(raw.visits) ? raw.visits : 1,
    };
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      continue;
    }

    const existingCompTs = existing.completionUpdatedAt || '';
    const itemCompTs = item.completionUpdatedAt || '';
    let mergedCompleted: boolean;
    let mergedCompletedAt: string;
    let mergedCompletionUpdatedAt: string;

    if (existingCompTs && itemCompTs) {
      if (itemCompTs >= existingCompTs) {
        mergedCompleted = item.completed;
        mergedCompletedAt = item.completed ? item.completedAt || existing.completedAt : '';
        mergedCompletionUpdatedAt = itemCompTs;
      } else {
        mergedCompleted = existing.completed;
        mergedCompletedAt = existing.completed ? existing.completedAt || item.completedAt : '';
        mergedCompletionUpdatedAt = existingCompTs;
      }
    } else if (existingCompTs && !item.completed && existingCompTs >= item.lastVisitedAt) {
      mergedCompleted = existing.completed;
      mergedCompletedAt = existing.completed ? existing.completedAt : '';
      mergedCompletionUpdatedAt = existingCompTs;
    } else if (itemCompTs && !existing.completed && itemCompTs >= existing.lastVisitedAt) {
      mergedCompleted = item.completed;
      mergedCompletedAt = item.completed ? item.completedAt : '';
      mergedCompletionUpdatedAt = itemCompTs;
    } else {
      mergedCompleted = Boolean(existing.completed || item.completed);
      mergedCompletedAt = mergedCompleted ? existing.completedAt || item.completedAt || '' : '';
      mergedCompletionUpdatedAt = existingCompTs || itemCompTs;
    }

    const mergedVisits = Math.max(existing.visits ?? 0, item.visits ?? 0);
    const mergedFirstVisited =
      existing.firstVisitedAt && item.firstVisitedAt
        ? existing.firstVisitedAt <= item.firstVisitedAt
          ? existing.firstVisitedAt
          : item.firstVisitedAt
        : existing.firstVisitedAt || item.firstVisitedAt;

    if (item.lastVisitedAt >= existing.lastVisitedAt) {
      map.set(item.id, {
        ...item,
        completed: mergedCompleted,
        completedAt: mergedCompletedAt,
        completionUpdatedAt: mergedCompletionUpdatedAt,
        firstVisitedAt: mergedFirstVisited,
        visits: mergedVisits,
      });
    } else {
      existing.completed = mergedCompleted;
      existing.completedAt = mergedCompletedAt;
      existing.completionUpdatedAt = mergedCompletionUpdatedAt;
      existing.firstVisitedAt = mergedFirstVisited;
      existing.visits = mergedVisits;
    }
  }
  return Array.from(map.values()).sort((a, b) => b.lastVisitedAt.localeCompare(a.lastVisitedAt));
}

function mergeQuizLists(
  base: QuizAttemptRecord[],
  incoming: QuizAttemptRecord[],
  targetKey?: string
): QuizAttemptRecord[] {
  const map = new Map<string, QuizAttemptRecord>();
  for (const raw of [...base, ...incoming]) {
    const item: QuizAttemptRecord = {
      ...raw,
      studentKey: targetKey ?? raw.studentKey,
      subject: typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : DEFAULT_SUBJECT,
    };
    const existing = map.get(item.id);
    if (!existing || item.updatedAt >= existing.updatedAt) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export function migrateLocalProgressKey(oldEmailOrKey: string, newIdOrEmail: string): void {
  const srcKey = oldEmailOrKey.startsWith('user:') ? oldEmailOrKey : `user:${oldEmailOrKey.trim().toLowerCase()}`;
  const dstKey = newIdOrEmail.startsWith('user:') ? newIdOrEmail : `user:${newIdOrEmail.trim().toLowerCase()}`;
  if (!oldEmailOrKey.trim() || !newIdOrEmail.trim() || srcKey === dstKey) return;
  try {
    const all = readAllBuckets();
    const srcBucket = all[srcKey];
    if (srcBucket) {
      const dstBucket = normalizeBucket(dstKey, all[dstKey]);
      all[dstKey] = {
        studentKey: dstKey,
        study: mergeStudyLists(dstBucket.study, Array.isArray(srcBucket.study) ? srcBucket.study.filter(isStudyRecord) : [], dstKey),
        quizzes: mergeQuizLists(dstBucket.quizzes, Array.isArray(srcBucket.quizzes) ? srcBucket.quizzes.filter(isQuizRecord) : [], dstKey),
      };
      delete all[srcKey];
      localStorage.setItem(STUDENT_PROGRESS_KEY, JSON.stringify(all));
    }

    const queues = readAllPendingQueues();
    if (queues[srcKey]?.length) {
      const moved = queues[srcKey].map((q) => ({ ...q, studentKey: dstKey }));
      queues[dstKey] = [...(queues[dstKey] || []), ...moved].slice(-MAX_PENDING_PER_ACCOUNT);
      delete queues[srcKey];
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(queues));
    }

    const srcCleared = readClearedAt(srcKey);
    const dstCleared = readClearedAt(dstKey);
    if (srcCleared && (!dstCleared || srcCleared > dstCleared)) {
      writeClearedAt(dstKey, srcCleared);
    }
  } catch {
    /* storage unavailable */
  }
}

export function readLocalStudentProgress(studentKey = getActiveStudentKey()): StudentProgressData {
  const session = readAuthSession();
  const legacyKey = getLegacyEmailKey(session);
  if (legacyKey && studentKey === getActiveStudentKey(session)) {
    const allBefore = readAllBuckets();
    if (allBefore[legacyKey]) {
      migrateLocalProgressKey(session.user!.email, studentKey);
    }
  }
  const all = readAllBuckets();
  return normalizeBucket(studentKey, all[studentKey]);
}

type SyncSendResult =
  | { kind: 'ok' }
  | { kind: 'offline' }
  | { kind: 'retryable'; status: number }
  | { kind: 'permanent'; status: number };

async function sendSyncRequest(
  endpoint: PendingSyncItem['endpoint'],
  payload: unknown,
  expectedStudentKey: string
): Promise<SyncSendResult> {
  const session = readAuthSession();
  if (!session.user || !session.token || getActiveStudentKey(session) !== expectedStudentKey) {
    return { kind: 'offline' };
  }
  try {
    const response = await fetch(apiUrl(endpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(payload),
    });
    const contentType = response.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return { kind: 'offline' };
    }
    if (response.ok) {
      return { kind: 'ok' };
    }
    if (response.status === 401 || response.status === 429 || response.status >= 500) {
      return { kind: 'retryable', status: response.status };
    }
    return { kind: 'permanent', status: response.status };
  } catch {
    return { kind: 'offline' };
  }
}

export async function flushPendingSync(targetKey = getActiveStudentKey()): Promise<{ flushed: number; remaining: number }> {
  const session = readAuthSession();
  if (!session.user || !session.token || getActiveStudentKey(session) !== targetKey) {
    return { flushed: 0, remaining: getPendingSyncQueue(targetKey).length };
  }
  const pending = getPendingSyncQueue(targetKey);
  if (!pending.length) {
    return { flushed: 0, remaining: 0 };
  }
  let flushed = 0;
  const remaining: PendingSyncItem[] = [];
  for (let i = 0; i < pending.length; i++) {
    const item = pending[i];
    if (item.studentKey !== targetKey) {
      continue;
    }
    const res = await sendSyncRequest(item.endpoint, item.payload, targetKey);
    if (res.kind === 'ok') {
      flushed += 1;
      lastSyncWarning = '';
      continue;
    }
    if (res.kind === 'permanent') {
      lastSyncWarning = `Some offline progress could not be synced (HTTP ${res.status}).`;
      continue;
    }
    if (res.kind === 'offline') {
      remaining.push(...pending.slice(i));
      break;
    }
    const nextAttempts = item.attempts + 1;
    if (nextAttempts >= MAX_RETRY_ATTEMPTS) {
      lastSyncWarning = `Progress sync failed after ${MAX_RETRY_ATTEMPTS} attempts (HTTP ${res.status}).`;
      continue;
    }
    lastSyncWarning = `Progress sync deferred (HTTP ${res.status}); will retry automatically.`;
    remaining.push({ ...item, attempts: nextAttempts }, ...pending.slice(i + 1));
    break;
  }
  savePendingQueueForStudent(targetKey, remaining);
  return { flushed, remaining: remaining.length };
}

async function postProgressSync(
  studentKey: string,
  endpoint: PendingSyncItem['endpoint'],
  payload: unknown
): Promise<boolean> {
  const res = await sendSyncRequest(endpoint, payload, studentKey);
  if (res.kind === 'ok') {
    lastSyncWarning = '';
    return true;
  }
  if (res.kind === 'offline' || res.kind === 'retryable') {
    if (res.kind === 'retryable') {
      lastSyncWarning = `Progress sync deferred (HTTP ${res.status}); queued locally.`;
    }
    enqueuePendingSync(studentKey, endpoint, payload);
  } else {
    lastSyncWarning = `Progress sync rejected by server (HTTP ${res.status}).`;
  }
  return false;
}

export async function fetchAndSyncProgress(studentKey = getActiveStudentKey()): Promise<StudentProgressData> {
  const local = readLocalStudentProgress(studentKey);
  const session = readAuthSession();
  if (!session.user || !session.token || getActiveStudentKey(session) !== studentKey) {
    return local;
  }

  // Flush this account's pending queue before pulling so remote state reflects local offline changes.
  await flushPendingSync(studentKey);

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(apiUrl('/api/progress'), {
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    const contentType = response.headers.get('Content-Type') || '';
    if (!response.ok || !contentType.includes('application/json')) {
      return readLocalStudentProgress(studentKey);
    }
    const remoteRaw = (await response.json()) as Partial<StudentProgressData>;
    const rawStudy = Array.isArray(remoteRaw?.study) ? remoteRaw.study.filter(isStudyRecord) : [];
    const rawQuizzes = Array.isArray(remoteRaw?.quizzes) ? remoteRaw.quizzes.filter(isQuizRecord) : [];

    // Re-read clearedAt and latest local bucket inside atomic updater after async fetch completes.
    return updateStudentBucket(studentKey, (latestLocal) => {
      const clearedAt = readClearedAt(studentKey);
      const remoteStudy = rawStudy.filter((item) => !clearedAt || item.lastVisitedAt > clearedAt);
      const remoteQuizzes = rawQuizzes.filter((q) => !clearedAt || q.updatedAt > clearedAt);
      return {
        studentKey,
        study: mergeStudyLists(latestLocal.study, remoteStudy, studentKey),
        quizzes: mergeQuizLists(latestLocal.quizzes, remoteQuizzes, studentKey),
      };
    });
  } catch {
    return readLocalStudentProgress(studentKey);
  } finally {
    window.clearTimeout(timer);
  }
}

export function recordSubtopicStudy(params: {
  subject: string;
  sectionTitle?: string;
  unitId: string;
  unitTitle: string;
  sessionId: string;
  sessionTitle: string;
  completed?: boolean;
}): StudyProgressRecord {
  const studentKey = getActiveStudentKey();
  const now = new Date().toISOString();
  const id = `${studentKey}:${params.unitId}:${params.sessionId}`;

  let savedRecord!: StudyProgressRecord;
  updateStudentBucket(studentKey, (data) => {
    const existingIndex = data.study.findIndex((s) => s.id === id);
    const existing = existingIndex >= 0 ? data.study[existingIndex] : undefined;

    let completed = existing?.completed ?? false;
    let completedAt = existing?.completedAt ?? '';
    let completionUpdatedAt = existing?.completionUpdatedAt ?? '';

    if (params.completed === true) {
      completed = true;
      completedAt = existing?.completedAt || now;
      completionUpdatedAt = now;
    } else if (params.completed === false) {
      completed = false;
      completedAt = '';
      completionUpdatedAt = now;
    }

    savedRecord = {
      id,
      studentKey,
      subject: params.subject || DEFAULT_SUBJECT,
      sectionTitle: params.sectionTitle || '',
      unitId: params.unitId,
      unitTitle: params.unitTitle,
      sessionId: params.sessionId,
      sessionTitle: params.sessionTitle,
      completed,
      visits: (existing?.visits ?? 0) + 1,
      firstVisitedAt: existing?.firstVisitedAt || now,
      lastVisitedAt: now,
      completedAt,
      completionUpdatedAt,
    };

    const nextStudy = [...data.study];
    if (existingIndex >= 0) {
      nextStudy[existingIndex] = savedRecord;
    } else {
      nextStudy.unshift(savedRecord);
    }
    return { ...data, study: nextStudy };
  });

  const syncPayload: Record<string, unknown> = {
    studentKey,
    subject: savedRecord.subject,
    sectionTitle: savedRecord.sectionTitle,
    unitId: savedRecord.unitId,
    unitTitle: savedRecord.unitTitle,
    sessionId: savedRecord.sessionId,
    sessionTitle: savedRecord.sessionTitle,
  };
  if (params.completed !== undefined || savedRecord.completed || savedRecord.completionUpdatedAt) {
    syncPayload.completed = savedRecord.completed;
    syncPayload.completedAt = savedRecord.completedAt;
  }

  void postProgressSync(studentKey, '/api/progress/study', syncPayload);
  return savedRecord;
}

export function upsertQuizAttempt(params: {
  id: string;
  subject: string;
  subtopic: string;
  unitId?: string;
  difficulty: string;
  totalQuestions: number;
  answeredQuestions: number;
  correctAnswers: number;
  source: string;
  startedAt: string;
}): QuizAttemptRecord {
  const studentKey = getActiveStudentKey();
  const now = new Date().toISOString();
  const answered = Math.max(0, params.answeredQuestions);
  const correct = Math.max(0, Math.min(answered, params.correctAnswers));
  const percentage = answered > 0 ? Math.round((correct / answered) * 1000) / 10 : 0;

  const record: QuizAttemptRecord = {
    id: params.id,
    studentKey,
    subject: params.subject || DEFAULT_SUBJECT,
    subtopic: params.subtopic.trim() || 'General',
    unitId: params.unitId || '',
    difficulty: params.difficulty || 'moderate',
    totalQuestions: Math.max(1, params.totalQuestions),
    answeredQuestions: answered,
    correctAnswers: correct,
    percentage,
    source: params.source || 'bank',
    startedAt: params.startedAt,
    updatedAt: now,
  };

  updateStudentBucket(studentKey, (data) => {
    const nextQuizzes = [...data.quizzes];
    const idx = nextQuizzes.findIndex((q) => q.id === params.id);
    if (idx >= 0) {
      nextQuizzes[idx] = record;
    } else {
      nextQuizzes.push(record);
    }
    return { ...data, quizzes: nextQuizzes };
  });

  void postProgressSync(studentKey, '/api/progress/quiz', record);
  return record;
}

export function recordQuestionAttempt(params: {
  questionId: string;
  quizAttemptId?: string;
  subject: string;
  topic: string;
  difficulty: string;
  selectedIndex: number;
  correct: boolean;
}): void {
  const studentKey = getActiveStudentKey();
  if (!studentKey || studentKey === 'guest' || !params.questionId) return;
  const id = `${studentKey}:${params.questionId}:${params.quizAttemptId || Date.now()}`;
  void postProgressSync(studentKey, '/api/progress/attempt', {
    id,
    userId: studentKey,
    questionId: params.questionId,
    quizAttemptId: params.quizAttemptId || '',
    subject: params.subject,
    topic: params.topic,
    difficulty: params.difficulty,
    selectedIndex: params.selectedIndex,
    correct: params.correct,
  });
}

export async function clearStudentProgress(studentKey = getActiveStudentKey()): Promise<boolean> {
  const session = readAuthSession();
  const clearTime = new Date().toISOString();
  if (session.storageMode === 'sqlite' && session.token && getActiveStudentKey(session) === studentKey) {
    const res = await sendSyncRequest('/api/progress/clear', { studentKey }, studentKey);
    if (res.kind === 'permanent' || res.kind === 'retryable') {
      lastSyncWarning = `Could not clear server progress (HTTP ${res.status}). Local records were kept.`;
      return false;
    }
    if (res.kind === 'offline') {
      enqueuePendingSync(studentKey, '/api/progress/clear', { studentKey });
    } else {
      savePendingQueueForStudent(studentKey, []);
    }
  } else {
    savePendingQueueForStudent(studentKey, []);
  }
  lastSyncWarning = '';
  writeClearedAt(studentKey, clearTime);
  updateStudentBucket(studentKey, () => ({ studentKey, study: [], quizzes: [] }));
  return true;
}

export function buildSubjectBreakdown(data: StudentProgressData): SubjectBreakdown[] {
  const subjectsMap = new Map<
    string,
    {
      studyItems: StudyProgressRecord[];
      quizItems: QuizAttemptRecord[];
    }
  >();

  const ensureSubject = (subj: string) => {
    const key = (typeof subj === 'string' ? subj.trim() : '') || DEFAULT_SUBJECT;
    if (!subjectsMap.has(key)) {
      subjectsMap.set(key, { studyItems: [], quizItems: [] });
    }
    return subjectsMap.get(key)!;
  };

  for (const s of data.study) {
    ensureSubject(s.subject).studyItems.push(s);
  }
  for (const q of data.quizzes) {
    ensureSubject(q.subject).quizItems.push(q);
  }

  const subjects: SubjectBreakdown[] = [];

  for (const [subject, bucket] of subjectsMap.entries()) {
    const subtopicMap = new Map<
      string,
      {
        subtopic: string;
        unitId?: string;
        study: StudyProgressRecord[];
        quizzes: QuizAttemptRecord[];
      }
    >();

    const ensureSubtopic = (name: string, unitId?: string) => {
      const normalized = name.trim() || 'General';
      const mapKey = normalized.toLowerCase();
      if (!subtopicMap.has(mapKey)) {
        subtopicMap.set(mapKey, { subtopic: normalized, unitId, study: [], quizzes: [] });
      } else if (unitId && !subtopicMap.get(mapKey)!.unitId) {
        subtopicMap.get(mapKey)!.unitId = unitId;
      }
      return subtopicMap.get(mapKey)!;
    };

    for (const st of bucket.studyItems) {
      ensureSubtopic(st.unitTitle, st.unitId).study.push(st);
    }
    for (const qz of bucket.quizItems) {
      ensureSubtopic(qz.subtopic, qz.unitId || undefined).quizzes.push(qz);
    }

    const subtopics: SubtopicBreakdown[] = [];
    for (const entry of subtopicMap.values()) {
      const sessionsCompleted = entry.study.filter((x) => x.completed).length;
      const sessionsStudied = entry.study.length;
      const studyStatus: SubtopicBreakdown['studyStatus'] =
        sessionsCompleted > 0 ? 'completed' : sessionsStudied > 0 ? 'studied' : 'not-started';

      const orderedQuizzes = [...entry.quizzes].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
      const answeredQuizzes = orderedQuizzes.filter((q) => q.answeredQuestions > 0);
      const scores = answeredQuizzes.map((q) => q.percentage);
      const latestScore = scores.length > 0 ? scores[scores.length - 1] : null;
      const bestScore = scores.length > 0 ? Math.max(...scores) : null;
      const averageScore =
        scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
      const improvementDelta =
        scores.length >= 2 ? Math.round((scores[scores.length - 1] - scores[0]) * 10) / 10 : null;

      const dates = [
        ...entry.study.map((s) => s.lastVisitedAt),
        ...orderedQuizzes.map((q) => q.updatedAt),
      ].sort();
      const lastActivityAt = dates[dates.length - 1] || '';

      subtopics.push({
        subtopic: entry.subtopic,
        unitId: entry.unitId,
        studyStatus,
        sessionsCompleted,
        sessionsStudied,
        quizAttempts: orderedQuizzes,
        latestScore,
        bestScore,
        averageScore,
        improvementDelta,
        lastActivityAt,
      });
    }

    subtopics.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));

    const answeredAll = [...bucket.quizItems]
      .filter((q) => q.answeredQuestions > 0)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    const totalAnswered = answeredAll.reduce((acc, q) => acc + q.answeredQuestions, 0);
    const totalCorrect = answeredAll.reduce((acc, q) => acc + q.correctAnswers, 0);
    const scoresAll = answeredAll.map((q) => q.percentage);

    subjects.push({
      subject,
      subtopicsCompleted: subtopics.filter((st) => st.studyStatus === 'completed').length,
      subtopicsStudied: subtopics.filter((st) => st.studyStatus !== 'not-started').length,
      quizCount: answeredAll.length,
      totalAnswered,
      totalCorrect,
      averageScore: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 1000) / 10 : null,
      latestScore: scoresAll.length > 0 ? scoresAll[scoresAll.length - 1] : null,
      bestScore: scoresAll.length > 0 ? Math.max(...scoresAll) : null,
      improvementDelta:
        scoresAll.length >= 2 ? Math.round((scoresAll[scoresAll.length - 1] - scoresAll[0]) * 10) / 10 : null,
      subtopics,
    });
  }

  subjects.sort((a, b) => b.quizCount + b.subtopicsStudied - (a.quizCount + a.subtopicsStudied));
  return subjects;
}
