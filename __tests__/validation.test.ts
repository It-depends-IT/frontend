import {
  hasErrors,
  isValidEmail,
  MAX_FIELD_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  parseOptionalStudyTime,
  validateCaseForm,
  validateLogin,
  validateLoginFields,
  validateModuleForm,
  validateNewPasswordFields,
  validateRegisterFields,
  validateTotpCode,
} from '../src/utils/validation';

describe('isValidEmail', () => {
  it('accepts a normal email address', () => {
    expect(isValidEmail('nina@umcg.nl')).toBe(true);
  });

  it('rejects an address without @ or longer than 255 characters', () => {
    expect(isValidEmail('student.school.nl')).toBe(false);
    expect(isValidEmail(`${'a'.repeat(250)}@umcg.nl`)).toBe(false);
  });
});

describe('validateLogin (legacy)', () => {
  it('asks for both fields when they are empty', () => {
    expect(validateLogin('', '')).toBe('Please enter your email and password.');
  });

  it('rejects an invalid email', () => {
    expect(validateLogin('not-an-email', 'secret123')).toBe('Please enter a valid email address.');
  });

  it('rejects a password shorter than 8 characters', () => {
    expect(validateLogin('student@school.nl', '1234567')).toMatch(
      new RegExp(`at least ${MIN_PASSWORD_LENGTH} characters`),
    );
  });

  it('returns null when everything is valid', () => {
    expect(validateLogin('student@school.nl', 'secret123')).toBeNull();
  });
});

describe('validateLoginFields', () => {
  it('returns Dutch errors for empty fields and invalid email', () => {
    expect(validateLoginFields('', '')).toEqual({
      email: 'Vul je e-mailadres in.',
      password: 'Vul je wachtwoord in.',
    });
    expect(validateLoginFields('fout', 'wachtwoord')).toEqual({
      email: 'Vul een geldig e-mailadres in.',
    });
  });

  it('passes valid credentials without enforcing registration min-length on login', () => {
    const errors = validateLoginFields('nina@umcg.nl', 'kort');
    expect(hasErrors(errors)).toBe(false);
  });
});

describe('validateNewPasswordFields', () => {
  it('validates empty, short, long, missing confirmation, and mismatching passwords', () => {
    expect(validateNewPasswordFields('', '')).toEqual({
      password: 'Kies een wachtwoord.',
      passwordConfirm: 'Herhaal je wachtwoord.',
    });
    expect(validateNewPasswordFields('1234567', '1234567')).toEqual({
      password: 'Wachtwoord moet minimaal 8 tekens lang zijn.',
    });
    const tooLong = 'a'.repeat(MAX_PASSWORD_LENGTH + 1);
    expect(validateNewPasswordFields(tooLong, tooLong)).toEqual({
      password: 'Wachtwoord mag maximaal 128 tekens lang zijn.',
    });
    expect(validateNewPasswordFields('geldig12', 'anders12')).toEqual({
      passwordConfirm: 'De wachtwoorden komen niet overeen.',
    });
  });

  it('accepts matching passwords at the 8 and 128 character boundaries', () => {
    const minValid = 'a'.repeat(MIN_PASSWORD_LENGTH);
    const maxValid = 'b'.repeat(MAX_PASSWORD_LENGTH);
    expect(hasErrors(validateNewPasswordFields(minValid, minValid))).toBe(false);
    expect(hasErrors(validateNewPasswordFields(maxValid, maxValid))).toBe(false);
  });
});

describe('validateRegisterFields', () => {
  const valid = {
    nameFirst: 'Nina',
    nameLast: 'de Vries',
    email: 'nina@umcg.nl',
  };

  it('accepts valid registration input including optional empty names', () => {
    expect(hasErrors(validateRegisterFields(valid))).toBe(false);
    expect(hasErrors(validateRegisterFields({ ...valid, nameFirst: '', nameLast: '' }))).toBe(false);
  });

  it('requires a valid work email address', () => {
    expect(validateRegisterFields({ ...valid, email: '' }).email).toBe('Vul je werkmailadres in.');
    expect(validateRegisterFields({ ...valid, email: 'geen-email' }).email).toBe(
      'Vul een geldig e-mailadres in.',
    );
  });

  it('rejects name fields exceeding 255 characters', () => {
    const tooLong = 'x'.repeat(MAX_FIELD_LENGTH + 1);
    const errors = validateRegisterFields({ ...valid, nameFirst: tooLong, nameLast: tooLong });
    expect(errors.nameFirst).toMatch(/maximaal 255/);
    expect(errors.nameLast).toMatch(/maximaal 255/);
  });
});

describe('validateTotpCode', () => {
  it('accepts 6 digits and rejects anything else', () => {
    expect(validateTotpCode('123456')).toBeNull();
    expect(validateTotpCode(' 042918 ')).toBeNull();
    expect(validateTotpCode('12345')).not.toBeNull();
    expect(validateTotpCode('12ab56')).not.toBeNull();
  });

  it('returns English auth validation messages when language is en', () => {
    expect(validateLoginFields('', '', 'en')).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
    expect(validateLoginFields('bad-email', 'secret', 'en')).toEqual({
      email: 'Enter a valid email address.',
    });
    expect(validateNewPasswordFields('1234567', 'different', 'en')).toEqual({
      password: 'Password must be at least 8 characters long.',
      passwordConfirm: 'The passwords do not match.',
    });
    expect(
      validateRegisterFields(
        {
          nameFirst: 'a'.repeat(MAX_FIELD_LENGTH + 1),
          nameLast: 'b'.repeat(MAX_FIELD_LENGTH + 1),
          email: '',
        },
        'en',
      ),
    ).toEqual({
      nameFirst: 'First name can be at most 255 characters long.',
      nameLast: 'Last name can be at most 255 characters long.',
      email: 'Enter your work email address.',
    });
    expect(validateTotpCode('12345', 'en')).toBe('Enter a valid 6-digit verification code.');
  });
});

describe('CMS module and case form validation', () => {
  it('parses optional study time integers and rejects decimals or negatives', () => {
    expect(parseOptionalStudyTime('')).toEqual({ valid: true, value: null });
    expect(parseOptionalStudyTime('   ')).toEqual({ valid: true, value: null });
    expect(parseOptionalStudyTime('0')).toEqual({ valid: true, value: 0 });
    expect(parseOptionalStudyTime(' 45 ')).toEqual({ valid: true, value: 45 });
    expect(parseOptionalStudyTime('-5')).toEqual({
      valid: false,
      error: 'Vul een geheel getal van 0 of hoger in.',
    });
    expect(parseOptionalStudyTime('12.5')).toEqual({
      valid: false,
      error: 'Vul een geheel getal van 0 of hoger in.',
    });
  });

  it('validates module form fields with literal Dutch errors', () => {
    expect(
      validateModuleForm({
        title: '  ',
        departmentUuid: '',
        description: '',
        estimatedStudyTime: '-1',
        certificateEnabled: false,
        issueExistingCertificates: false,
      }),
    ).toEqual({
      title: 'Vul een titel in.',
      departmentUuid: 'Kies een afdeling.',
      estimatedStudyTime: 'Vul een geheel getal van 0 of hoger in.',
    });

    expect(
      validateModuleForm({
        title: 'a'.repeat(MAX_FIELD_LENGTH + 1),
        departmentUuid: 'dept-1',
        description: '',
        estimatedStudyTime: '30',
        certificateEnabled: true,
        issueExistingCertificates: false,
      }),
    ).toEqual({
      title: 'Een titel mag maximaal 255 tekens bevatten.',
    });

    expect(
      hasErrors(
        validateModuleForm({
          title: 'Inwerken kraamafdeling',
          departmentUuid: 'dept-1',
          description: 'Omschrijving',
          estimatedStudyTime: '',
          certificateEnabled: false,
          issueExistingCertificates: false,
        }),
      ),
    ).toBe(false);
  });

  it('validates case form fields with literal Dutch errors', () => {
    expect(
      validateCaseForm({
        name: ' ',
        type: 'CASE',
        description: '',
        backgroundText: '',
        estimatedStudyTime: 'abc',
      }),
    ).toEqual({
      name: 'Vul een naam in.',
      estimatedStudyTime: 'Vul een geheel getal van 0 of hoger in.',
    });

    expect(
      validateCaseForm({
        name: 'x'.repeat(MAX_FIELD_LENGTH + 1),
        type: 'TEST',
        description: '',
        backgroundText: '',
        estimatedStudyTime: '15',
      }),
    ).toEqual({
      name: 'Een naam mag maximaal 255 tekens bevatten.',
    });

    expect(
      hasErrors(
        validateCaseForm({
          name: 'Haemorrhagia postpartum',
          type: 'CASE',
          description: '',
          backgroundText: '',
          estimatedStudyTime: '10',
        }),
      ),
    ).toBe(false);
  });
});
