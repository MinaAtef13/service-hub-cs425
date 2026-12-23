/**
 * Shared helpers for talking to the API Gateway from any page.
 *
 *  - Client components (CSR):  apiFetch('/tasks')  -> uses the token saved by /login
 *  - Server components (SSR):  serverFetch('/tasks', { auth: true }) -> uses the token cookie
 *  - SSG / ISR pages:          serverFetch('/tasks/public/stats')    -> public endpoints only
 */

export const TOKEN_KEY = 'servicehub_token';

/** Fired in this tab when the user logs in or out, so the header can update. */
export const AUTH_EVENT = 'servicehub-auth';

/** Gateway base URL used in the browser. Same-origin "/api" in production (Vercel rewrites). */
export const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || '/api';

/** Gateway base URL used on the server (needs an absolute URL). */
export function serverGatewayUrl(): string {
  if (process.env.GATEWAY_INTERNAL_URL) return process.env.GATEWAY_INTERNAL_URL;
  if (GATEWAY_URL.startsWith('http')) return GATEWAY_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return host ? `https://${host}/api` : 'http://localhost:3000/api';
}

export function getToken(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(TOKEN_KEY) || '';
}

export function saveToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; path=/; max-age=86400; samesite=lax`;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0`;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

/** Browser-side fetch through the gateway with the saved bearer token. */
export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(`${GATEWAY_URL}${path}`, { ...init, headers });
  if (response.status === 401 && token) {
    // Session timeout: the saved token is no longer valid, so ask for a new login.
    clearToken();
    window.location.assign('/login?expired=1');
  }
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${await response.text()}`);
  return (await response.json()) as T;
}

/** The server's readable message from an error thrown by apiFetch. */
export function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  try {
    const { message } = JSON.parse(text.slice(text.indexOf('{'))) as { message?: string | string[] };
    return Array.isArray(message) ? message.join(', ') : message || text;
  } catch {
    return text;
  }
}

/** Content of a JWT (display only: the services verify the signature themselves). */
function readToken(token: string): { email?: string; role?: string } {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)) as { email?: string; role?: string };
  } catch {
    return {};
  }
}
export const emailFromToken = (token: string): string => readToken(token).email || '';

/** Decides only which links and pages are shown. Every service checks the role again. */
export const roleFromToken = (token: string): string => readToken(token).role || '';
export const isStaff = (role: string) => role === 'admin' || role === 'content_manager';

/** One currency for the whole site. The services use the variable CURRENCY, which must have the same value. */
const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || 'USD';
const format = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, useGrouping: false });
export const money = (cents: number) => format.format(cents / 100);

/** Full address of a picture that a service delivers. */
export const pictureUrl = (path: string) => `${GATEWAY_URL}${path}`;

/** One page of a longer list, as every service returns it. */
export type Page<T> = { items: T[]; total: number; page: number; pages: number };

/** Reads a chosen file as a data URL, the form in which pictures are uploaded. */
export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

/** URL for an EventSource (SSE) connection; the token travels as ?access_token=. */
export function sseUrl(path: string): string {
  const sep = path.includes('?') ? '&' : '?';
  return `${GATEWAY_URL}${path}${sep}access_token=${encodeURIComponent(getToken())}`;
}

/**
 * Server-side fetch through the gateway. Returns null instead of throwing, so a
 * service that is not deployed yet never breaks the build of the whole site.
 * With auth: true the token cookie is forwarded (makes the page dynamic / SSR).
 */
export async function serverFetch<T = unknown>(
  path: string,
  options: { auth?: boolean; revalidate?: number | false; cache?: RequestCache } = {},
): Promise<T | null> {
  const headers: Record<string, string> = {};
  if (options.auth) {
    const { cookies } = await import('next/headers');
    const token = (await cookies()).get(TOKEN_KEY)?.value;
    if (token) headers.Authorization = `Bearer ${decodeURIComponent(token)}`;
  }
  try {
    const response = await fetch(`${serverGatewayUrl()}${path}`, {
      headers,
      cache: options.cache,
      next: options.revalidate === undefined ? undefined : { revalidate: options.revalidate },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
