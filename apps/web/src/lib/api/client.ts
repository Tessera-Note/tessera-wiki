import { apiBase } from '$lib/api/base';
import { ApiError } from '$lib/api/failure';

export { ApiError };

type Options = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
};

export async function request<T>(path: string, options: Options = {}): Promise<T> {
  const call = options.fetcher ?? fetch;
  const method = options.method ?? 'GET';

  const response = await call(`${apiBase()}${path}`, {
    method,
    credentials: 'include',
    signal: options.signal,
    headers: {
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.headers ?? {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const body = (payload ?? {}) as {
      code?: string;
      message?: string;
      params?: Record<string, string | number>;
      detail?: string;
    };
    throw new ApiError(
      response.status,
      body.code ?? 'error.common.unknown',
      body.message ?? body.detail ?? '',
      body.params ?? {}
    );
  }

  return payload as T;
}

export function post<T>(path: string, body?: unknown, options: Options = {}): Promise<T> {
  return request<T>(path, { ...options, method: 'POST', body: body ?? {} });
}

export function get<T>(path: string, options: Options = {}): Promise<T> {
  return request<T>(path, { ...options, method: 'GET' });
}
