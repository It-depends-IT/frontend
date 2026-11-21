import { ApiError, apiRequest } from './apiClient';

export type UserStatus = 'ONBOARDING' | 'ONBOARDING_EXTENDED' | 'ACTIVE' | 'INACTIVE';

export type AuthUser = {
  uuid: string;
  name_first: string | null;
  name_last: string | null;
  email: string;
  status: UserStatus;
  company_uuid: string;
  created: string;
  totp_enabled: boolean;
};

export type RegisterPayload = {
  email: string;
  password: string;
  name_first?: string;
  name_last?: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type LoginResponse = {
  two_factor_required: boolean;
  challenge_token?: string;
  user?: AuthUser;
  expires_at?: string;
  token?: string;
};

export type LoginTwoFactorPayload = {
  challenge_token: string;
  code: string;
};

export type AuthErrorContext = 'login' | 'register' | 'twoFactor' | 'session';

function normalizeOptionalName(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function register(payload: RegisterPayload): Promise<AuthUser> {
  const body: RegisterPayload = {
    email: payload.email.trim(),
    password: payload.password,
  };
  const first = normalizeOptionalName(payload.name_first);
  const last = normalizeOptionalName(payload.name_last);
  if (first !== undefined) {
    body.name_first = first;
  }
  if (last !== undefined) {
    body.name_last = last;
  }

  return apiRequest<AuthUser>('/api/auth/register', {
    method: 'POST',
    body,
  });
}

export function login(payload: LoginPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: {
      email: payload.email.trim(),
      password: payload.password,
    },
  });
}

export function loginTwoFactor(payload: LoginTwoFactorPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login/2fa', {
    method: 'POST',
    body: {
      challenge_token: payload.challenge_token,
      code: payload.code.trim(),
    },
  });
}

export async function registerAndLogin(payload: RegisterPayload): Promise<LoginResponse> {
  await register(payload);
  return login({ email: payload.email, password: payload.password });
}

export function logout(token: string): Promise<void> {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
    token,
  });
}

export function getCurrentUser(token: string): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/auth/me', {
    method: 'GET',
    token,
  });
}

export function mapAuthError(error: unknown, context: AuthErrorContext): string {
  if (!(error instanceof ApiError)) {
    return 'Er is iets misgegaan. Probeer het later opnieuw.';
  }

  if (error.status === 0) {
    return error.message;
  }

  if (error.status === 403) {
    return 'Dit account is inactief. Neem contact op met je leidinggevende of beheerder.';
  }

  if (error.status === 401) {
    if (context === 'login') {
      return 'Onjuist e-mailadres of wachtwoord.';
    }
    if (context === 'twoFactor') {
      const detail = (error.detail || error.message).toLowerCase();
      if (detail.includes('challenge')) {
        return 'De verificatiesessie is verlopen. Log opnieuw in.';
      }
      return 'Ongeldige verificatiecode. Probeer het opnieuw.';
    }
    return 'Je sessie is verlopen. Log opnieuw in.';
  }

  if (error.status === 409 && context === 'register') {
    return 'Er bestaat al een account met dit e-mailadres.';
  }

  if (error.status === 422) {
    const detail = (error.detail || error.message).toLowerCase();
    if (context === 'register' && (detail.includes('company') || detail.includes('domain'))) {
      return 'Dit e-maildomein is nog niet gekoppeld aan een ziekenhuis of organisatie.';
    }
    return 'Controleer de ingevulde gegevens.';
  }

  return 'Er is iets misgegaan. Probeer het later opnieuw.';
}
