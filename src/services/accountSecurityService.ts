import { ApiError, apiRequest } from './apiClient';
import { LoginResponse } from './authService';
import { TurnstileError } from './turnstile';
import {
  WebAuthnCredentialAssertionInput,
  WebAuthnCredentialCreationInput,
  WebAuthnError,
} from '../utils/webauthn';

export type TotpSetupResponse = {
  secret: string;
  url: string;
};

export type PasskeyItem = {
  uuid: string;
  user_uuid: string;
  name: string;
  created_at: string;
  last_used: string | null;
};

export type BeginPasskeyRegistrationResponse = {
  challenge_token: string;
  options: WebAuthnCredentialCreationInput;
};

export type BeginPasskeyLoginResponse = {
  challenge_token: string;
  options: WebAuthnCredentialAssertionInput;
};

export type SessionLoginMethod = 'PASSWORD' | 'PASSKEY';

export type AuthSession = {
  uuid: string;
  login_method: SessionLoginMethod;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  expires_at: string;
  current: boolean;
};

export function setupTwoFactor(): Promise<TotpSetupResponse> {
  return apiRequest<TotpSetupResponse>('/api/auth/2fa/setup', {
    method: 'POST',
  });
}

export function enableTwoFactor(code: string): Promise<void> {
  return apiRequest<void>('/api/auth/2fa/enable', {
    method: 'POST',
    body: { code: code.trim() },
  });
}

export function disableTwoFactor(code: string): Promise<void> {
  return apiRequest<void>('/api/auth/2fa/disable', {
    method: 'POST',
    body: { code: code.trim() },
  });
}

export async function listPasskeys(turnstileToken?: string): Promise<PasskeyItem[]> {
  const data = await apiRequest<PasskeyItem[] | null>('/api/auth/passkeys', {
    method: 'GET',
    ...(turnstileToken ? { turnstileToken } : {}),
  });
  return Array.isArray(data) ? data : [];
}

export function beginPasskeyRegistration(
  password: string,
  code: string,
  turnstileToken?: string,
): Promise<BeginPasskeyRegistrationResponse> {
  return apiRequest<BeginPasskeyRegistrationResponse>('/api/auth/passkeys/register/begin', {
    method: 'POST',
    body: {
      password,
      code: code.trim(),
    },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function finishPasskeyRegistration(
  challengeToken: string,
  name: string,
  credential: Record<string, unknown>,
  turnstileToken?: string,
): Promise<PasskeyItem> {
  return apiRequest<PasskeyItem>('/api/auth/passkeys/register/finish', {
    method: 'POST',
    body: {
      challenge_token: challengeToken,
      name: name.trim(),
      credential,
    },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function deletePasskey(passkeyId: string, turnstileToken?: string): Promise<void> {
  return apiRequest<void>(`/api/auth/passkeys/${encodeURIComponent(passkeyId)}`, {
    method: 'DELETE',
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function beginPasskeyLogin(turnstileToken?: string): Promise<BeginPasskeyLoginResponse> {
  return apiRequest<BeginPasskeyLoginResponse>('/api/auth/passkey/login', {
    method: 'POST',
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function completePasskeyLogin(
  challengeToken: string,
  credential: Record<string, unknown>,
  turnstileToken?: string,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/passkey/complete-login', {
    method: 'POST',
    body: {
      challenge_token: challengeToken,
      credential,
    },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export async function listSessions(): Promise<AuthSession[]> {
  const data = await apiRequest<AuthSession[] | null>('/api/auth/sessions', {
    method: 'GET',
  });
  return Array.isArray(data) ? data : [];
}

export function revokeSession(sessionId: string): Promise<void> {
  return apiRequest<void>(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export function mapSecurityError(error: unknown): string {
  if (error instanceof TurnstileError || error instanceof WebAuthnError) {
    return error.message;
  }

  if (!(error instanceof ApiError)) {
    return 'Er is iets misgegaan. Probeer het opnieuw.';
  }

  if (error.status === 0) {
    return error.message;
  }

  const detail = (error.detail || error.message).toLowerCase();

  if (error.status === 400 && detail.includes('turnstile')) {
    return 'De beveiligingscontrole is mislukt. Probeer het opnieuw.';
  }

  if (error.status === 503 && detail.includes('turnstile')) {
    return 'De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.';
  }

  if (error.status === 401) {
    if (detail.includes('password')) {
      return 'Onjuist wachtwoord. Probeer het opnieuw.';
    }
    if (detail.includes('code') || detail.includes('totp')) {
      return 'Ongeldige verificatiecode. Controleer je authenticator-app.';
    }
    if (detail.includes('challenge') || detail.includes('passkey')) {
      return 'Passkey-verificatie is verlopen of ongeldig. Probeer het opnieuw.';
    }
    return 'Je sessie is verlopen of je gegevens zijn onjuist.';
  }

  if (error.status === 403) {
    return 'Je hebt geen toestemming voor deze actie.';
  }

  if (error.status === 404) {
    return 'Dit onderdeel kon niet worden gevonden.';
  }

  if (error.status === 409) {
    if (detail.includes('passkey')) {
      return 'Verwijder eerst al je passkeys voordat je tweefactorauthenticatie uitschakelt.';
    }
    if (detail.includes('totp') || detail.includes('2fa')) {
      return 'Schakel eerst tweefactorauthenticatie (2FA) in om een passkey toe te voegen.';
    }
    return 'Deze beveiligingsactie kan nu niet worden uitgevoerd.';
  }

  if (error.status === 422) {
    return 'Controleer de ingevulde gegevens (een 2FA-code bestaat uit 6 cijfers).';
  }

  return 'Er is iets misgegaan. Probeer het later opnieuw.';
}
