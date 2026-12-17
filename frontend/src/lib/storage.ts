import { readAuthSession } from '../features/auth/authStorage';
import type { Flashcard, Question } from '../features/practice/practice';
import { apiUrl } from './apiBase';

export const BOOKMARK_KEY = 'pg-notebook:bookmarks:v1';
export const RECENT_KEY = 'pg-notebook:recent:v1';
export const THEME_KEY = 'pg-notebook:theme:v1';

export function bookmarkKeyForUser(userKey: string | null): string {
  return userKey ? `${BOOKMARK_KEY}:${userKey}` : `${BOOKMARK_KEY}:guest`;
}

export function recentKeyForUser(userKey: string | null): string {
  return userKey ? `${RECENT_KEY}:${userKey}` : `${RECENT_KEY}:guest`;
}

export function readStoredIds(key: string, allowed: ReadonlySet<string>, limit = Infinity): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === 'string' && allowed.has(id)))].slice(0, limit);
  } catch { return []; }
}

export function saveStoredIds(key: string, ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* storage unavailable */ }
}

export type ThemeMode = 'light' | 'study' | 'dark';

export function readTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'dark' || val === 'study' || val === 'light') return val;
    return 'light';
  } catch {
    return 'light';
  }
}

export interface RemoteUserState {
  studentKey: string;
  bookmarks: string[];
  recent: string[];
  wishlist: Flashcard[];
  mcqWishlist: Question[];
  updatedAt: string;
}

export async function fetchUserState(): Promise<RemoteUserState | null> {
  const session = readAuthSession();
  if (!session.user || !session.token) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(apiUrl('/api/user-state'), {
      headers: { Authorization: `Bearer ${session.token}` },
      signal: controller.signal,
      cache: 'no-store',
    });
    const contentType = response.headers.get('Content-Type') || '';
    if (!response.ok || !contentType.includes('application/json')) return null;
    return (await response.json()) as RemoteUserState;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function saveUserStateRemote(patch: {
  bookmarks?: string[];
  recent?: string[];
  wishlist?: Flashcard[];
  mcqWishlist?: Question[];
}): Promise<void> {
  const session = readAuthSession();
  if (!session.user || !session.token) return;
  try {
    await fetch(apiUrl('/api/user-state'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(patch),
    });
  } catch {
    /* offline; localStorage already updated */
  }
}
