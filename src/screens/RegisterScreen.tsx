import { FormEvent, RefObject, useRef, useState } from 'react';

import { AuthSplitLayout, HeroBullet } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useTranslation } from '../context/PreferencesContext';
import { ApiError } from '../services/apiClient';
import { mapAuthError, register, resendVerificationEmail } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import {
  hasErrors,
  isValidEmail,
  RegisterFieldErrors,
  validateRegisterFields,
} from '../utils/validation';

type RegisterScreenProps = {
  onNavigateToLogin?: () => void;
};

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

export function RegisterScreen({ onNavigateToLogin }: RegisterScreenProps) {
  const { language, t } = useTranslation();
  const [nameFirst, setNameFirst] = useState('');
  const [nameLast, setNameLast] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [submitErrorSource, setSubmitErrorSource] = useState<unknown>(null);
  const [isConflictError, setIsConflictError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resendMode, setResendMode] = useState(false);
  const [resendEmailErrorKey, setResendEmailErrorKey] = useState<
    'validation.workEmailRequired' | 'validation.emailInvalid' | null
  >(null);
  const [resendErrorSource, setResendErrorSource] = useState<unknown>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const isSubmittingRef = useRef(false);
  const isResendingRef = useRef(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const registerBullets: HeroBullet[] = [
    { bold: t('auth.register.bullet1Bold') },
    { bold: t('auth.register.bullet2Bold'), rest: t('auth.register.bullet2Rest') },
    { bold: t('auth.register.bullet3Bold'), rest: t('auth.register.bullet3Rest') },
    { bold: t('auth.register.bullet4Bold') },
  ];

  const submitError =
    submitErrorSource !== null ? mapAuthError(submitErrorSource, 'register', language) : null;
  const resendError =
    resendErrorSource !== null
      ? mapAuthError(resendErrorSource, 'resendVerification', language)
      : null;
  const resendEmailError = resendEmailErrorKey ? t(resendEmailErrorKey) : undefined;

  function openResendMode() {
    setSubmitErrorSource(null);
    setIsConflictError(false);
    setResendEmailErrorKey(null);
    setResendErrorSource(null);
    setResendSuccess(false);
    setResendMode(true);
  }

  function closeResendMode() {
    setResendEmailErrorKey(null);
    setResendErrorSource(null);
    setResendSuccess(false);
    setResendMode(false);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }
    setSubmitErrorSource(null);
    setIsConflictError(false);

    const errors = validateRegisterFields(
      {
        nameFirst,
        nameLast,
        email,
      },
      language,
    );
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    const trimmedEmail = email.trim();
    const trimmedFirst = nameFirst.trim();
    const trimmedLast = nameLast.trim();
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const turnstileToken = await requestTurnstileToken(
        turnstileRef,
        t('error.turnstileNotLoaded'),
      );
      await register(
        {
          email: trimmedEmail,
          ...(trimmedFirst ? { name_first: trimmedFirst } : {}),
          ...(trimmedLast ? { name_last: trimmedLast } : {}),
        },
        turnstileToken,
      );
      setRegisteredEmail(trimmedEmail);
      setResendErrorSource(null);
      setResendSuccess(false);
    } catch (err) {
      setIsConflictError(err instanceof ApiError && err.status === 409);
      setSubmitErrorSource(err);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function sendVerificationEmail(targetEmail: string, validateEmail: boolean) {
    if (isResendingRef.current) {
      return;
    }
    setResendErrorSource(null);
    setResendSuccess(false);

    const trimmed = targetEmail.trim();
    if (validateEmail) {
      if (trimmed === '') {
        setResendEmailErrorKey('validation.workEmailRequired');
        return;
      }
      if (!isValidEmail(trimmed)) {
        setResendEmailErrorKey('validation.emailInvalid');
        return;
      }
      setResendEmailErrorKey(null);
    }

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

  if (registeredEmail !== null) {
    return (
      <AuthSplitLayout
        heroTitle={t('auth.register.heroTitle')}
        heroBullets={registerBullets}
      >
        <div className="form-stack" data-testid="register-success">
          <div className="form-header">
            <h2 className="form-title">{t('auth.register.successTitle')}</h2>
          </div>

          <div role="status" className="alert-info">
            {t('auth.register.successBody', { email: registeredEmail })}
          </div>

          <TurnstileField ref={turnstileRef} />

          {resendError ? (
            <div data-testid="register-resend-error" role="alert" className="alert-error">
              {resendError}
            </div>
          ) : null}

          {resendSuccess ? (
            <div data-testid="register-resend-success" role="status" className="alert-info">
              {t('auth.register.resendSuccess')}
            </div>
          ) : null}

          <div className="form-actions">
            <button
              type="button"
              data-testid="register-resend-button"
              aria-busy={isResending}
              disabled={isResending}
              onClick={() => void sendVerificationEmail(registeredEmail, false)}
              className="auth-secondary-button"
            >
              {isResending ? (
                <span className="spinner-inline spinner-inline--dark" aria-hidden="true" />
              ) : (
                t('auth.register.resendButton')
              )}
            </button>

            <PrimaryButton
              testID="login-link"
              label={t('auth.goToLogin')}
              onPress={() => onNavigateToLogin?.()}
            />
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  if (resendMode) {
    return (
      <AuthSplitLayout
        heroTitle={t('auth.register.heroTitle')}
        heroBullets={registerBullets}
      >
        <form
          className="form-stack form-stack--compact"
          onSubmit={(event) => {
            event.preventDefault();
            void sendVerificationEmail(email, true);
          }}
          noValidate
        >
          <div className="form-header">
            <h2 className="form-title">{t('auth.register.resendTitle')}</h2>
            <p className="form-subtitle">{t('auth.register.resendSubtitle')}</p>
          </div>

          <div className="form-fields form-fields--compact">
            <FormField
              testID="register-resend-email-input"
              label={t('auth.emailLabel')}
              placeholder={t('auth.emailPlaceholder')}
              type="email"
              autoComplete="email"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (resendEmailErrorKey) {
                  setResendEmailErrorKey(null);
                }
                if (resendErrorSource !== null) {
                  setResendErrorSource(null);
                }
                if (resendSuccess) {
                  setResendSuccess(false);
                }
              }}
              error={resendEmailError}
            />
          </div>

          <TurnstileField ref={turnstileRef} />

          {resendError ? (
            <div data-testid="register-resend-error" role="alert" className="alert-error">
              {resendError}
            </div>
          ) : null}

          {resendSuccess ? (
            <div data-testid="register-resend-success" role="status" className="alert-info">
              {t('auth.register.resendFormSuccess')}
            </div>
          ) : null}

          <div className="form-actions">
            <PrimaryButton
              testID="register-resend-button"
              type="submit"
              label={t('auth.register.resendButton')}
              loading={isResending}
            />

            <button
              type="button"
              data-testid="back-to-register-link"
              onClick={closeResendMode}
              className="link-button footer-link-wrap footer-link-bold"
            >
              {t('auth.register.backToRegister')}
            </button>

            <button
              type="button"
              data-testid="login-link"
              onClick={() => onNavigateToLogin?.()}
              className="link-button footer-link-wrap"
            >
              <span>{t('auth.register.hasAccount')}</span>
              <span className="footer-link-bold">{t('auth.login.submit')}</span>
            </button>
          </div>
        </form>
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout
      heroTitle={t('auth.register.heroTitle')}
      heroBullets={registerBullets}
    >
      <form
        className="form-stack form-stack--compact"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="form-header">
          <h2 className="form-title">{t('auth.register.title')}</h2>
          <p className="form-subtitle">{t('auth.register.subtitle')}</p>
        </div>

        <div className="form-fields form-fields--compact">
          <div className="form-row">
            <FormField
              testID="name-first-input"
              label={t('auth.register.firstNameLabel')}
              placeholder={t('auth.register.firstNamePlaceholder')}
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
              label={t('auth.register.lastNameLabel')}
              placeholder={t('auth.register.lastNamePlaceholder')}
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
              if (isConflictError) {
                setIsConflictError(false);
              }
            }}
            error={fieldErrors.email}
          />
        </div>

        <TurnstileField ref={turnstileRef} />

        {submitError ? (
          <div data-testid="register-error" role="alert" className="alert-error">
            {submitError}
          </div>
        ) : null}

        {isConflictError ? (
          <button
            type="button"
            data-testid="open-resend-link"
            onClick={openResendMode}
            className="auth-secondary-button"
          >
            {t('auth.register.resendButton')}
          </button>
        ) : null}

        <div className="form-actions">
          <PrimaryButton
            testID="register-button"
            type="submit"
            label={t('auth.register.submit')}
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="login-link"
            onClick={() => {
              setSubmitErrorSource(null);
              setIsConflictError(false);
              onNavigateToLogin?.();
            }}
            className="link-button footer-link-wrap"
          >
            <span>{t('auth.register.hasAccount')}</span>
            <span className="footer-link-bold">{t('auth.login.submit')}</span>
          </button>

          {!isConflictError ? (
            <button
              type="button"
              data-testid="open-resend-link"
              onClick={openResendMode}
              className="link-button footer-link-wrap footer-link-bold"
            >
              {t('auth.register.openResend')}
            </button>
          ) : null}
        </div>
      </form>
    </AuthSplitLayout>
  );
}
