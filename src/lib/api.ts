const TOKEN_KEY = 'mean_mastery_jwt';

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
  const response = await fetch(path, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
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
