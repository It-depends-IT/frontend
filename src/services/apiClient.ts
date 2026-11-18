export type ProblemFieldError = {
  message: string;
  location?: string;
};

export type ProblemDetails = {
  title?: string;
  status?: number;
  detail?: string;
  errors?: ProblemFieldError[];
};

export class ApiError extends Error {
  readonly status: number;
  readonly detail?: string;
  readonly errors?: ProblemFieldError[];

  constructor(status: number, message: string, detail?: string, errors?: ProblemFieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.errors = errors;
  }
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
};

const DEFAULT_API_BASE_URL =
  'https://nurse-training-app-env-group1-test.apps.inholland-minor.openshift.eu';
const DEFAULT_TIMEOUT_MS = 15000;

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

function parseJsonSafely(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(0, 'De server reageert niet op tijd. Probeer het opnieuw.');
    }
    throw new ApiError(0, 'Kan geen verbinding maken met de server.');
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  const data = parseJsonSafely(rawText);

  if (!response.ok) {
    const problem = (data && typeof data === 'object' ? data : null) as ProblemDetails | null;
    const message = problem?.detail || problem?.title || `HTTP ${response.status}`;
    throw new ApiError(response.status, message, problem?.detail, problem?.errors);
  }

  if (response.status === 204 || rawText.trim() === '') {
    return undefined as T;
  }

  return data as T;
}
