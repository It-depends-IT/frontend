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

  it('calls 2FA, passkey, and session endpoints with proper methods and headers', async () => {
    mockJsonResponse({ secret: 'JBSWY3DPEHPK3PXP', url: 'otpauth://totp/UMCG?secret=JBSWY3DPEHPK3PXP' });
    const setup = await setupTwoFactor('jwt-1');
    expect(setup.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/setup$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-1' }),
      }),
    );

    mockJsonResponse(null, 204);
    await enableTwoFactor('jwt-1', '123456');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/enable$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ code: '123456' }),
      }),
    );

    mockJsonResponse(null, 204);
    await disableTwoFactor('jwt-1', '654321');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/2fa\/disable$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ code: '654321' }),
      }),
    );

    mockJsonResponse(null, 200);
    expect(await listPasskeys('jwt-1')).toEqual([]);

    mockJsonResponse({ challenge_token: 'ch-1', options: { publicKey: { challenge: 'abc' } } });
    await beginPasskeyRegistration('jwt-1', 'secret123', '123456');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkeys\/register\/begin$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ password: 'secret123', code: '123456' }),
      }),
    );

    mockJsonResponse({ uuid: 'pk-1', user_uuid: 'u-1', name: 'Werklaptop', created: '2026-12-09T10:00:00Z', last_used: null });
    const created = await finishPasskeyRegistration('jwt-1', 'ch-1', 'Werklaptop', { id: 'cred-1' });
    expect(created.name).toBe('Werklaptop');

    mockJsonResponse(null, 204);
    await deletePasskey('jwt-1', 'pk-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkeys\/pk-1$/),
      expect.objectContaining({ method: 'DELETE' }),
    );

    mockJsonResponse({ challenge_token: 'ch-login', options: { publicKey: { challenge: 'xyz' } } });
    await beginPasskeyLogin();
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkey\/login$/),
      expect.objectContaining({ method: 'POST' }),
    );

    mockJsonResponse({ two_factor_required: false, token: 'jwt-passkey' });
    await completePasskeyLogin('ch-login', { id: 'cred-1' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/passkey\/complete-login$/),
      expect.objectContaining({ method: 'POST' }),
    );

    mockJsonResponse([]);
    expect(await listSessions('jwt-1')).toEqual([]);

    mockJsonResponse(null, 204);
    await revokeSession('jwt-1', 'sess-2');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/sessions\/sess-2$/),
      expect.objectContaining({ method: 'DELETE' }),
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
});
