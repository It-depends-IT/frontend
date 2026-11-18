import {
  hasErrors,
  isValidEmail,
  MAX_FIELD_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  validateLogin,
  validateLoginFields,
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

describe('validateRegisterFields', () => {
  const valid = {
    nameFirst: 'Nina',
    nameLast: 'de Vries',
    email: 'nina@umcg.nl',
    password: 'sterkwachtwoord123',
    passwordConfirm: 'sterkwachtwoord123',
  };

  it('accepts valid registration input including optional empty names', () => {
    expect(hasErrors(validateRegisterFields(valid))).toBe(false);
    expect(hasErrors(validateRegisterFields({ ...valid, nameFirst: '', nameLast: '' }))).toBe(false);
  });

  it('checks password length (8..128) and matching confirmation', () => {
    expect(validateRegisterFields({ ...valid, password: '123', passwordConfirm: '123' }).password).toMatch(
      /minimaal 8/,
    );
    expect(
      validateRegisterFields({ ...valid, password: 'a'.repeat(MAX_PASSWORD_LENGTH + 1) }).password,
    ).toMatch(/maximaal 128/);
    expect(validateRegisterFields({ ...valid, passwordConfirm: 'anders123' }).passwordConfirm).toBe(
      'De wachtwoorden komen niet overeen.',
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
});
