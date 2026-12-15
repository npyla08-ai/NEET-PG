export type Kind = 'mcqs' | 'flashcards';
export type Mix = { clinical: number; theoretical: number; image: number };
export type Metadata = { id: string; subject: string; module: string; difficulty: string; generatedAt: string; model: string; reviewStatus: 'ai-unreviewed' };
export type Flashcard = Metadata & { front: string; back: string };
export type Question = Metadata & { type: keyof Mix; question: string; options: string[]; answerIndex: number; explanation: string };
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
export function wishlistKeyForUser(userKey = getActiveStudentKey()): string {
  return `${WISHLIST}:${userKey}`;
}
export function readWishlist(userKey = getActiveStudentKey()): Flashcard[] {
  if (!userKey || userKey === 'guest') return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(wishlistKeyForUser(userKey)) ?? '[]');
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.filter(isFlashcard).filter(card => !seen.has(card.id) && !!seen.add(card.id));
  } catch { return []; }
}
export function saveWishlist(cards: Flashcard[], userKey = getActiveStudentKey()): boolean {
  if (!userKey || userKey === 'guest') return false;
  try { localStorage.setItem(wishlistKeyForUser(userKey), JSON.stringify(cards)); return true; } catch { return false; }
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
