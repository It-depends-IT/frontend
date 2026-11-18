import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import {
  getCurrentUser,
  login,
  loginTwoFactor,
  logout,
  mapAuthError,
  register,
  registerAndLogin,
} from '../src/services/authService';

describe('authService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('registers a user with trimmed fields and omits empty optional names', async () => {
    const spy = jest.spyOn(apiClient, 'apiRequest').mockResolvedValue({ uuid: 'u1' });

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
    const spy = jest
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({ uuid: 'u1' })
      .mockResolvedValueOnce({ two_factor_required: false, token: 'jwt-1' });

    const result = await registerAndLogin({
      email: 'nina@umcg.nl',
      password: 'password123',
      name_first: 'Nina',
      name_last: 'Bakker',
    });

    expect(result).toEqual({ two_factor_required: false, token: 'jwt-1' });
    expect(spy).toHaveBeenNthCalledWith(1, '/api/auth/register', expect.any(Object));
    expect(spy).toHaveBeenNthCalledWith(2, '/api/auth/login', {
      method: 'POST',
      body: { email: 'nina@umcg.nl', password: 'password123' },
    });
  });

  it('supports login, 2FA verification, me, and logout endpoints', async () => {
    const spy = jest.spyOn(apiClient, 'apiRequest').mockResolvedValue({ two_factor_required: true });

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

    await getCurrentUser('jwt-1');
    expect(spy).toHaveBeenCalledWith('/api/auth/me', {
      method: 'GET',
      token: 'jwt-1',
    });

    await logout('jwt-1');
    expect(spy).toHaveBeenCalledWith('/api/auth/logout', {
      method: 'POST',
      token: 'jwt-1',
    });
  });

  it('maps backend ApiErrors to Dutch messages', () => {
    expect(mapAuthError(new ApiError(401, 'invalid'), 'login')).toBe(
      'Onjuist e-mailadres of wachtwoord.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid or expired two-factor challenge'), 'twoFactor')).toBe(
      'De verificatiesessie is verlopen. Log opnieuw in.',
    );
    expect(mapAuthError(new ApiError(401, 'invalid two-factor code'), 'twoFactor')).toBe(
      'Ongeldige verificatiecode. Probeer het opnieuw.',
    );
    expect(mapAuthError(new ApiError(403, 'user is inactive'), 'login')).toBe(
      'Dit account is inactief. Neem contact op met je leidinggevende of beheerder.',
    );
    expect(mapAuthError(new ApiError(409, 'exists'), 'register')).toBe(
      'Er bestaat al een account met dit e-mailadres.',
    );
    expect(
      mapAuthError(new ApiError(422, 'no company is registered for this email domain'), 'register'),
    ).toBe('Dit e-maildomein is nog niet gekoppeld aan een ziekenhuis of organisatie.');
    expect(mapAuthError(new ApiError(0, 'Geen verbinding'), 'login')).toBe('Geen verbinding');
    expect(mapAuthError(new Error('unexpected'), 'login')).toBe(
      'Er is iets misgegaan. Probeer het later opnieuw.',
    );
  });
});
