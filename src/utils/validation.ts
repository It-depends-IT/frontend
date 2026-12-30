import { AppLanguage, DEFAULT_LANGUAGE, translate } from '../i18n/translations';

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
};

export type PasswordFieldsErrors = {
  password?: string;
  passwordConfirm?: string;
};

export type RegisterFieldErrors = {
  nameFirst?: string;
  nameLast?: string;
  email?: string;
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

export function validateLoginFields(
  email: string,
  password: string,
  language: AppLanguage = DEFAULT_LANGUAGE,
): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const trimmedEmail = email.trim();

  if (trimmedEmail === '') {
    errors.email = translate(language, 'validation.emailRequired');
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = translate(language, 'validation.emailInvalid');
  }

  if (password === '') {
    errors.password = translate(language, 'validation.passwordRequired');
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = translate(language, 'validation.passwordMax', {
      max: MAX_PASSWORD_LENGTH,
    });
  }

  return errors;
}

export function validateNewPasswordFields(
  password: string,
  passwordConfirm: string,
  language: AppLanguage = DEFAULT_LANGUAGE,
): PasswordFieldsErrors {
  const errors: PasswordFieldsErrors = {};

  if (password === '') {
    errors.password = translate(language, 'validation.passwordChoose');
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = translate(language, 'validation.passwordMin', {
      min: MIN_PASSWORD_LENGTH,
    });
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = translate(language, 'validation.passwordMax', {
      max: MAX_PASSWORD_LENGTH,
    });
  }

  if (passwordConfirm === '') {
    errors.passwordConfirm = translate(language, 'validation.passwordRepeat');
  } else if (password !== passwordConfirm) {
    errors.passwordConfirm = translate(language, 'validation.passwordMismatch');
  }

  return errors;
}

export function validateRegisterFields(
  values: RegisterInputValues,
  language: AppLanguage = DEFAULT_LANGUAGE,
): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const first = values.nameFirst.trim();
  const last = values.nameLast.trim();
  const email = values.email.trim();

  if (first.length > MAX_FIELD_LENGTH) {
    errors.nameFirst = translate(language, 'validation.firstNameMax', {
      max: MAX_FIELD_LENGTH,
    });
  }
  if (last.length > MAX_FIELD_LENGTH) {
    errors.nameLast = translate(language, 'validation.lastNameMax', {
      max: MAX_FIELD_LENGTH,
    });
  }

  if (email === '') {
    errors.email = translate(language, 'validation.workEmailRequired');
  } else if (!isValidEmail(email)) {
    errors.email = translate(language, 'validation.emailInvalid');
  }

  return errors;
}

export function validateTotpCode(
  code: string,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string | null {
  if (!TOTP_PATTERN.test(code.trim())) {
    return translate(language, 'validation.totpInvalid');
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
