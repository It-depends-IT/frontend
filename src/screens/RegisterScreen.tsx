import { FormEvent, useRef, useState } from 'react';

import { AuthSplitLayout, HeroBullet } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { hasErrors, RegisterFieldErrors, validateRegisterFields } from '../utils/validation';

const REGISTER_BULLETS: HeroBullet[] = [
  {
    bold: 'Gebruik je werkmailadres voor je account.',
  },
  {
    bold: 'Kies een lang, uniek wachtwoord.',
    rest: 'Gebruik het voorbeeld niet als echt wachtwoord.',
  },
  {
    bold: 'Je antwoorden, fouten en oefenroute blijven privé.',
    rest: 'Je leidinggevende ziet alleen of een toegewezen casus gestart of afgerond is.',
  },
  {
    bold: 'Een afgeronde casus is geen bewijs van bekwaamheid.',
  },
];

type RegisterScreenProps = {
  onNavigateToLogin?: () => void;
  onTwoFactorRequired?: () => void;
};

export function RegisterScreen({
  onNavigateToLogin,
  onTwoFactorRequired,
}: RegisterScreenProps) {
  const { registerAccount } = useAuth();
  const [nameFirst, setNameFirst] = useState('');
  const [nameLast, setNameLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateRegisterFields({
      nameFirst,
      nameLast,
      email,
      password,
      passwordConfirm,
    });
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const requestTurnstileToken = () => {
        const handle = turnstileRef.current;
        if (!handle) {
          return Promise.reject(
            new TurnstileError('De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.'),
          );
        }
        return handle.requestToken();
      };
      const result = await registerAccount(
        {
          name_first: nameFirst,
          name_last: nameLast,
          email,
          password,
        },
        requestTurnstileToken,
      );
      if (result.twoFactorRequired) {
        onTwoFactorRequired?.();
      }
    } catch (err) {
      setSubmitError(mapAuthError(err, 'register'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      heroTitle={'Goed om te weten\nvoordat je begint'}
      heroBullets={REGISTER_BULLETS}
    >
      <form
        className="form-stack form-stack--compact"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="form-header">
          <h2 className="form-title">Account aanmaken</h2>
          <p className="form-subtitle">
            Maak een persoonlijk account aan om te beginnen met oefenen!
          </p>
        </div>

        <div className="form-fields form-fields--compact">
          <div className="form-row">
            <FormField
              testID="name-first-input"
              label="Voornaam"
              placeholder="Je voornaam"
              autoComplete="given-name"
              value={nameFirst}
              onChangeText={(value) => {
                setNameFirst(value);
                if (fieldErrors.nameFirst) {
                  setFieldErrors((prev) => ({ ...prev, nameFirst: undefined }));
                }
              }}
              error={fieldErrors.nameFirst}
            />

            <FormField
              testID="name-last-input"
              label="Achternaam"
              placeholder="Je achternaam"
              autoComplete="family-name"
              value={nameLast}
              onChangeText={(value) => {
                setNameLast(value);
                if (fieldErrors.nameLast) {
                  setFieldErrors((prev) => ({ ...prev, nameLast: undefined }));
                }
              }}
              error={fieldErrors.nameLast}
            />
          </div>

          <FormField
            testID="register-email-input"
            label="E-mailadres"
            placeholder="voorbeeld@umcg.nl"
            type="email"
            autoComplete="email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={fieldErrors.email}
          />

          <FormField
            testID="register-password-input"
            label="Wachtwoord"
            placeholder="Voorbeeld123!"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            secureTextEntry
            autoComplete="new-password"
          />

          <FormField
            testID="register-password-confirm-input"
            label="Wachtwoord bevestigen"
            placeholder="Herhaal je wachtwoord"
            value={passwordConfirm}
            onChangeText={(value) => {
              setPasswordConfirm(value);
              if (fieldErrors.passwordConfirm) {
                setFieldErrors((prev) => ({ ...prev, passwordConfirm: undefined }));
              }
            }}
            error={fieldErrors.passwordConfirm}
            secureTextEntry
            autoComplete="new-password"
          />
        </div>

        <TurnstileField ref={turnstileRef} />

        {submitError ? (
          <div data-testid="register-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="register-button"
            type="submit"
            label="Account aanmaken"
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="login-link"
            onClick={() => {
              setSubmitError(null);
              onNavigateToLogin?.();
            }}
            className="link-button footer-link-wrap"
          >
            <span>Al een account?</span>
            <span className="footer-link-bold">Inloggen</span>
          </button>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
