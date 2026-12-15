let activeToken: string | null = null;

export function setAuthToken(token: string | null): void {
  activeToken = token;
}

export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errMsg =
      (data as { error?: string } | null)?.error ||
      (res.status >= 500
        ? `Server error (${res.status}). Please try again later.`
        : res.status === 403
          ? 'You do not have permission to perform this action.'
          : 'Request failed. Please verify your inputs.');
    throw new Error(errMsg);
  }

  return data as T;
}
