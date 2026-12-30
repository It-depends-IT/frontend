import { FormEvent, useRef, useState } from 'react';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { ForgotPasswordModal } from '../components/ForgotPasswordModal';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { mapSecurityError } from '../services/accountSecurityService';
import { mapAuthError } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { hasErrors, LoginFieldErrors, validateLoginFields } from '../utils/validation';
import { isWebAuthnSupported } from '../utils/webauthn';

type LoginScreenProps = {
  onNavigateToRegister?: () => void;
  onForgotPassword?: () => void;
  onTwoFactorRequired?: () => void;
};

type SubmitErrorState =
  | { kind: 'auth'; error: unknown }
  | { kind: 'security'; error: unknown }
  | null;

export function LoginScreen({
  onNavigateToRegister,
  onForgotPassword,
  onTwoFactorRequired,
}: LoginScreenProps) {
  const { signIn, signInWithPasskey } = useAuth();
  const { language, t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [submitErrorState, setSubmitErrorState] = useState<SubmitErrorState>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);
  const passkeyAvailable = isWebAuthnSupported() && Boolean(signInWithPasskey);

  const submitError = submitErrorState
    ? submitErrorState.kind === 'auth'
      ? mapAuthError(submitErrorState.error, 'login', language)
      : mapSecurityError(submitErrorState.error, language)
    : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitErrorState(null);

    const errors = validateLoginFields(email, password, language);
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
      const result = await signIn(email, password, turnstileToken);
      if (result.twoFactorRequired) {
        onTwoFactorRequired?.();
      }
    } catch (err) {
      setSubmitErrorState({ kind: 'auth', error: err });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleForgotPasswordPress() {
    setSubmitErrorState(null);
    if (onForgotPassword) {
      onForgotPassword();
      return;
    }
    setShowForgotPassword(true);
  }

  function handleRegisterPress() {
    setSubmitErrorState(null);
    onNavigateToRegister?.();
  }

  async function handlePasskeySignIn() {
    if (!signInWithPasskey || isSubmitting || isPasskeyLoading) {
      return;
    }
    setSubmitErrorState(null);
    setFieldErrors({});
    setIsPasskeyLoading(true);
    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError(t('error.turnstileNotLoaded'));
      }
      await signInWithPasskey(() => handle.requestToken());
    } catch (err) {
      setSubmitErrorState({ kind: 'security', error: err });
    } finally {
      setIsPasskeyLoading(false);
    }
  }

  return (
    <AuthSplitLayout
      heroTitle={t('auth.heroTitle')}
      heroSubtitle={t('auth.heroSubtitle')}
    >
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-header">
          <h2 className="form-title">{t('auth.login.title')}</h2>
          <p className="form-subtitle">{t('auth.login.subtitle')}</p>
        </div>

        <div className="form-fields">
          <FormField
            testID="email-input"
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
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

          <div className="password-group">
            <FormField
              testID="password-input"
              label={t('auth.passwordLabel')}
              placeholder={t('auth.passwordPlaceholder')}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              error={fieldErrors.password}
              secureTextEntry
              autoComplete="current-password"
            />

            <button
              type="button"
              data-testid="forgot-password-link"
              onClick={handleForgotPasswordPress}
              className="link-button forgot-link-wrap"
            >
              {t('auth.login.forgotPassword')}
            </button>
          </div>
        </div>

        <TurnstileField ref={turnstileRef} />

        {submitError ? (
          <div data-testid="login-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="login-button"
            type="submit"
            label={t('auth.login.submit')}
            loading={isSubmitting}
            disabled={isPasskeyLoading}
          />

          <button
            type="button"
            data-testid="register-link"
            onClick={handleRegisterPress}
            className="link-button footer-link-wrap"
          >
            <span>{t('auth.login.noAccount')}</span>
            <span className="footer-link-bold">{t('auth.login.register')}</span>
          </button>

          {passkeyAvailable ? (
            <button
              type="button"
              data-testid="passkey-login-button"
              disabled={isSubmitting || isPasskeyLoading}
              onClick={() => void handlePasskeySignIn()}
              className="link-button passkey-login-link"
            >
              {isPasskeyLoading ? t('auth.login.passkeyLoading') : t('auth.login.passkey')}
            </button>
          ) : null}
        </div>
      </form>

      <ForgotPasswordModal
        visible={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </AuthSplitLayout>
  );
}
