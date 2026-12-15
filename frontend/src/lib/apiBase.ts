export const API_PREFIX = '/api';

/**
 * Resolves a backend `/api/...` path against `VITE_API_BASE_URL` when deployed
 * with a separate Python API server, or falls back to same-origin `/api/...`.
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  let base = '';
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    base = (metaEnv?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  } catch {
    base = '';
  }
  return base ? `${base}${normalized}` : normalized;
}
