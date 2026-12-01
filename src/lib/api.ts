const TOKEN_KEY = 'mean_mastery_jwt';
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<TResponse = unknown>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
  }
): Promise<TResponse> {
  const token = getAuthToken();
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const response = await fetch(url, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token && !path.includes('/login')) {
      setAuthToken(null);
    }
    const errorMsg =
      (payload as { error?: string })?.error ||
      `Request to ${path} failed with status ${response.status}.`;
    const err = new Error(errorMsg) as Error & {
      code?: string;
      status?: number;
      payload?: unknown;
    };
    err.code = (payload as { code?: string })?.code;
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload as TResponse;
}
