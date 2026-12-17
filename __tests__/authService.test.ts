import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import {
  AuthUser,
  getCurrentUser,
  getDefaultRouteForUser,
  hasCmsAccess,
  login,
  loginTwoFactor,
  logout,
  mapAuthError,
  register,
  registerAndLogin,
} from '../src/services/authService';
import { TurnstileError } from '../src/services/turnstile';

describe('authService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers a user with trimmed fields and omits empty optional names', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({ uuid: 'u1' });

    await register({
      email: ' nina@umcg.nl ',
      password: 'password123',
      name_first: ' Nina ',
      name_last: '   ',
    });

    expect(spy).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'nina@umcg.nl',
        password: 'password123',
        name_first: 'Nina',
      },
    });
  });

  it('calls register then login in registerAndLogin', async () => {
    const spy = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({ uuid: 'u1' })
      .mockResolvedValueOnce({ two_factor_required: false });

    const result = await registerAndLogin({
      email: 'nina@umcg.nl',
      password: 'password123',
      name_first: 'Nina',
      name_last: 'Bakker',
    });

    expect(result).toEqual({ two_factor_required: false });
    expect(spy).toHaveBeenNthCalledWith(1, '/api/auth/register', expect.any(Object));
    expect(spy).toHaveBeenNthCalledWith(2, '/api/auth/login', {
      method: 'POST',
      body: { email: 'nina@umcg.nl', password: 'password123' },
    });
  });

  it('supports login, 2FA verification, me, and logout endpoints', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({ two_factor_required: true });

    await login({ email: ' sophie@umcg.nl ', password: 'secret' });
    expect(spy).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      body: { email: 'sophie@umcg.nl', password: 'secret' },
    });

    await loginTwoFactor({ challenge_token: 'ch-1', code: ' 123456 ' });
    expect(spy).toHaveBeenCalledWith('/api/auth/login/2fa', {
      method: 'POST',
      body: { challenge_token: 'ch-1', code: '123456' },
    });

    await getCurrentUser();
    expect(spy).toHaveBeenCalledWith('/api/auth/me', {
      method: 'GET',
    });

    await logout();
    expect(spy).toHaveBeenCalledWith('/api/auth/logout', {
      method: 'POST',
    });
  });

  it('forwards fresh turnstile tokens for login, 2FA, and registerAndLogin', async () => {
    const spy = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({ two_factor_required: false })
      .mockResolvedValueOnce({ two_factor_required: false })
      .mockResolvedValueOnce({ uuid: 'u1' })
      .mockResolvedValueOnce({ two_factor_required: false });

    await login({ email: 'admin@demo-hospital.test', password: 'password123' }, 'ts-login');
    expect(spy).toHaveBeenNthCalledWith(1, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@demo-hospital.test', password: 'password123' },
      turnstileToken: 'ts-login',
    });

    await loginTwoFactor({ challenge_token: 'ch-1', code: '123456' }, 'ts-2fa');
    expect(spy).toHaveBeenNthCalledWith(2, '/api/auth/login/2fa', {
      method: 'POST',
      body: { challenge_token: 'ch-1', code: '123456' },
      turnstileToken: 'ts-2fa',
    });

    const getToken = vi.fn().mockResolvedValueOnce('ts-reg-1').mockResolvedValueOnce('ts-reg-2');
    await registerAndLogin({ email: 'nina@umcg.nl', password: 'password123' }, getToken);
    expect(getToken).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(3, '/api/auth/register', {
      method: 'POST',
      body: { email: 'nina@umcg.nl', password: 'password123' },
      turnstileToken: 'ts-reg-1',
    });
    expect(spy).toHaveBeenNthCalledWith(4, '/api/auth/login', {
      method: 'POST',
      body: { email: 'nina@umcg.nl', password: 'password123' },
      turnstileToken: 'ts-reg-2',
    });
  });

  it('maps backend ApiErrors and TurnstileErrors to Dutch messages', () => {
    expect(mapAuthError(new TurnstileError('Beveiligingscontrole mislukt.'), 'login')).toBe(
      'Beveiligingscontrole mislukt.',
    );
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'login')).toBe(
      'De beveiligingscontrole is mislukt. Probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'login')).toBe(
      'De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid'), 'login')).toBe(
      'Onjuist e-mailadres of wachtwoord.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid or expired two-factor challenge'), 'twoFactor')).toBe(
      'De verificatiesessie is verlopen. Log opnieuw in.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid two-factor code'), 'twoFactor')).toBe(
      'Ongeldige verificatiecode. Probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(403, 'email address is not verified'), 'login')).toBe(
      'Je e-mailadres is nog niet bevestigd. Controleer je inbox.',
    );
    expect(mapAuthError(new ApiError(403, 'cross-origin request'), 'login')).toBe(
      'Dit verzoek is geblokkeerd door de beveiligingscontrole. Ververs de pagina en probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(403, 'user is inactive'), 'login')).toBe(
      'Dit account is inactief. Neem contact op met je leidinggevende of beheerder.',
    );
    expect(mapAuthError(new ApiError(409, 'exists'), 'register')).toBe(
      'Er bestaat al een account met dit e-mailadres.',
    );
    expect(mapAuthError(new ApiError(422, 'no company for domain'), 'register')).toBe(
      'Dit e-maildomein is nog niet gekoppeld aan een ziekenhuis of organisatie.',
    );
  });

  it('checks CMS access and default route based on RBAC fields', () => {
    const baseUser: AuthUser = {
      uuid: 'u1',
      name_first: 'Nina',
      name_last: 'Nurse',
      email: 'nurse@demo-hospital.test',
      status: 'ONBOARDING',
      company_uuid: 'c1',
      created: '2026-12-01T10:00:00Z',
      totp_enabled: false,
    };

    expect(hasCmsAccess(null)).toBe(false);
    expect(hasCmsAccess(baseUser)).toBe(false);
    expect(getDefaultRouteForUser(baseUser)).toBe('/menu');

    expect(hasCmsAccess({ ...baseUser, general_admin: true })).toBe(true);
    expect(getDefaultRouteForUser({ ...baseUser, general_admin: true })).toBe('/cms');
    expect(hasCmsAccess({ ...baseUser, company_admin: true })).toBe(true);
    expect(
      hasCmsAccess({
        ...baseUser,
        permissions: [{ resource: 'MODULES', access: 'READ' }],
      }),
    ).toBe(true);
  });
});
