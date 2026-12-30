import {
  en,
  localizeErrorMessage,
  nl,
  translate,
  TranslationKey,
} from '../src/i18n/translations';

function extractPlaceholders(value: string): string[] {
  return Array.from(value.matchAll(/\{(\w+)\}/g), (match) => match[1]).sort();
}

describe('translations', () => {
  it('defines the exact same keys in nl and en dictionaries', () => {
    const nlKeys = Object.keys(nl).sort();
    const enKeys = Object.keys(en).sort();

    expect(enKeys).toEqual(nlKeys);
  });

  it('uses matching placeholders across nl and en for every key', () => {
    for (const key of Object.keys(nl) as TranslationKey[]) {
      expect(extractPlaceholders(en[key]), key).toEqual(extractPlaceholders(nl[key]));
    }
  });

  it('interpolates placeholders and keeps unknown placeholders intact', () => {
    expect(translate('nl', 'menu.greeting', { name: 'Emma' })).toBe('Welkom terug Emma!');
    expect(translate('en', 'menu.greeting', { name: 'Emma' })).toBe('Welcome back Emma!');
    expect(translate('en', 'common.estimatedTime', { minutes: 15 })).toBe('Estimated time: 15 min');
    expect(translate('nl', 'modules.countPlural', { visible: 6, total: 8 })).toBe('6 van 8 modules');
    expect(translate('en', 'modules.countPlural', { visible: 6, total: 8 })).toBe('6 of 8 modules');
    expect(translate('en', 'menu.greeting')).toBe('Welcome back {name}!');
  });

  it('localizes known runtime error messages in English while keeping Dutch unchanged', () => {
    expect(localizeErrorMessage('Kan geen verbinding maken met de server.', 'nl')).toBe(
      'Kan geen verbinding maken met de server.',
    );
    expect(localizeErrorMessage('Kan geen verbinding maken met de server.', 'en')).toBe(
      'Cannot connect to the server.',
    );
    expect(localizeErrorMessage('Passkey-verificatie is geannuleerd of verlopen.', 'en')).toBe(
      'Passkey verification was cancelled or expired.',
    );
    expect(localizeErrorMessage('Aangepaste foutmelding', 'en')).toBe('Aangepaste foutmelding');
  });
});
