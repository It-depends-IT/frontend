import { ApiError } from '../src/services/apiClient';
import {
  beginPasskeyLogin,
  beginPasskeyRegistration,
  completePasskeyLogin,
  deletePasskey,
  disableTwoFactor,
  enableTwoFactor,
  finishPasskeyRegistration,
  listPasskeys,
  listSessions,
  mapSecurityError,
  revokeSession,
  setupTwoFactor,
} from '../src/services/accountSecurityService';
import { WebAuthnError } from '../src/utils/webauthn';

const fetchMock = vi.fn();

describe('accountSecurityService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mockJsonResponse(body: unknown, status = 200) {
    fetchMock.mockResolvedValueOnce({
      ok: status >= 200 && status < 300,
      status,
      text: async () => (status === 204 ? '' : JSON.stringify(body)),
    });
  }

  it('calls 2FA, passkey, and session endpoints with cookie credentials', async () => {
    mockJsonResponse({ secret: 'JBSWY3DPEHPK3PXP', url: 'otpauth://totp/UMCG?secret=JBSWY3DPEHPK3PXP' });
    const setup = await setupTwoFactor();
    expect(setup.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/setup$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    );

    mockJsonResponse(null, 204);
    await enableTwoFactor('123456');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/enable$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ code: '123456' }),
      }),
    );

    mockJsonResponse(null, 204);
    await disableTwoFactor('654321');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/disable$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ code: '654321' }),
      }),
    );

    mockJsonResponse(null, 200);
    expect(await listPasskeys('ts-1')).toEqual([]);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkeys$/),
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-Turnstile-Token': 'ts-1' }),
      }),
    );

    mockJsonResponse({ challenge_token: 'ch-1', options: { publicKey: { challenge: 'abc' } } });
    await beginPasskeyRegistration('secret123', '123456', 'ts-2');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkeys\/register\/begin$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-Turnstile-Token': 'ts-2' }),
        body: JSON.stringify({ password: 'secret123', code: '123456' }),
      }),
    );

    mockJsonResponse({ uuid: 'pk-1', user_uuid: 'u-1', name: 'Werklaptop', created_at: '2026-12-09T10:00:00Z', last_used: null });
    const created = await finishPasskeyRegistration('ch-1', 'Werklaptop', { id: 'cred-1' }, 'ts-3');
    expect(created.name).toBe('Werklaptop');

    mockJsonResponse(null, 204);
    await deletePasskey('pk-1', 'ts-4');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkeys\/pk-1$/),
      expect.objectContaining({
        method: 'DELETE',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-Turnstile-Token': 'ts-4' }),
      }),
    );

    mockJsonResponse({ challenge_token: 'ch-login', options: { publicKey: { challenge: 'xyz' } } });
    await beginPasskeyLogin('ts-5');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkey\/login$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-Turnstile-Token': 'ts-5' }),
      }),
    );

    mockJsonResponse({ two_factor_required: false });
    await completePasskeyLogin('ch-login', { id: 'cred-1' }, 'ts-6');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkey\/complete-login$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-Turnstile-Token': 'ts-6' }),
      }),
    );

    mockJsonResponse([]);
    expect(await listSessions()).toEqual([]);

    mockJsonResponse(null, 204);
    await revokeSession('sess-2');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/sessions\/sess-2$/),
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    );
  });

  it('maps API and WebAuthn errors to clear Dutch messages', () => {
    expect(mapSecurityError(new WebAuthnError('Geannuleerd'))).toBe('Geannuleerd');
    expect(mapSecurityError(new ApiError(409, 'cannot disable 2fa while passkeys exist'))).toContain(
      'Verwijder eerst al je passkeys',
    );
    expect(mapSecurityError(new ApiError(409, 'totp must be enabled first'))).toContain(
      'Schakel eerst tweefactorauthenticatie',
    );
    expect(mapSecurityError(new ApiError(401, 'invalid totp code'))).toContain(
      'Ongeldige verificatiecode',
    );
    expect(mapSecurityError(new ApiError(401, 'invalid password'))).toContain(
      'Onjuist wachtwoord',
    );
  });

  it('maps API and WebAuthn errors to clear English messages when language is en', () => {
    expect(
      mapSecurityError(new WebAuthnError('Passkey-verificatie is geannuleerd of verlopen.'), 'en'),
    ).toBe('Passkey verification was cancelled or expired.');
    expect(
      mapSecurityError(new ApiError(409, 'cannot disable 2fa while passkeys exist'), 'en'),
    ).toBe('Remove all your passkeys first before turning off two-factor authentication.');
    expect(mapSecurityError(new ApiError(409, 'totp must be enabled first'), 'en')).toBe(
      'Turn on two-factor authentication (2FA) first to add a passkey.',
    );
    expect(mapSecurityError(new ApiError(401, 'invalid totp code'), 'en')).toBe(
      'This verification code is not valid. Check your authenticator app.',
    );
    expect(mapSecurityError(new ApiError(401, 'invalid password'), 'en')).toBe(
      'Incorrect password. Please try again.',
    );
    expect(mapSecurityError(new ApiError(422, 'invalid'), 'en')).toBe(
      'Check the details you entered (a 2FA code has 6 digits).',
    );
    expect(mapSecurityError(new Error('unexpected'), 'en')).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
