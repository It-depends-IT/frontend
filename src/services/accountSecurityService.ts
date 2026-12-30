import { AppLanguage, DEFAULT_LANGUAGE, localizeErrorMessage, translate } from '../i18n/translations';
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

export function mapSecurityError(
  error: unknown,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  if (error instanceof TurnstileError || error instanceof WebAuthnError) {
    return localizeErrorMessage(error.message, language);
  }

  if (!(error instanceof ApiError)) {
    return translate(language, 'error.genericRetry');
  }

  if (error.status === 0) {
    return localizeErrorMessage(error.message, language);
  }

  const detail = (error.detail || error.message).toLowerCase();

  if (error.status === 400 && detail.includes('turnstile')) {
    return translate(language, 'error.turnstileFailed');
  }

  if (error.status === 503 && detail.includes('turnstile')) {
    return translate(language, 'error.turnstileUnavailable');
  }

  if (error.status === 401) {
    if (detail.includes('password')) {
      return translate(language, 'error.securityInvalidPassword');
    }
    if (detail.includes('code') || detail.includes('totp')) {
      return translate(language, 'error.securityInvalidCode');
    }
    if (detail.includes('challenge') || detail.includes('passkey')) {
      return translate(language, 'error.securityInvalidPasskey');
    }
    return translate(language, 'error.securityUnauthorized');
  }

  if (error.status === 403) {
    return translate(language, 'error.securityForbidden');
  }

  if (error.status === 404) {
    return translate(language, 'error.securityNotFound');
  }

  if (error.status === 409) {
    if (detail.includes('passkey')) {
      return translate(language, 'error.securityRemovePasskeysFirst');
    }
    if (detail.includes('totp') || detail.includes('2fa')) {
      return translate(language, 'error.securityEnableTotpFirst');
    }
    return translate(language, 'error.securityConflict');
  }

  if (error.status === 422) {
    return translate(language, 'error.securityValidation');
  }

  return translate(language, 'error.generic');
}
