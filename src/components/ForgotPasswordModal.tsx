import { FormEvent, useCallback, useRef, useState } from 'react';

import { FormField } from './FormField';
import { PrimaryButton } from './PrimaryButton';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { isValidEmail } from '../utils/validation';

type ForgotPasswordModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function ForgotPasswordModal({ visible, onClose }: ForgotPasswordModalProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    setEmail('');
    setError(undefined);
    setSubmitted(false);
    onClose();
  }, [onClose]);

  useFocusTrap(modalRef, visible, handleClose);

  if (!visible) {
    return null;
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (trimmed === '') {
      setError('Vul je e-mailadres in.');
      setSubmitted(false);
      return;
    }
    if (!isValidEmail(trimmed)) {
      setError('Vul een geldig e-mailadres in.');
      setSubmitted(false);
      return;
    }
    setError(undefined);
    setSubmitted(true);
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
          Wachtwoord vergeten?
        </h2>
        <p className="form-subtitle">
          Vul je e-mailadres in om een herstellink aan te vragen.
        </p>

        <form className="form-stack form-stack--compact" onSubmit={handleSubmit} noValidate>
          <FormField
            testID="forgot-email-input"
            label="E-mailadres"
            placeholder="naam@voorbeeld.nl"
            type="email"
            autoComplete="email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (error) {
                setError(undefined);
              }
              if (submitted) {
                setSubmitted(false);
              }
            }}
            error={error}
          />

          <p className="modal-helper">
            Als er een account bestaat, ontvang je een e-mail. Controleer ook je ongewenste e-mail.
          </p>

          {submitted ? (
            <div data-testid="forgot-success" role="status" className="alert-info">
              Herstelaanvraag verwerkt. Controleer je inbox en ongewenste e-mail.
            </div>
          ) : null}

          <PrimaryButton
            testID="forgot-submit-button"
            type="submit"
            label="Herstellink aanvragen"
          />

          <button
            type="button"
            data-testid="forgot-close-link"
            onClick={handleClose}
            className="link-button modal-close-link"
          >
            Terug naar inloggen
          </button>
        </form>
      </div>
    </div>
  );
}
