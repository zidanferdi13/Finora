export interface ApiErrorBody {
  code: string;
  message: string;
  details?: { path?: (string | number)[]; message?: string }[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorBody['details'] = [],
  ) {
    super(message);
  }
}

export interface Page<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

// CSRF token lives in memory only (never localStorage); the session itself is an HTTP-only cookie.
let csrfToken: string | null = null;
let onUnauthenticated: (() => void) | null = null;

export const setCsrfToken = (t: string | null): void => {
  csrfToken = t;
};
export const setUnauthenticatedHandler = (fn: (() => void) | null): void => {
  onUnauthenticated = fn;
};

export async function api<T>(method: string, path: string, body?: unknown): Promise<{ data: T; meta: unknown }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const res = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (res.status === 204) return { data: undefined as T, meta: null };

  const json = (await res.json().catch(() => null)) as
    | { success: true; data: T; meta: unknown }
    | { success: false; error: ApiErrorBody }
    | null;
  if (json && json.success) return { data: json.data, meta: json.meta };

  const err = json && !json.success ? json.error : null;
  if (res.status === 401 && path !== '/auth/login') onUnauthenticated?.();
  throw new ApiError(res.status, err?.code ?? 'INTERNAL_ERROR', err?.message ?? 'Terjadi kesalahan', err?.details);
}
