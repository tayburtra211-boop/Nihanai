// Resolves backend API URLs for both full-stack web hosting (relative "/api/...")
// and standalone Capacitor Android APKs (set VITE_API_BASE_URL to your HTTPS server).
const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
const normalizedBase = rawBase.trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return normalizedBase ? `${normalizedBase}${normalizedPath}` : normalizedPath;
}

export function isExternalApiConfigured(): boolean {
  return Boolean(normalizedBase);
}
