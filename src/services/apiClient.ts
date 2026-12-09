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
  turnstileToken?: string;
  timeoutMs?: number;
};

const DEV_API_BASE_URL = 'http://localhost:5030';
const DEFAULT_TIMEOUT_MS = 15000;

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL?.trim();
  if (configured) {
    const normalized = configured.replace(/\/+$/, '');
    if (import.meta.env.PROD && /^http:\/\//i.test(normalized)) {
      return '';
    }
    return normalized;
  }
  return import.meta.env.PROD ? '' : DEV_API_BASE_URL;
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
  const {
    method = 'GET',
    body,
    token,
    turnstileToken,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  // Spec 23: omit Content-Type for FormData so the browser sets the multipart boundary automatically
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (turnstileToken) {
    headers['X-Turnstile-Token'] = turnstileToken;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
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
