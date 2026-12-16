/**
 * Resolves a file inside `frontend/public/` against Vite's `BASE_URL` so assets
 * work both at root `/` locally and under `/NEET-PG/` on subpath deployments.
 */
export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  let base = '/';
  try {
    const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
    if (env?.BASE_URL) {
      base = env.BASE_URL;
    }
  } catch {
    base = '/';
  }
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}
