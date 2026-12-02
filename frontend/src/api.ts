export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'invalid-response';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: ApiErrorKind,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let token = '';
let refreshing: Promise<boolean> | null = null;

export function setToken(value: string) {
  token = value;
}

async function fetchRefresh(): Promise<boolean> {
  const response = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok)
    throw new ApiError(
      `Session refresh failed (HTTP ${response.status})`,
      'http',
      response.status,
    );
  const result = await readResponse(response);
  const accessToken = result?.data?.access_token;
  if (typeof accessToken !== 'string' || !accessToken)
    throw new ApiError('Invalid session response', 'invalid-response');
  setToken(accessToken);
  return true;
}

export async function refresh(): Promise<boolean> {
  if (!refreshing) {
    const run = async () => {
      try {
        return await fetchRefresh();
      } catch (error) {
        if (error instanceof DOMException && error.name === 'TimeoutError') {
          throw new ApiError('The request timed out. Please try again.', 'timeout');
        }
        if (error instanceof ApiError) throw error;
        throw new ApiError(
          'Unable to reach the server. Check your connection and try again.',
          'network',
        );
      }
    };
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    refreshing = (
      locks ? locks.request('taskforge-refresh-token', { mode: 'exclusive' }, run) : run()
    ).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function readResponse(response: Response): Promise<any> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) return undefined;
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export type ApiOptions = { signal?: AbortSignal; timeoutMs?: number };

export async function api<T = any>(
  path: string,
  method = 'GET',
  body?: unknown,
  retry = true,
  options: ApiOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    options.timeoutMs ?? 20000,
  );
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  try {
    const response = await fetch('/api/v1' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (
      response.status === 401 &&
      retry &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/register')
    ) {
      setToken('');
      const refreshed = await refresh();
      if (refreshed)
        return await api<T>(path, method, body, false, {
          ...options,
          signal: controller.signal,
        });
      setToken('');
      window.dispatchEvent(new Event('session-expired'));
    }
    if (response.status === 204) return undefined as T;
    const result = await readResponse(response);
    if (!response.ok) {
      const message =
        typeof result?.error?.message === 'string'
          ? result.error.message
          : `Request failed (HTTP ${response.status})`;
      throw new ApiError(message, result ? 'http' : 'invalid-response', response.status);
    }
    if (result === undefined)
      throw new ApiError(
        `Server returned an invalid response (HTTP ${response.status})`,
        'invalid-response',
        response.status,
      );
    return result as T;
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (controller.signal.aborted)
      throw new ApiError('The request timed out. Please try again.', 'timeout');
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      'network',
    );
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}
