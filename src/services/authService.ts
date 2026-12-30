import { AppLanguage, DEFAULT_LANGUAGE, localizeErrorMessage, translate } from '../i18n/translations';
import { ApiError, apiRequest } from './apiClient';
import { TurnstileError } from './turnstile';

export type UserStatus = 'ONBOARDING' | 'ONBOARDING_EXTENDED' | 'ACTIVE' | 'INACTIVE';

export type PermissionAccess = 'READ' | 'WRITE';

export type PermissionResource =
  | 'USERS'
  | 'DEPARTMENTS'
  | 'USER_DEPARTMENTS'
  | 'MODULES'
  | 'THEORIES'
  | 'CASES'
  | 'TERMS'
  | 'QUESTIONS'
  | 'OPTIONS'
  | 'USER_CASE_PROGRESS'
  | 'ROLES'
  | 'ASSETS'
  | 'COMPANY_BRANDING'
  | 'COURSE_REMINDERS';

export type RolePermission = {
  resource: PermissionResource;
  access: PermissionAccess;
};

export type AuthUser = {
  uuid: string;
  name_first: string | null;
  name_last: string | null;
  email: string;
  status: UserStatus;
  company_uuid: string;
  created: string;
  totp_enabled: boolean;
  general_admin?: boolean;
  company_admin?: boolean;
  permissions?: RolePermission[] | null;
};

export function hasCmsAccess(user: AuthUser | null): boolean {
  if (!user) {
    return false;
  }
  return Boolean(
    user.general_admin || user.company_admin || (user.permissions && user.permissions.length > 0),
  );
}

function hasResourceReadAccess(user: AuthUser | null, resource: PermissionResource): boolean {
  if (!user) {
    return false;
  }
  if (user.general_admin || user.company_admin) {
    return true;
  }
  return Boolean(
    user.permissions?.some(
      (permission) =>
        permission.resource === resource &&
        (permission.access === 'READ' || permission.access === 'WRITE'),
    ),
  );
}

function hasResourceWriteAccess(user: AuthUser | null, resource: PermissionResource): boolean {
  if (!user) {
    return false;
  }
  if (user.general_admin || user.company_admin) {
    return true;
  }
  return Boolean(
    user.permissions?.some(
      (permission) => permission.resource === resource && permission.access === 'WRITE',
    ),
  );
}

export function isGeneralAdmin(user: AuthUser | null): boolean {
  return Boolean(user?.general_admin);
}

export function hasUsersReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USERS');
}

export function hasDepartmentsReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'DEPARTMENTS');
}

export function hasUserDepartmentsReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USER_DEPARTMENTS');
}

export function hasUserCaseProgressReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USER_CASE_PROGRESS');
}

export function hasRolesReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'ROLES');
}

export function hasCompanyBrandingReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'COMPANY_BRANDING');
}

export function hasCourseRemindersReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'COURSE_REMINDERS');
}

export function canAccessAnyCompanyView(user: AuthUser | null): boolean {
  if (!user) {
    return false;
  }
  if (user.general_admin || user.company_admin) {
    return true;
  }
  return (
    hasDepartmentsReadAccess(user) ||
    hasRolesReadAccess(user) ||
    hasCompanyBrandingReadAccess(user) ||
    hasCourseRemindersReadAccess(user)
  );
}

export function canAccessCompany(user: AuthUser | null, companyId: string): boolean {
  if (!user || !companyId) {
    return false;
  }
  if (user.general_admin) {
    return true;
  }
  return canAccessAnyCompanyView(user) && user.company_uuid === companyId;
}

export function hasModuleWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'MODULES');
}

export function hasCaseWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'CASES');
}

export function hasTheoryWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'THEORIES');
}

export function getDefaultRouteForUser(user: AuthUser | null): string {
  return hasCmsAccess(user) ? '/cms' : '/menu';
}

export type RegisterPayload = {
  email: string;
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
};

export type LoginTwoFactorPayload = {
  challenge_token: string;
  code: string;
};

export type ResetPasswordPayload = {
  token: string;
  password: string;
  password_confirmation: string;
};

export type VerifyEmailPayload = {
  token: string;
  password: string;
  password_confirmation: string;
};

export type AuthErrorContext =
  | 'login'
  | 'register'
  | 'twoFactor'
  | 'session'
  | 'forgotPassword'
  | 'resetPassword'
  | 'verifyEmail'
  | 'resendVerification';

function normalizeOptionalName(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function register(payload: RegisterPayload, turnstileToken: string): Promise<AuthUser> {
  const body: RegisterPayload = {
    email: payload.email.trim(),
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
    turnstileToken,
  });
}

export function login(payload: LoginPayload, turnstileToken?: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: {
      email: payload.email.trim(),
      password: payload.password,
    },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function loginTwoFactor(
  payload: LoginTwoFactorPayload,
  turnstileToken?: string,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login/2fa', {
    method: 'POST',
    body: {
      challenge_token: payload.challenge_token,
      code: payload.code.trim(),
    },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

export function logout(): Promise<void> {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
  });
}

export function getCurrentUser(): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/auth/me', {
    method: 'GET',
  });
}

export function requestPasswordReset(email: string, turnstileToken: string): Promise<void> {
  return apiRequest<void>('/api/auth/password/forgot', {
    method: 'POST',
    body: {
      email: email.trim(),
    },
    turnstileToken,
  });
}

export function resetPassword(
  payload: ResetPasswordPayload,
  turnstileToken: string,
): Promise<void> {
  return apiRequest<void>('/api/auth/password/reset', {
    method: 'POST',
    body: {
      token: payload.token.trim(),
      password: payload.password,
      password_confirmation: payload.password_confirmation,
    },
    turnstileToken,
  });
}

export function verifyEmail(
  payload: VerifyEmailPayload,
  turnstileToken: string,
): Promise<void> {
  return apiRequest<void>('/api/auth/email/verify', {
    method: 'POST',
    body: {
      token: payload.token.trim(),
      password: payload.password,
      password_confirmation: payload.password_confirmation,
    },
    turnstileToken,
  });
}

export function resendVerificationEmail(email: string, turnstileToken: string): Promise<void> {
  return apiRequest<void>('/api/auth/email/resend', {
    method: 'POST',
    body: {
      email: email.trim(),
    },
    turnstileToken,
  });
}

export function mapAuthError(
  error: unknown,
  context: AuthErrorContext,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  if (error instanceof TurnstileError) {
    return localizeErrorMessage(error.message, language);
  }

  if (!(error instanceof ApiError)) {
    return translate(language, 'error.generic');
  }

  if (error.status === 0) {
    return localizeErrorMessage(error.message, language);
  }

  if (error.status === 400) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('turnstile')) {
      return translate(language, 'error.turnstileFailed');
    }
  }

  if (error.status === 503) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('turnstile')) {
      return translate(language, 'error.turnstileUnavailable');
    }
  }

  if (error.status === 403) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('verified')) {
      return translate(language, 'error.emailNotVerified');
    }
    if (detail.includes('cross-origin')) {
      return translate(language, 'error.crossOrigin');
    }
    return translate(language, 'error.accountInactive');
  }

  if (error.status === 401) {
    if (context === 'login') {
      return translate(language, 'error.invalidCredentials');
    }
    if (context === 'twoFactor') {
      const detail = (error.detail || error.message).toLowerCase();
      if (detail.includes('challenge')) {
        return translate(language, 'error.challengeExpired');
      }
      return translate(language, 'error.invalidTotpCode');
    }
    if (context === 'resetPassword') {
      return translate(language, 'error.resetLinkInvalid');
    }
    if (context === 'verifyEmail') {
      return translate(language, 'error.verifyLinkInvalid');
    }
    return translate(language, 'error.sessionExpired');
  }

  if (error.status === 409 && context === 'register') {
    return translate(language, 'error.emailExists');
  }

  if (error.status === 422) {
    const detail = (error.detail || error.message).toLowerCase();
    if (context === 'register' && (detail.includes('company') || detail.includes('domain'))) {
      return translate(language, 'error.domainUnknown');
    }
    if (context === 'resetPassword') {
      return translate(language, 'error.checkNewPassword');
    }
    if (context === 'verifyEmail') {
      return translate(language, 'error.checkChosenPassword');
    }
    return translate(language, 'error.checkInput');
  }

  return translate(language, 'error.generic');
}
