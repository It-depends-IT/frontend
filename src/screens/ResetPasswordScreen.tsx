import { FormEvent, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useTranslation } from '../context/PreferencesContext';
import { mapAuthError, resetPassword } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import {
  hasErrors,
  PasswordFieldsErrors,
  validateNewPasswordFields,
} from '../utils/validation';

export function ResetPasswordScreen() {
  const { language, t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') ?? '').trim();

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldsErrors>({});
  const [submitErrorSource, setSubmitErrorSource] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const heroTitle = t('auth.heroTitle');
  const heroSubtitle = t('auth.heroSubtitle');
  const submitError =
    submitErrorSource !== null
      ? mapAuthError(submitErrorSource, 'resetPassword', language)
      : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting || token === '') {
      return;
    }

    setSubmitErrorSource(null);
    const errors = validateNewPasswordFields(password, passwordConfirm, language);
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError(t('error.turnstileNotLoaded'));
      }
      const turnstileToken = await handle.requestToken();
      await resetPassword(
        {
          token,
          password,
          password_confirmation: passwordConfirm,
        },
        turnstileToken,
      );
      setPassword('');
      setPasswordConfirm('');
      setIsSuccess(true);
    } catch (err) {
      setSubmitErrorSource(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (token === '') {
    return (
      <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
        <div className="form-stack" data-testid="reset-token-missing">
          <div className="form-header">
            <h2 className="form-title">{t('auth.reset.missingTitle')}</h2>
            <p className="form-subtitle">{t('auth.reset.missingSubtitle')}</p>
          </div>

          <div className="form-actions">
            <Link
              to="/login"
              data-testid="reset-login-link"
              className="primary-button auth-action-link"
            >
              {t('auth.goToLogin')}
            </Link>
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  if (isSuccess) {
    return (
      <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
        <div className="form-stack" data-testid="reset-success">
          <div className="form-header">
            <h2 className="form-title">{t('auth.reset.successTitle')}</h2>
          </div>

          <div role="status" className="alert-info">
            {t('auth.reset.successBody')}
          </div>

          <div className="form-actions">
            <Link
              to="/login"
              data-testid="reset-login-link"
              className="primary-button auth-action-link"
            >
              {t('auth.goToLogin')}
            </Link>
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-header">
          <h2 className="form-title">{t('auth.reset.title')}</h2>
          <p className="form-subtitle">{t('auth.reset.subtitle')}</p>
        </div>

        <div className="form-fields">
          <FormField
            testID="reset-password-input"
            label={t('auth.reset.newPasswordLabel')}
            placeholder={t('auth.passwordMinPlaceholder')}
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
            testID="reset-password-confirm-input"
            label={t('auth.passwordConfirmLabel')}
            placeholder={t('auth.passwordConfirmPlaceholder')}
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
          <div data-testid="reset-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="reset-submit-button"
            type="submit"
            label={t('auth.reset.submit')}
            loading={isSubmitting}
          />

          <Link
            to="/login"
            data-testid="reset-login-link"
            className="link-button footer-link-wrap footer-link-bold"
          >
            {t('auth.backToLogin')}
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
