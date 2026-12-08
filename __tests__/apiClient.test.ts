import { ApiError, apiRequest, getApiBaseUrl } from '../src/services/apiClient';

describe('apiClient', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('uses VITE_API_URL without trailing slashes and falls back to mock api', () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:5030///');
    expect(getApiBaseUrl()).toBe('http://localhost:5030');

    vi.stubEnv('VITE_API_URL', '');
    expect(getApiBaseUrl()).toBe('http://localhost:5030');
  });

  it('uses same-origin requests in production builds without VITE_API_URL', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_API_URL', '');
    expect(getApiBaseUrl()).toBe('');

    vi.stubEnv('VITE_API_URL', 'https://api.example.test/');
    expect(getApiBaseUrl()).toBe('https://api.example.test');

    vi.stubEnv('VITE_API_URL', 'http://insecure.example.test/');
    expect(getApiBaseUrl()).toBe('');

    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_API_URL', '/');
    expect(getApiBaseUrl()).toBe('');
  });

  it('sends JSON body, Bearer token, and X-Turnstile-Token header and parses JSON response', async () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:8090');
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ uuid: 'u1' }),
    } as Response);

    const result = await apiRequest<{ uuid: string }>('/api/auth/me', {
      method: 'POST',
      body: { email: 'nina@umcg.nl' },
      token: 'jwt-token',
      turnstileToken: 'ts-token',
    });

    expect(result).toEqual({ uuid: 'u1' });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:8090/api/auth/me',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: 'Bearer jwt-token',
          'X-Turnstile-Token': 'ts-token',
        },
        body: JSON.stringify({ email: 'nina@umcg.nl' }),
      }),
    );
  });

  it('returns undefined on 204 No Content', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      text: async () => '',
    } as Response);

    const result = await apiRequest<void>('/api/auth/logout', { method: 'POST', token: 'jwt' });
    expect(result).toBeUndefined();
  });

  it('throws ApiError with RFC 9457 problem details on error status', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      text: async () =>
        JSON.stringify({
          title: 'Unprocessable Entity',
          status: 422,
          detail: 'no company is registered for this email domain',
          errors: [{ message: 'invalid domain', location: 'body.email' }],
        }),
    } as Response);

    await expect(apiRequest('/api/auth/register', { method: 'POST', body: {} })).rejects.toEqual(
      expect.objectContaining<Partial<ApiError>>({
        name: 'ApiError',
        status: 422,
        detail: 'no company is registered for this email domain',
      }),
    );
  });

  it('throws ApiError with status 0 when fetch rejects', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network down'));

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      status: 0,
      message: 'Kan geen verbinding maken met de server.',
    });
  });
});
