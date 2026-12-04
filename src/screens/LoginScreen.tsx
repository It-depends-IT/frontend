import { FormEvent, useRef, useState } from 'react';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { ForgotPasswordModal } from '../components/ForgotPasswordModal';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TurnstileField, TurnstileHandle } from '../components/TurnstileField';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { TurnstileError } from '../services/turnstile';
import { hasErrors, LoginFieldErrors, validateLoginFields } from '../utils/validation';

type LoginScreenProps = {
  onNavigateToRegister?: () => void;
  onForgotPassword?: () => void;
  onTwoFactorRequired?: () => void;
};

export function LoginScreen({
  onNavigateToRegister,
  onForgotPassword,
  onTwoFactorRequired,
}: LoginScreenProps) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const turnstileRef = useRef<TurnstileHandle | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateLoginFields(email, password);
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const handle = turnstileRef.current;
      if (!handle) {
        throw new TurnstileError('De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.');
      }
      const turnstileToken = await handle.requestToken();
      const result = await signIn(email, password, turnstileToken);
      if (result.twoFactorRequired) {
        onTwoFactorRequired?.();
      }
    } catch (err) {
      setSubmitError(mapAuthError(err, 'login'));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleForgotPasswordPress() {
    setSubmitError(null);
    if (onForgotPassword) {
      onForgotPassword();
      return;
    }
    setShowForgotPassword(true);
  }

  function handleRegisterPress() {
    setSubmitError(null);
    onNavigateToRegister?.();
  }

  return (
    <AuthSplitLayout
      heroTitle={'Oefen voor de momenten\ndie je nog niet hebt\nmeegemaakt.'}
      heroSubtitle="Verken situaties rond kraamvrouwen en pasgeborenen. Kies je antwoord, krijg uitleg en reflecteer op je aanpak."
    >
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-header">
          <h2 className="form-title">Inloggen</h2>
          <p className="form-subtitle">Log in om verder te gaan.</p>
        </div>

        <div className="form-fields">
          <FormField
            testID="email-input"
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

          <div className="password-group">
            <FormField
              testID="password-input"
              label="Wachtwoord"
              placeholder="Voer je wachtwoord in"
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
              Wachtwoord vergeten?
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
            label="Inloggen"
            loading={isSubmitting}
          />

          <button
            type="button"
            data-testid="register-link"
            onClick={handleRegisterPress}
            className="link-button footer-link-wrap"
          >
            <span>Nog geen account?</span>
            <span className="footer-link-bold">Registreren</span>
          </button>
        </div>
      </form>

      <ForgotPasswordModal
        visible={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </AuthSplitLayout>
  );
}
