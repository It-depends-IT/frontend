import { ApiError, apiRequest } from './apiClient';
import { LoginResponse } from './authService';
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
  created: string;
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
  created: string;
  expires_at: string;
  current: boolean;
};

export function setupTwoFactor(token: string): Promise<TotpSetupResponse> {
  return apiRequest<TotpSetupResponse>('/api/auth/2fa/setup', {
    method: 'POST',
    token,
  });
}

export function enableTwoFactor(token: string, code: string): Promise<void> {
  return apiRequest<void>('/api/auth/2fa/enable', {
    method: 'POST',
    token,
    body: { code: code.trim() },
  });
}

export function disableTwoFactor(token: string, code: string): Promise<void> {
  return apiRequest<void>('/api/auth/2fa/disable', {
    method: 'POST',
    token,
    body: { code: code.trim() },
  });
}

export async function listPasskeys(token: string): Promise<PasskeyItem[]> {
  const data = await apiRequest<PasskeyItem[] | null>('/api/auth/passkeys', {
    method: 'GET',
    token,
  });
  return Array.isArray(data) ? data : [];
}

export function beginPasskeyRegistration(
  token: string,
  password: string,
  code: string,
): Promise<BeginPasskeyRegistrationResponse> {
  return apiRequest<BeginPasskeyRegistrationResponse>('/api/auth/passkeys/register/begin', {
    method: 'POST',
    token,
    body: {
      password,
      code: code.trim(),
    },
  });
}

export function finishPasskeyRegistration(
  token: string,
  challengeToken: string,
  name: string,
  credential: Record<string, unknown>,
): Promise<PasskeyItem> {
  return apiRequest<PasskeyItem>('/api/auth/passkeys/register/finish', {
    method: 'POST',
    token,
    body: {
      challenge_token: challengeToken,
      name: name.trim(),
      credential,
    },
  });
}

export function deletePasskey(token: string, passkeyId: string): Promise<void> {
  return apiRequest<void>(`/api/auth/passkeys/${encodeURIComponent(passkeyId)}`, {
    method: 'DELETE',
    token,
  });
}

export function beginPasskeyLogin(): Promise<BeginPasskeyLoginResponse> {
  return apiRequest<BeginPasskeyLoginResponse>('/api/auth/passkey/login', {
    method: 'POST',
  });
}

export function completePasskeyLogin(
  challengeToken: string,
  credential: Record<string, unknown>,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/passkey/complete-login', {
    method: 'POST',
    body: {
      challenge_token: challengeToken,
      credential,
    },
  });
}

export async function listSessions(token: string): Promise<AuthSession[]> {
  const data = await apiRequest<AuthSession[] | null>('/api/auth/sessions', {
    method: 'GET',
    token,
  });
  return Array.isArray(data) ? data : [];
}

export function revokeSession(token: string, sessionId: string): Promise<void> {
  return apiRequest<void>(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    token,
  });
}

export function mapSecurityError(error: unknown): string {
  if (error instanceof WebAuthnError) {
    return error.message;
  }

  if (!(error instanceof ApiError)) {
    return 'Er is iets misgegaan. Probeer het opnieuw.';
  }

  if (error.status === 0) {
    return error.message;
  }

  const detail = (error.detail || error.message).toLowerCase();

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
