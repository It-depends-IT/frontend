import { FormEvent, useCallback, useRef, useState } from 'react';

import { FormField } from './FormField';
import { PrimaryButton } from './PrimaryButton';
import { TurnstileField, TurnstileHandle } from './TurnstileField';
import { useTranslation } from '../context/PreferencesContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { mapAuthError, requestPasswordReset } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { isValidEmail } from '../utils/validation';

type ForgotPasswordModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function ForgotPasswordModal({ visible, onClose }: ForgotPasswordModalProps) {
  const { language, t } = useTranslation();
  const [email, setEmail] = useState('');
  const [errorKey, setErrorKey] = useState<'validation.emailRequired' | 'validation.emailInvalid' | null>(null);
  const [submitErrorSource, setSubmitErrorSource] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  const handleClose = useCallback(() => {
    if (isSubmittingRef.current) {
      return;
    }
    setEmail('');
    setErrorKey(null);
    setSubmitErrorSource(null);
    setSubmitted(false);
    onClose();
  }, [onClose]);

  useFocusTrap(modalRef, visible, handleClose);

  if (!visible) {
    return null;
  }

  const error = errorKey ? t(errorKey) : undefined;
  const submitError =
    submitErrorSource !== null ? mapAuthError(submitErrorSource, 'forgotPassword', language) : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }
    setSubmitErrorSource(null);

    const trimmed = email.trim();
    if (trimmed === '') {
      setErrorKey('validation.emailRequired');
      setSubmitted(false);
      return;
    }
    if (!isValidEmail(trimmed)) {
      setErrorKey('validation.emailInvalid');
      setSubmitted(false);
      return;
    }

    setErrorKey(null);
    setSubmitted(false);
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError(t('error.turnstileNotLoaded'));
      }
      const turnstileToken = await handle.requestToken();
      await requestPasswordReset(trimmed, turnstileToken);
      setSubmitted(true);
    } catch (err) {
      setSubmitted(false);
      setSubmitErrorSource(err);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-modal-title"
        data-testid="forgot-password-modal"
        className="modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="forgot-modal-title" className="modal-title">
          {t('auth.forgot.title')}
        </h2>
        <p className="form-subtitle">{t('auth.forgot.subtitle')}</p>

        <form
          className="form-stack form-stack--compact"
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
        >
          <FormField
            testID="forgot-email-input"
            label={t('auth.emailLabel')}
            placeholder={t('auth.forgot.emailPlaceholder')}
            type="email"
            autoComplete="email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (errorKey) {
                setErrorKey(null);
              }
              if (submitErrorSource !== null) {
                setSubmitErrorSource(null);
              }
              if (submitted) {
                setSubmitted(false);
              }
            }}
            error={error}
          />

          <p className="modal-helper">{t('auth.forgot.helper')}</p>

          <TurnstileField ref={turnstileRef} />

          {submitError ? (
            <div data-testid="forgot-error" role="alert" className="alert-error">
              {submitError}
            </div>
          ) : null}

          {submitted ? (
            <div data-testid="forgot-success" role="status" className="alert-info">
              {t('auth.forgot.success')}
            </div>
          ) : null}

          <PrimaryButton
            testID="forgot-submit-button"
            type="submit"
            label={t('auth.forgot.submit')}
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="forgot-close-link"
            disabled={isSubmitting}
            onClick={handleClose}
            className="link-button modal-close-link"
          >
            {t('auth.backToLogin')}
          </button>
        </form>
      </div>
    </div>
  );
}
