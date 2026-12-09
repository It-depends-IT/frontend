const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOTP_PATTERN = /^[0-9]{6}$/;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_FIELD_LENGTH = 255;

export type LoginFieldErrors = {
  email?: string;
  password?: string;
};

export type RegisterInputValues = {
  nameFirst: string;
  nameLast: string;
  email: string;
  password: string;
  passwordConfirm: string;
};

export type RegisterFieldErrors = {
  nameFirst?: string;
  nameLast?: string;
  email?: string;
  password?: string;
  passwordConfirm?: string;
};

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= MAX_FIELD_LENGTH && EMAIL_PATTERN.test(trimmed);
}

export function validateLogin(email: string, password: string): string | null {
  if (email.trim() === '' || password === '') {
    return 'Please enter your email and password.';
  }
  if (!isValidEmail(email)) {
    return 'Please enter a valid email address.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function validateLoginFields(email: string, password: string): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const trimmedEmail = email.trim();

  if (trimmedEmail === '') {
    errors.email = 'Vul je e-mailadres in.';
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = 'Vul een geldig e-mailadres in.';
  }

  if (password === '') {
    errors.password = 'Vul je wachtwoord in.';
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Wachtwoord mag maximaal ${MAX_PASSWORD_LENGTH} tekens lang zijn.`;
  }

  return errors;
}

export function validateRegisterFields(values: RegisterInputValues): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const first = values.nameFirst.trim();
  const last = values.nameLast.trim();
  const email = values.email.trim();

  if (first.length > MAX_FIELD_LENGTH) {
    errors.nameFirst = `Voornaam mag maximaal ${MAX_FIELD_LENGTH} tekens lang zijn.`;
  }
  if (last.length > MAX_FIELD_LENGTH) {
    errors.nameLast = `Achternaam mag maximaal ${MAX_FIELD_LENGTH} tekens lang zijn.`;
  }

  if (email === '') {
    errors.email = 'Vul je werkmailadres in.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Vul een geldig e-mailadres in.';
  }

  if (values.password === '') {
    errors.password = 'Kies een wachtwoord.';
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Wachtwoord moet minimaal ${MIN_PASSWORD_LENGTH} tekens lang zijn.`;
  } else if (values.password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Wachtwoord mag maximaal ${MAX_PASSWORD_LENGTH} tekens lang zijn.`;
  }

  if (values.passwordConfirm === '') {
    errors.passwordConfirm = 'Herhaal je wachtwoord.';
  } else if (values.password !== values.passwordConfirm) {
    errors.passwordConfirm = 'De wachtwoorden komen niet overeen.';
  }

  return errors;
}

export function validateTotpCode(code: string): string | null {
  if (!TOTP_PATTERN.test(code.trim())) {
    return 'Vul een geldige 6-cijferige verificatiecode in.';
  }
  return null;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}

export type ModuleFormValues = {
  title: string;
  departmentUuid: string;
  description: string;
  estimatedStudyTime: string;
  certificateEnabled: boolean;
  issueExistingCertificates: boolean;
};

export type ModuleFormErrors = {
  title?: string;
  departmentUuid?: string;
  estimatedStudyTime?: string;
};

export type CaseFormValues = {
  name: string;
  type: 'CASE' | 'TEST';
  description: string;
  backgroundText: string;
  estimatedStudyTime: string;
};

export type CaseFormErrors = {
  name?: string;
  estimatedStudyTime?: string;
};

export type ParsedStudyTimeResult =
  | { valid: true; value: number | null }
  | { valid: false; error: string };

const NON_NEGATIVE_INTEGER_PATTERN = /^\d+$/;

// Parse optional study time input in minutes, accepting empty string as null or non-negative integers (spec 22)
export function parseOptionalStudyTime(rawValue: string): ParsedStudyTimeResult {
  const trimmed = rawValue.trim();
  if (trimmed === '') {
    return { valid: true, value: null };
  }

  if (!NON_NEGATIVE_INTEGER_PATTERN.test(trimmed)) {
    return { valid: false, error: 'Vul een geheel getal van 0 of hoger in.' };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    return { valid: false, error: 'Vul een geheel getal van 0 of hoger in.' };
  }

  return { valid: true, value: parsed };
}

// Validate module create/edit form values and return literal Dutch field errors (spec 22)
export function validateModuleForm(values: ModuleFormValues): ModuleFormErrors {
  const errors: ModuleFormErrors = {};
  const trimmedTitle = values.title.trim();

  if (trimmedTitle === '') {
    errors.title = 'Vul een titel in.';
  } else if (trimmedTitle.length > MAX_FIELD_LENGTH) {
    errors.title = 'Een titel mag maximaal 255 tekens bevatten.';
  }

  if (values.departmentUuid.trim() === '') {
    errors.departmentUuid = 'Kies een afdeling.';
  }

  const studyTimeResult = parseOptionalStudyTime(values.estimatedStudyTime);
  if (!studyTimeResult.valid) {
    errors.estimatedStudyTime = studyTimeResult.error;
  }

  return errors;
}

// Validate case create/edit form values and return literal Dutch field errors (spec 22)
export function validateCaseForm(values: CaseFormValues): CaseFormErrors {
  const errors: CaseFormErrors = {};
  const trimmedName = values.name.trim();

  if (trimmedName === '') {
    errors.name = 'Vul een naam in.';
  } else if (trimmedName.length > MAX_FIELD_LENGTH) {
    errors.name = 'Een naam mag maximaal 255 tekens bevatten.';
  }

  const studyTimeResult = parseOptionalStudyTime(values.estimatedStudyTime);
  if (!studyTimeResult.valid) {
    errors.estimatedStudyTime = studyTimeResult.error;
  }

  return errors;
}
