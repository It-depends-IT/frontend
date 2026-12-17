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

// Shared helper to check whether the signed-in CMS user can read a given resource (WRITE includes READ per Auth OpenAPI)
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

// Shared helper to check whether the signed-in CMS user can write to a given resource (spec 19, spec 20)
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

// Check whether the signed-in user has platform-wide general admin access across all organizations (spec 24, 26)
export function isGeneralAdmin(user: AuthUser | null): boolean {
  return Boolean(user?.general_admin);
}

// Check whether the signed-in CMS user may read user accounts (spec 24, 25)
export function hasUsersReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USERS');
}

// Check whether the signed-in CMS user may read company departments (spec 24, 27)
export function hasDepartmentsReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'DEPARTMENTS');
}

// Check whether the signed-in CMS user may read user-department memberships (spec 24, 25)
export function hasUserDepartmentsReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USER_DEPARTMENTS');
}

// Check whether the signed-in CMS user may read nurse case progress statuses (spec 25)
export function hasUserCaseProgressReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'USER_CASE_PROGRESS');
}

// Check whether the signed-in CMS user may read organization or user roles (spec 25, 27)
export function hasRolesReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'ROLES');
}

// Check whether the signed-in CMS user may read organization branding settings (spec 27)
export function hasCompanyBrandingReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'COMPANY_BRANDING');
}

// Check whether the signed-in CMS user may read course reminder settings (spec 27)
export function hasCourseRemindersReadAccess(user: AuthUser | null): boolean {
  return hasResourceReadAccess(user, 'COURSE_REMINDERS');
}

// Check whether the signed-in user can open any organization detail view (spec 26, 27)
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

// Enforce multi-tenant company access: general_admin sees any company, others only their own company_uuid (spec 25, 27)
export function canAccessCompany(user: AuthUser | null, companyId: string): boolean {
  if (!user || !companyId) {
    return false;
  }
  if (user.general_admin) {
    return true;
  }
  return canAccessAnyCompanyView(user) && user.company_uuid === companyId;
}

// Check whether the signed-in CMS user may create, edit, or delete modules (spec 19)
export function hasModuleWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'MODULES');
}

// Check whether the signed-in CMS user may create, edit, or archive cases and final tests (spec 20)
export function hasCaseWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'CASES');
}

// Check whether the signed-in CMS user may create, edit, or archive theory items (spec 20)
export function hasTheoryWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'THEORIES');
}

export function getDefaultRouteForUser(user: AuthUser | null): string {
  return hasCmsAccess(user) ? '/cms' : '/menu';
}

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

export function register(payload: RegisterPayload, turnstileToken?: string): Promise<AuthUser> {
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
    ...(turnstileToken ? { turnstileToken } : {}),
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

export async function registerAndLogin(
  payload: RegisterPayload,
  getTurnstileToken?: () => Promise<string>,
): Promise<LoginResponse> {
  const registerToken = getTurnstileToken ? await getTurnstileToken() : undefined;
  await register(payload, registerToken);
  const loginToken = getTurnstileToken ? await getTurnstileToken() : undefined;
  return login({ email: payload.email, password: payload.password }, loginToken);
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

export function mapAuthError(error: unknown, context: AuthErrorContext): string {
  if (error instanceof TurnstileError) {
    return error.message;
  }

  if (!(error instanceof ApiError)) {
    return 'Er is iets misgegaan. Probeer het later opnieuw.';
  }

  if (error.status === 0) {
    return error.message;
  }

  if (error.status === 400) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('turnstile')) {
      return 'De beveiligingscontrole is mislukt. Probeer het opnieuw.';
    }
  }

  if (error.status === 503) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('turnstile')) {
      return 'De beveiligingscontrole is tijdelijk niet bereikbaar. Probeer het later opnieuw.';
    }
  }

  if (error.status === 403) {
    const detail = (error.detail || error.message).toLowerCase();
    if (detail.includes('verified')) {
      return 'Je e-mailadres is nog niet bevestigd. Controleer je inbox.';
    }
    if (detail.includes('cross-origin')) {
      return 'Dit verzoek is geblokkeerd door de beveiligingscontrole. Ververs de pagina en probeer het opnieuw.';
    }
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
