export type Kind = 'mcqs' | 'flashcards';
export type Mix = { clinical: number; theoretical: number; image: number };
export type Metadata = { id: string; subject: string; module: string; difficulty: string; generatedAt: string; model: string; reviewStatus: 'ai-unreviewed' };
export type Flashcard = Metadata & { front: string; back: string };
export type Question = Metadata & { type: keyof Mix; question: string; options: string[]; answerIndex: number; explanation: string };
export type TopicGroup<T extends Metadata> = { topic: string; items: T[] };
export type SubjectGroup<T extends Metadata> = { subject: string; total: number; topics: TopicGroup<T>[] };

export function normalizeSubjectLabel(subject: string): string {
  return subject.trim() || 'General';
}

export function normalizeTopicLabel(moduleName: string): string {
  return moduleName.trim() || 'General Topic';
}

/**
 * Groups saved MCQs or Flashcards cleanly into Subject -> Topic buckets so students
 * can revise each subject and topic separately instead of mixing them.
 */
export function groupPracticeBySubjectAndTopic<T extends Metadata>(items: T[]): SubjectGroup<T>[] {
  const subjectMap = new Map<string, Map<string, T[]>>();
  for (const item of items) {
    const subj = normalizeSubjectLabel(item.subject);
    const topic = normalizeTopicLabel(item.module);
    let topicMap = subjectMap.get(subj);
    if (!topicMap) {
      topicMap = new Map<string, T[]>();
      subjectMap.set(subj, topicMap);
    }
    const list = topicMap.get(topic);
    if (list) list.push(item);
    else topicMap.set(topic, [item]);
  }
  return Array.from(subjectMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([subject, topicMap]) => {
      const topics = Array.from(topicMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([topic, topicItems]) => ({ topic, items: topicItems }));
      const total = topics.reduce((sum, t) => sum + t.items.length, 0);
      return { subject, total, topics };
    });
}
export function automaticMix(count: number): Mix {
  const theoretical = Math.floor(count / 2);
  return { clinical: count - theoretical, theoretical, image: 0 };
}
function metadata(value: unknown): value is Metadata {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return ['id', 'subject', 'module', 'difficulty', 'generatedAt', 'model'].every(k => typeof v[k] === 'string') && v.reviewStatus === 'ai-unreviewed';
}
export function isFlashcard(value: unknown): value is Flashcard {
  if (!metadata(value)) return false;
  const v = value as Flashcard;
  return typeof v.front === 'string' && !!v.front.trim() && typeof v.back === 'string' && !!v.back.trim();
}
export function isQuestion(value: unknown): value is Question {
  if (!metadata(value)) return false;
  const v = value as Question;
  return ['clinical', 'theoretical'].includes(v.type) && typeof v.question === 'string' && typeof v.explanation === 'string'
    && Array.isArray(v.options) && v.options.length === 4 && v.options.every(o => typeof o === 'string') && Number.isInteger(v.answerIndex) && v.answerIndex >= 0 && v.answerIndex < 4;
}
import { getActiveStudentKey } from '../progress/progressStorage';
import { apiUrl } from '../../lib/apiBase';

const WISHLIST = 'pg-notebook:flashcard-wishlist:v1';
const MCQ_WISHLIST = 'pg-notebook:mcq-wishlist:v1';

function keyForUser(prefix: string, userKey: string): string {
  return `${prefix}:${userKey}`;
}

function readSavedItems<T extends Metadata>(
  storageKey: string,
  guard: (value: unknown) => value is T,
  userKey: string
): T[] {
  if (!userKey || userKey === 'guest') return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyForUser(storageKey, userKey)) ?? '[]');
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.filter(guard).filter(item => !seen.has(item.id) && !!seen.add(item.id));
  } catch { return []; }
}

function saveSavedItems<T>(storageKey: string, items: T[], userKey: string): boolean {
  if (!userKey || userKey === 'guest') return false;
  try { localStorage.setItem(keyForUser(storageKey, userKey), JSON.stringify(items)); return true; } catch { return false; }
}

export function wishlistKeyForUser(userKey = getActiveStudentKey()): string {
  return keyForUser(WISHLIST, userKey);
}
export function readWishlist(userKey = getActiveStudentKey()): Flashcard[] {
  return readSavedItems(WISHLIST, isFlashcard, userKey);
}
export function saveWishlist(cards: Flashcard[], userKey = getActiveStudentKey()): boolean {
  return saveSavedItems(WISHLIST, cards, userKey);
}
export function mcqWishlistKeyForUser(userKey = getActiveStudentKey()): string {
  return keyForUser(MCQ_WISHLIST, userKey);
}
export function readMcqWishlist(userKey = getActiveStudentKey()): Question[] {
  return readSavedItems(MCQ_WISHLIST, isQuestion, userKey);
}
export function saveMcqWishlist(questions: Question[], userKey = getActiveStudentKey()): boolean {
  return saveSavedItems(MCQ_WISHLIST, questions, userKey);
}
export async function apiJson(path: string, options?: RequestInit) {
  let response: Response;
  try { response = await fetch(apiUrl(path), options); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error('Cannot reach the backend. Start the Python server and try again.');
  }
  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend API is unavailable on this deployment. Configure VITE_API_BASE_URL or start the Python server.');
  }
  let body;
  try { body = await response.json(); } catch { throw new Error('The backend is unavailable. Start the Python server and try again.'); }
  if (!response.ok) throw new Error(body.error || 'Generation failed. Please try again.');
  return body;
}
