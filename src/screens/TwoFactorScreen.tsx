import { FormEvent, useRef, useState } from 'react';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { mapAuthError } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { validateTotpCode } from '../utils/validation';

type TwoFactorScreenProps = {
  onBackToLogin?: () => void;
};

export function TwoFactorScreen({ onBackToLogin }: TwoFactorScreenProps) {
  const { verifyTwoFactor, cancelTwoFactor } = useAuth();
  const { language, t } = useTranslation();
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [submitErrorSource, setSubmitErrorSource] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const submitError =
    submitErrorSource !== null ? mapAuthError(submitErrorSource, 'twoFactor', language) : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitErrorSource(null);

    const error = validateTotpCode(code, language);
    if (error) {
      setFieldError(error);
      return;
    }

    setFieldError(undefined);
    setIsSubmitting(true);
    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError(t('error.turnstileNotLoaded'));
      }
      const turnstileToken = await handle.requestToken();
      await verifyTwoFactor(code, turnstileToken);
    } catch (err) {
      setSubmitErrorSource(err);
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
      heroTitle={t('auth.heroTitle')}
      heroSubtitle={t('auth.heroSubtitle')}
    >
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-header">
          <h2 className="form-title">{t('auth.twoFactor.title')}</h2>
          <p className="form-subtitle">{t('auth.twoFactor.subtitle')}</p>
        </div>

        <div className="form-fields">
          <FormField
            testID="totp-input"
            label={t('auth.twoFactor.codeLabel')}
            placeholder={t('auth.twoFactor.codePlaceholder')}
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
            label={t('auth.twoFactor.submit')}
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="back-to-login-link"
            onClick={handleBackPress}
            className="link-button footer-link-wrap footer-link-bold"
          >
            {t('auth.backToLogin')}
          </button>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
