import { FormEvent, useRef, useState } from 'react';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { validateTotpCode } from '../utils/validation';

type TwoFactorScreenProps = {
  onBackToLogin?: () => void;
};

export function TwoFactorScreen({ onBackToLogin }: TwoFactorScreenProps) {
  const { verifyTwoFactor, cancelTwoFactor } = useAuth();
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    const error = validateTotpCode(code);
    if (error) {
      setFieldError(error);
      return;
    }

    setFieldError(undefined);
    setIsSubmitting(true);
    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError('De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.');
      }
      const turnstileToken = await handle.requestToken();
      await verifyTwoFactor(code, turnstileToken);
    } catch (err) {
      setSubmitError(mapAuthError(err, 'twoFactor'));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleBackPress() {
    cancelTwoFactor();
    onBackToLogin?.();
  }

  return (
    <AuthSplitLayout
      heroTitle={'Oefen voor de momenten\ndie je nog niet hebt\nmeegemaakt.'}
      heroSubtitle="Verken situaties rond kraamvrouwen en pasgeborenen. Kies je antwoord, krijg uitleg en reflecteer op je aanpak."
    >
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-header">
          <h2 className="form-title">Tweestapsverificatie (2FA)</h2>
          <p className="form-subtitle">
            Voer de 6-cijferige code uit je authenticator-app in.
          </p>
        </div>

        <div className="form-fields">
          <FormField
            testID="totp-input"
            label="Verificatiecode"
            placeholder="000000"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, '').slice(0, 6));
              if (fieldError) {
                setFieldError(undefined);
              }
            }}
            error={fieldError}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
          />
        </div>

        <TurnstileField ref={turnstileRef} />

        {submitError ? (
          <div data-testid="two-factor-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="verify-button"
            type="submit"
            label="Verifiëren"
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="back-to-login-link"
            onClick={handleBackPress}
            className="link-button footer-link-wrap footer-link-bold"
          >
            Terug naar inloggen
          </button>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
