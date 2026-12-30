import { FormEvent, RefObject, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useTranslation } from '../context/PreferencesContext';
import { ApiError } from '../services/apiClient';
import { mapAuthError, resendVerificationEmail, verifyEmail } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import {
  hasErrors,
  isValidEmail,
  PasswordFieldsErrors,
  validateNewPasswordFields,
} from '../utils/validation';

function requestTurnstileToken(
  turnstileRef: RefObject<TurnstileHandle | null>,
  notLoadedMessage: string,
): Promise<string> {
  const handle = turnstileRef.current;
  if (!handle) {
    return Promise.reject(new TurnstileError(notLoadedMessage));
  }
  return handle.requestToken();
}

type ResendVerificationSectionProps = {
  testId: string;
  title: string;
  subtitle: string;
};

function ResendVerificationSection({ testId, title, subtitle }: ResendVerificationSectionProps) {
  const { language, t } = useTranslation();
  const [email, setEmail] = useState('');
  const [emailErrorKey, setEmailErrorKey] = useState<
    'validation.emailRequired' | 'validation.emailInvalid' | null
  >(null);
  const [resendErrorSource, setResendErrorSource] = useState<unknown>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const isResendingRef = useRef(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const emailError = emailErrorKey ? t(emailErrorKey) : undefined;
  const resendError =
    resendErrorSource !== null
      ? mapAuthError(resendErrorSource, 'resendVerification', language)
      : null;

  async function handleResendSubmit(event: FormEvent) {
    event.preventDefault();
    if (isResendingRef.current) {
      return;
    }
    setResendErrorSource(null);
    setResendSuccess(false);

    const trimmed = email.trim();
    if (trimmed === '') {
      setEmailErrorKey('validation.emailRequired');
      return;
    }
    if (!isValidEmail(trimmed)) {
      setEmailErrorKey('validation.emailInvalid');
      return;
    }
    setEmailErrorKey(null);

    isResendingRef.current = true;
    setIsResending(true);
    try {
      const turnstileToken = await requestTurnstileToken(
        turnstileRef,
        t('error.turnstileNotLoaded'),
      );
      await resendVerificationEmail(trimmed, turnstileToken);
      setResendSuccess(true);
    } catch (err) {
      setResendErrorSource(err);
    } finally {
      isResendingRef.current = false;
      setIsResending(false);
    }
  }

  return (
    <form
      className="form-stack"
      data-testid={testId}
      onSubmit={(event) => void handleResendSubmit(event)}
      noValidate
    >
      <div className="form-header">
        <h2 className="form-title">{title}</h2>
        <p className="form-subtitle">{subtitle}</p>
      </div>

      <div className="form-fields">
        <FormField
          testID="verify-resend-email-input"
          label={t('auth.emailLabel')}
          placeholder={t('auth.emailPlaceholder')}
          type="email"
          autoComplete="email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (emailErrorKey) {
              setEmailErrorKey(null);
            }
            if (resendErrorSource !== null) {
              setResendErrorSource(null);
            }
            if (resendSuccess) {
              setResendSuccess(false);
            }
          }}
          error={emailError}
        />
      </div>

      <TurnstileField ref={turnstileRef} />

      {resendError ? (
        <div data-testid="verify-resend-error" role="alert" className="alert-error">
          {resendError}
        </div>
      ) : null}

      {resendSuccess ? (
        <div data-testid="verify-resend-success" role="status" className="alert-info">
          {t('auth.verify.resendSuccess')}
        </div>
      ) : null}

      <div className="form-actions">
        <PrimaryButton
          testID="verify-resend-button"
          type="submit"
          label={t('auth.verify.resendButton')}
          loading={isResending}
        />

        <Link
          to="/login"
          data-testid="verify-login-link"
          className="link-button footer-link-wrap footer-link-bold"
        >
          {t('auth.goToLogin')}
        </Link>
      </div>
    </form>
  );
}

export function VerifyEmailScreen() {
  const { language, t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') ?? '').trim();

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldsErrors>({});
  const [submitErrorSource, setSubmitErrorSource] = useState<unknown>(null);
  const [isTokenInvalid, setIsTokenInvalid] = useState(false);
  const [showResendForm, setShowResendForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const isSubmittingRef = useRef(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const heroTitle = t('auth.heroTitle');
  const heroSubtitle = t('auth.heroSubtitle');
  const submitError =
    submitErrorSource !== null
      ? mapAuthError(submitErrorSource, 'verifyEmail', language)
      : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmittingRef.current || token === '') {
      return;
    }

    setSubmitErrorSource(null);
    setIsTokenInvalid(false);
    const errors = validateNewPasswordFields(password, passwordConfirm, language);
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const turnstileToken = await requestTurnstileToken(
        turnstileRef,
        t('error.turnstileNotLoaded'),
      );
      await verifyEmail(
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
      setIsTokenInvalid(err instanceof ApiError && err.status === 401);
      setSubmitErrorSource(err);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (token === '') {
    return (
      <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
        <ResendVerificationSection
          testId="verify-token-missing"
          title={t('auth.verify.missingTitle')}
          subtitle={t('auth.verify.missingSubtitle')}
        />
      </AuthSplitLayout>
    );
  }

  if (showResendForm) {
    return (
      <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
        <ResendVerificationSection
          testId="verify-resend-panel"
          title={t('auth.verify.resendTitle')}
          subtitle={t('auth.verify.resendSubtitle')}
        />
      </AuthSplitLayout>
    );
  }

  if (isSuccess) {
    return (
      <AuthSplitLayout heroTitle={heroTitle} heroSubtitle={heroSubtitle}>
        <div className="form-stack" data-testid="verify-success">
          <div className="form-header">
            <h2 className="form-title">{t('auth.verify.successTitle')}</h2>
          </div>

          <div role="status" className="alert-info">
            {t('auth.verify.successBody')}
          </div>

          <div className="form-actions">
            <Link
              to="/login"
              data-testid="verify-login-link"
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
          <h2 className="form-title">{t('auth.verify.title')}</h2>
          <p className="form-subtitle">{t('auth.verify.subtitle')}</p>
        </div>

        <div className="form-fields">
          <FormField
            testID="verify-password-input"
            label={t('auth.passwordLabel')}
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
            testID="verify-password-confirm-input"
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
          <div data-testid="verify-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        {isTokenInvalid ? (
          <button
            type="button"
            data-testid="verify-open-resend-button"
            onClick={() => setShowResendForm(true)}
            className="auth-secondary-button"
          >
            {t('auth.verify.requestNewButton')}
          </button>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="verify-submit-button"
            type="submit"
            label={t('auth.verify.submit')}
            loading={isSubmitting}
          />

          <Link
            to="/login"
            data-testid="verify-login-link"
            className="link-button footer-link-wrap footer-link-bold"
          >
            {t('auth.backToLogin')}
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
