import { ApiError, apiRequest, getApiBaseUrl } from '../src/services/apiClient';

describe('apiClient', () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalEnv;
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('uses EXPO_PUBLIC_API_URL without trailing slashes and falls back to test backend', () => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8090///';
    expect(getApiBaseUrl()).toBe('http://localhost:8090');

    delete process.env.EXPO_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe(
      'https://nurse-training-app-env-group1-test.apps.inholland-minor.openshift.eu',
    );
  });

  it('sends JSON body and Bearer token and parses JSON response', async () => {
    process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8090';
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ uuid: 'u1' }),
    } as Response);

    const result = await apiRequest<{ uuid: string }>('/api/auth/me', {
      method: 'POST',
      body: { email: 'nina@umcg.nl' },
      token: 'jwt-token',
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
        },
        body: JSON.stringify({ email: 'nina@umcg.nl' }),
      }),
    );
  });

  it('returns undefined on 204 No Content', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 204,
      text: async () => '',
    } as Response);

    const result = await apiRequest<void>('/api/auth/logout', { method: 'POST', token: 'jwt' });
    expect(result).toBeUndefined();
  });

  it('throws ApiError with RFC 9457 problem details on error status', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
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
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Network down'));

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      status: 0,
      message: 'Kan geen verbinding maken met de server.',
    });
  });
});
