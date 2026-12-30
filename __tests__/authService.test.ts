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
  requestPasswordReset,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from '../src/services/authService';
import { TurnstileError } from '../src/services/turnstile';

describe('authService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers a user with trimmed fields, omits empty optional names, and excludes password', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({ uuid: 'u1' });

    await register(
      {
        email: ' nina@umcg.nl ',
        name_first: ' Nina ',
        name_last: '   ',
        password: 'should-not-be-sent',
      } as Parameters<typeof register>[0],
      'ts-reg',
    );

    expect(spy).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'nina@umcg.nl',
        name_first: 'Nina',
      },
      turnstileToken: 'ts-reg',
    });
  });

  it('calls verifyEmail and resendVerificationEmail with exact OpenAPI payloads and turnstile tokens', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue(undefined);

    await verifyEmail(
      {
        token: ' verify-tok-1 ',
        password: 'sterkWachtwoord123',
        password_confirmation: 'sterkWachtwoord123',
      },
      'ts-verify',
    );
    expect(spy).toHaveBeenNthCalledWith(1, '/api/auth/email/verify', {
      method: 'POST',
      body: {
        token: 'verify-tok-1',
        password: 'sterkWachtwoord123',
        password_confirmation: 'sterkWachtwoord123',
      },
      turnstileToken: 'ts-verify',
    });

    await resendVerificationEmail(' nina@umcg.nl ', 'ts-resend');
    expect(spy).toHaveBeenNthCalledWith(2, '/api/auth/email/resend', {
      method: 'POST',
      body: { email: 'nina@umcg.nl' },
      turnstileToken: 'ts-resend',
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

  it('forwards fresh turnstile tokens for login, 2FA, and register', async () => {
    const spy = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({ two_factor_required: false })
      .mockResolvedValueOnce({ two_factor_required: false })
      .mockResolvedValueOnce({ uuid: 'u1' });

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

    await register({ email: 'nina@umcg.nl' }, 'ts-reg');
    expect(spy).toHaveBeenNthCalledWith(3, '/api/auth/register', {
      method: 'POST',
      body: { email: 'nina@umcg.nl' },
      turnstileToken: 'ts-reg',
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
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'forgotPassword')).toBe(
      'De beveiligingscontrole is mislukt. Probeer het opnieuw.',
    );
    expect(
      mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'forgotPassword'),
    ).toBe('De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.');
    expect(mapAuthError(new ApiError(403, 'cross-origin request'), 'forgotPassword')).toBe(
      'Dit verzoek is geblokkeerd door de beveiligingscontrole. Ververs de pagina en probeer het opnieuw.',
    );
    expect(mapAuthError(new TurnstileError('Beveiligingscontrole mislukt.'), 'forgotPassword')).toBe(
      'Beveiligingscontrole mislukt.',
    );
    expect(mapAuthError(new ApiError(500, 'server error'), 'forgotPassword')).toBe(
      'Er is iets misgegaan. Probeer het later opnieuw.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid or expired token'), 'resetPassword')).toBe(
      'Deze herstellink is ongeldig of verlopen. Vraag een nieuwe herstellink aan.',
    );
    expect(mapAuthError(new ApiError(422, 'password mismatch'), 'resetPassword')).toBe(
      'Controleer je nieuwe wachtwoord en bevestiging.',
    );
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'resetPassword')).toBe(
      'De beveiligingscontrole is mislukt. Probeer het opnieuw.',
    );
    expect(
      mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'resetPassword'),
    ).toBe('De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.');
    expect(mapAuthError(new ApiError(401, 'invalid or expired token'), 'verifyEmail')).toBe(
      'Deze bevestigingslink is ongeldig of verlopen. Vraag een nieuwe bevestigingsmail aan.',
    );
    expect(mapAuthError(new ApiError(403, 'user is inactive'), 'verifyEmail')).toBe(
      'Dit account is inactief. Neem contact op met je leidinggevende of beheerder.',
    );
    expect(mapAuthError(new ApiError(422, 'password mismatch'), 'verifyEmail')).toBe(
      'Controleer je gekozen wachtwoord en bevestiging.',
    );
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'verifyEmail')).toBe(
      'De beveiligingscontrole is mislukt. Probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'verifyEmail')).toBe(
      'De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.',
    );
    expect(
      mapAuthError(new TurnstileError('Beveiligingscontrole mislukt.'), 'resendVerification'),
    ).toBe('Beveiligingscontrole mislukt.');
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'resendVerification')).toBe(
      'De beveiligingscontrole is mislukt. Probeer het opnieuw.',
    );
    expect(
      mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'resendVerification'),
    ).toBe('De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.');
    expect(mapAuthError(new ApiError(403, 'cross-origin request'), 'resendVerification')).toBe(
      'Dit verzoek is geblokkeerd door de beveiligingscontrole. Ververs de pagina en probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(422, 'invalid email'), 'resendVerification')).toBe(
      'Controleer de ingevulde gegevens.',
    );
    expect(mapAuthError(new ApiError(500, 'server error'), 'resendVerification')).toBe(
      'Er is iets misgegaan. Probeer het later opnieuw.',
    );
  });

  it('maps backend ApiErrors and TurnstileErrors to calm English messages when language is en', () => {
    expect(
      mapAuthError(
        new TurnstileError('De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.'),
        'login',
        'en',
      ),
    ).toBe('The security check has not loaded yet. Please try again.');
    expect(
      mapAuthError(new ApiError(0, 'Kan geen verbinding maken met de server.'), 'login', 'en'),
    ).toBe('Cannot connect to the server.');
    expect(mapAuthError(new ApiError(400, 'invalid turnstile token'), 'login', 'en')).toBe(
      'The security check did not succeed. Please try again.',
    );
    expect(
      mapAuthError(new ApiError(503, 'turnstile verification unavailable'), 'login', 'en'),
    ).toBe('The security check is temporarily unavailable. Please try again later.');
    expect(mapAuthError(new ApiError(401, 'invalid'), 'login', 'en')).toBe(
      'Incorrect email address or password.',
    );
    expect(
      mapAuthError(new ApiError(401, 'invalid or expired two-factor challenge'), 'twoFactor', 'en'),
    ).toBe('The verification session has expired. Please sign in again.');
    expect(mapAuthError(new ApiError(401, 'invalid two-factor code'), 'twoFactor', 'en')).toBe(
      'This verification code is not valid. Please try again.',
    );
    expect(mapAuthError(new ApiError(403, 'email address is not verified'), 'login', 'en')).toBe(
      'Your email address has not been confirmed yet. Check your inbox.',
    );
    expect(mapAuthError(new ApiError(403, 'user is inactive'), 'login', 'en')).toBe(
      'This account is inactive. Contact your supervisor or administrator.',
    );
    expect(mapAuthError(new ApiError(409, 'exists'), 'register', 'en')).toBe(
      'An account with this email address already exists.',
    );
    expect(mapAuthError(new ApiError(422, 'no company for domain'), 'register', 'en')).toBe(
      'This email domain is not yet linked to a hospital or organization.',
    );
    expect(mapAuthError(new ApiError(401, 'expired'), 'resetPassword', 'en')).toBe(
      'This reset link is not valid or has expired. Request a new reset link.',
    );
    expect(mapAuthError(new ApiError(401, 'expired'), 'verifyEmail', 'en')).toBe(
      'This confirmation link is not valid or has expired. Request a new confirmation email.',
    );
    expect(mapAuthError(new ApiError(500, 'server error'), 'login', 'en')).toBe(
      'Something went wrong. Please try again later.',
    );
  });

  it('calls password forgot and reset endpoints with exact OpenAPI payloads and turnstile tokens', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue(undefined);

    await requestPasswordReset(' emma@umcg.nl ', 'ts-forgot');
    expect(spy).toHaveBeenNthCalledWith(1, '/api/auth/password/forgot', {
      method: 'POST',
      body: { email: 'emma@umcg.nl' },
      turnstileToken: 'ts-forgot',
    });

    await resetPassword(
      {
        token: ' reset-tok-1 ',
        password: 'nieuwWachtwoord123',
        password_confirmation: 'nieuwWachtwoord123',
      },
      'ts-reset',
    );
    expect(spy).toHaveBeenNthCalledWith(2, '/api/auth/password/reset', {
      method: 'POST',
      body: {
        token: 'reset-tok-1',
        password: 'nieuwWachtwoord123',
        password_confirmation: 'nieuwWachtwoord123',
      },
      turnstileToken: 'ts-reset',
    });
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
