import { saveReviewerProfile } from '../review/medicalValidationStorage';
import { migrateLocalProgressKey } from '../progress/progressStorage';
import { apiUrl } from '../../lib/apiBase';

export const AUTH_SESSION_KEY = 'pg-notebook:auth-session:v1';
export const LOCAL_USERS_KEY = 'pg-notebook:local-users:v1';

export type UserRole = 'student' | 'faculty';
export type AuthStorageMode = 'sqlite' | 'browser' | 'guest';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string;
  specialty?: string;
}

export interface AuthSession {
  hasEntered: boolean;
  isGuest: boolean;
  user: AuthUser | null;
  token?: string;
  storageMode: AuthStorageMode;
}

type LocalStoredUser = AuthUser & {
  passwordHash: string;
  passwordSalt?: string;
  createdAt: string;
};

const DEFAULT_SESSION: AuthSession = {
  hasEntered: false,
  isGuest: false,
  user: null,
  storageMode: 'guest',
};

function syncDoctorCredentials(user: AuthUser | null): void {
  if (user && user.role === 'faculty') {
    saveReviewerProfile({
      name: user.name,
      title: user.title || 'MD / MS (Medical Reviewer)',
    });
  }
}

export function readAuthSession(): AuthSession {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return DEFAULT_SESSION;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    const user =
      parsed.user &&
      typeof parsed.user === 'object' &&
      typeof parsed.user.email === 'string' &&
      typeof parsed.user.name === 'string' &&
      (parsed.user.role === 'student' || parsed.user.role === 'faculty')
        ? parsed.user
        : null;
    return {
      hasEntered: Boolean(parsed.hasEntered),
      isGuest: Boolean(parsed.isGuest),
      user,
      token: typeof parsed.token === 'string' ? parsed.token : undefined,
      storageMode: parsed.storageMode === 'sqlite' || parsed.storageMode === 'browser' ? parsed.storageMode : 'guest',
    };
  } catch {
    return DEFAULT_SESSION;
  }
}

export function saveAuthSession(session: AuthSession): void {
  try {
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable */
  }
  syncDoctorCredentials(session.user);
}

export function enterAsGuest(): AuthSession {
  const session: AuthSession = {
    hasEntered: true,
    isGuest: true,
    user: null,
    storageMode: 'guest',
  };
  saveAuthSession(session);
  return session;
}

export async function signOutAuth(): Promise<AuthSession> {
  const current = readAuthSession();
  if (current.token && current.storageMode === 'sqlite') {
    try {
      await fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${current.token}`,
        },
        body: JSON.stringify({ token: current.token }),
      });
    } catch {
      /* backend offline */
    }
  }
  const next: AuthSession = {
    hasEntered: false,
    isGuest: false,
    user: null,
    storageMode: 'guest',
  };
  saveAuthSession(next);
  return next;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const LOCAL_PBKDF2_ITERATIONS = 100_000;

async function hashLocalPassword(password: string, existingSaltHex?: string): Promise<{ hash: string; salt: string }> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure Web Crypto API is required for browser-local password authentication.');
  }
  const saltBytes = existingSaltHex ? hexToBytes(existingSaltHex) : crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes.buffer as ArrayBuffer, iterations: LOCAL_PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const hashHex = bytesToHex(new Uint8Array(derived));
  return { hash: `pbkdf2$${LOCAL_PBKDF2_ITERATIONS}$${salt}$${hashHex}`, salt };
}

async function verifyLocalPassword(password: string, storedHash: string, legacySalt: string): Promise<{ valid: boolean; needsUpgrade: boolean }> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return { valid: false, needsUpgrade: false };
  }
  if (storedHash.startsWith('pbkdf2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return { valid: false, needsUpgrade: false };
    const iterations = Number(parts[1]);
    const saltHex = parts[2];
    const expectedHex = parts[3];
    if (!Number.isFinite(iterations) || iterations < 10_000 || !saltHex || !expectedHex) {
      return { valid: false, needsUpgrade: false };
    }
    const saltBytes = hexToBytes(saltHex);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    const candidateHex = bytesToHex(new Uint8Array(derived));
    return { valid: constantTimeEqual(candidateHex, expectedHex), needsUpgrade: iterations < LOCAL_PBKDF2_ITERATIONS };
  }
  // Legacy SHA-256 verification path (auto-upgraded to PBKDF2 on sign-in)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${legacySalt}:${password}`));
  const legacyHex = bytesToHex(new Uint8Array(digest));
  return { valid: constantTimeEqual(legacyHex, storedHash), needsUpgrade: true };
}

function readLocalUsers(): LocalStoredUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalStoredUser[]): void {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    /* storage unavailable */
  }
}

async function saveLocalAccountRecord(user: AuthUser, password: string): Promise<void> {
  const email = user.email.trim().toLowerCase();
  const { hash, salt } = await hashLocalPassword(password);
  const users = readLocalUsers().filter((u) => u.email.toLowerCase() !== email);
  users.push({
    ...user,
    email,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: new Date().toISOString(),
  });
  saveLocalUsers(users);
}

async function postAuthApi(
  endpoint: '/api/auth/register' | '/api/auth/login',
  payload: Record<string, string>
): Promise<{ ok: true; user: AuthUser; token: string } | { ok: false; unreachable: boolean; error: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(apiUrl(endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const contentType = response.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, unreachable: true, error: 'Backend API unavailable.' };
    }
    const body = (await response.json()) as { user?: AuthUser; token?: string; error?: string };
    if (!response.ok) {
      return { ok: false, unreachable: false, error: body.error || `Request failed (${response.status})` };
    }
    if (!body.user || !body.token) {
      return { ok: false, unreachable: true, error: 'Unexpected auth server response.' };
    }
    return { ok: true, user: body.user, token: body.token };
  } catch {
    return { ok: false, unreachable: true, error: 'Backend API unavailable.' };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function registerAccount(params: {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  title: string;
  specialty?: string;
}): Promise<AuthSession> {
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();
  const title =
    params.title.trim() ||
    (params.role === 'faculty' ? 'MD / MS (Medical Reviewer)' : 'NEET-PG Aspirant');
  const specialty = (params.specialty || '').trim();

  if (!email || !email.includes('@') || !email.split('@')[1]?.includes('.')) {
    throw new Error('Please enter a valid email address.');
  }
  if (name.length < 2) {
    throw new Error('Please enter your full name.');
  }
  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const apiResult = await postAuthApi('/api/auth/register', {
    email,
    password: params.password,
    name,
    role: params.role,
    title,
    specialty,
  });

  if (apiResult.ok) {
    const prevLocal = readLocalUsers().find((u) => u.email.toLowerCase() === email);
    if (prevLocal?.id && prevLocal.id !== apiResult.user.id) {
      migrateLocalProgressKey(prevLocal.id, apiResult.user.id);
    }
    // Do not persist password hashes for backend-authenticated accounts in browser storage.
    saveLocalUsers(readLocalUsers().filter((u) => u.email.toLowerCase() !== email));
    const session: AuthSession = {
      hasEntered: true,
      isGuest: false,
      user: apiResult.user,
      token: apiResult.token,
      storageMode: 'sqlite',
    };
    saveAuthSession(session);
    return session;
  }

  if (!apiResult.unreachable) {
    throw new Error(apiResult.error);
  }

  // Fallback to browser-local registration when backend is offline (e.g., static Vercel deployment)
  const existing = readLocalUsers();
  if (existing.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists in this browser. Please sign in instead.');
  }

  const newUser: AuthUser = {
    id: `local-${Date.now()}`,
    email,
    name,
    role: params.role,
    title,
    specialty,
  };
  await saveLocalAccountRecord(newUser, params.password);
  const session: AuthSession = {
    hasEntered: true,
    isGuest: false,
    user: newUser,
    storageMode: 'browser',
  };
  saveAuthSession(session);
  return session;
}

export async function signInAccount(params: {
  email: string;
  password: string;
  role: UserRole;
}): Promise<AuthSession> {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!params.password) {
    throw new Error('Please enter your password.');
  }

  const apiResult = await postAuthApi('/api/auth/login', {
    email,
    password: params.password,
    role: params.role,
  });

  if (apiResult.ok) {
    const prevLocal = readLocalUsers().find((u) => u.email.toLowerCase() === email);
    if (prevLocal?.id && prevLocal.id !== apiResult.user.id) {
      migrateLocalProgressKey(prevLocal.id, apiResult.user.id);
    }
    // Do not persist password hashes for backend-authenticated accounts in browser storage.
    saveLocalUsers(readLocalUsers().filter((u) => u.email.toLowerCase() !== email));
    const session: AuthSession = {
      hasEntered: true,
      isGuest: false,
      user: apiResult.user,
      token: apiResult.token,
      storageMode: 'sqlite',
    };
    saveAuthSession(session);
    return session;
  }

  if (!apiResult.unreachable) {
    throw new Error(apiResult.error);
  }

  // Fallback to browser-local sign-in when backend is offline
  const users = readLocalUsers();
  const match = users.find((u) => u.email.toLowerCase() === email);
  if (!match) {
    throw new Error('Invalid email or password.');
  }
  const verified = await verifyLocalPassword(params.password, match.passwordHash, match.passwordSalt || email);
  if (!verified.valid) {
    throw new Error('Invalid email or password.');
  }
  if (verified.needsUpgrade) {
    await saveLocalAccountRecord(match, params.password);
  }
  if (match.role !== params.role) {
    const label = match.role === 'faculty' ? 'Medical Reviewer / Faculty' : 'Student';
    throw new Error(`This email is registered as ${label}. Please switch tabs to sign in.`);
  }

  const user: AuthUser = {
    id: match.id,
    email: match.email,
    name: match.name,
    role: match.role,
    title: match.title,
    specialty: match.specialty,
  };
  const session: AuthSession = {
    hasEntered: true,
    isGuest: false,
    user,
    storageMode: 'browser',
  };
  saveAuthSession(session);
  return session;
}

export async function updateAccountCredentials(params: {
  name?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<AuthSession> {
  const current = readAuthSession();
  if (!current.user) {
    throw new Error('Please sign in to update account details.');
  }

  const nextName = params.name !== undefined ? params.name.trim() : current.user.name;
  const nextEmail = params.email !== undefined ? params.email.trim().toLowerCase() : current.user.email.toLowerCase();
  const oldEmail = current.user.email.toLowerCase();

  if (nextName.length < 2) {
    throw new Error('User name must be at least 2 characters.');
  }
  if (!nextEmail || !nextEmail.includes('@') || !nextEmail.split('@')[1]?.includes('.')) {
    throw new Error('Please enter a valid email address.');
  }
  if (params.newPassword !== undefined && params.newPassword !== '') {
    if (!params.currentPassword) {
      throw new Error('Please enter your current password.');
    }
    if (params.newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
  }

  if (current.storageMode === 'sqlite' && current.token) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(apiUrl('/api/auth/update'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${current.token}`,
        },
        body: JSON.stringify({
          name: params.name !== undefined ? nextName : undefined,
          email: params.email !== undefined ? nextEmail : undefined,
          currentPassword: params.currentPassword,
          newPassword: params.newPassword,
        }),
        signal: controller.signal,
      });
      const contentType = response.headers.get('Content-Type') || '';
      if (contentType.includes('application/json')) {
        const body = (await response.json()) as { user?: AuthUser; error?: string };
        if (!response.ok) {
          throw new Error(body.error || `Failed to update account (${response.status}).`);
        }
        if (body.user) {
          const users = readLocalUsers();
          const idx = users.findIndex((u) => u.email.toLowerCase() === oldEmail);
          if (idx >= 0) {
            // Do not keep redundant password hashes for server-backed accounts.
            saveLocalUsers(users.filter((u) => u.email.toLowerCase() !== oldEmail));
          }
          if (oldEmail !== body.user.email.toLowerCase()) {
            migrateLocalProgressKey(oldEmail, body.user.email);
          }
          const updatedSession: AuthSession = {
            ...current,
            user: body.user,
          };
          saveAuthSession(updatedSession);
          return updatedSession;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      // Fall through to browser-local update when backend server is unreachable
    } finally {
      window.clearTimeout(timer);
    }
  }

  // Browser-local account update
  const users = readLocalUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === oldEmail);
  if (nextEmail !== oldEmail && users.some((u, i) => i !== idx && u.email.toLowerCase() === nextEmail)) {
    throw new Error('An account with this email already exists in this browser.');
  }

  let nextHash = idx >= 0 ? users[idx].passwordHash : '';
  let nextSalt = idx >= 0 ? users[idx].passwordSalt || oldEmail : '';

  if (params.newPassword) {
    if (idx >= 0) {
      const check = await verifyLocalPassword(
        params.currentPassword || '',
        users[idx].passwordHash,
        users[idx].passwordSalt || oldEmail
      );
      if (!check.valid) {
        throw new Error('Current password is incorrect.');
      }
    }
    const hashed = await hashLocalPassword(params.newPassword);
    nextSalt = hashed.salt;
    nextHash = hashed.hash;
  }

  const updatedUser: AuthUser = {
    ...current.user,
    name: nextName,
    email: nextEmail,
  };

  if (idx >= 0) {
    users[idx] = {
      ...users[idx],
      ...updatedUser,
      passwordHash: nextHash,
      passwordSalt: nextSalt,
    };
  } else if (params.newPassword) {
    users.push({
      ...updatedUser,
      passwordHash: nextHash,
      passwordSalt: nextSalt,
      createdAt: new Date().toISOString(),
    });
  }
  saveLocalUsers(users);

  if (oldEmail !== nextEmail) {
    migrateLocalProgressKey(oldEmail, nextEmail);
  }

  const nextSession: AuthSession = {
    ...current,
    user: updatedUser,
  };
  saveAuthSession(nextSession);
  return nextSession;
}
