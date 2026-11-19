import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { ForgotPasswordModal } from '../components/ForgotPasswordModal';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { tokens } from '../theme/tokens';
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
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setSubmitError(null);
    setInfoMessage(null);

    const errors = validateLoginFields(email, password);
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn(email, password);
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
    if (onNavigateToRegister) {
      onNavigateToRegister();
      return;
    }
    setInfoMessage('Het registratiescherm wordt in de volgende stap toegevoegd.');
  }

  return (
    <AuthSplitLayout
      heroTitle={'Oefen voor de momenten\ndie je nog niet hebt\nmeegemaakt.'}
      heroSubtitle="Verken situaties rond kraamvrouwen en pasgeborenen. Kies je antwoord, krijg uitleg en reflecteer op je aanpak."
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title} role="heading">
            Inloggen
          </Text>
          <Text style={styles.subtitle}>Log in om verder te gaan.</Text>
        </View>

        <View style={styles.fields}>
          <FormField
            testID="email-input"
            label="E-mailadres"
            placeholder="voorbeeld@umcg.nl"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={fieldErrors.email}
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
          />

          <View style={styles.passwordGroup}>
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
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit()}
            />

            <Pressable
              testID="forgot-password-link"
              role="button"
              onPress={handleForgotPasswordPress}
              style={styles.forgotLinkWrap}
            >
              <Text style={styles.forgotLink}>Wachtwoord vergeten?</Text>
            </Pressable>
          </View>
        </View>

        {submitError ? (
          <View style={styles.errorBox}>
            <Text testID="login-error" role="alert" style={styles.errorText}>
              {submitError}
            </Text>
          </View>
        ) : null}

        {infoMessage ? (
          <View style={styles.infoBox}>
            <Text testID="login-info" role="status" style={styles.infoText}>
              {infoMessage}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            testID="login-button"
            label="Inloggen"
            loading={isSubmitting}
            onPress={() => void handleSubmit()}
          />

          <Pressable
            testID="register-link"
            role="button"
            onPress={handleRegisterPress}
            style={styles.registerLinkWrap}
          >
            <Text style={styles.registerText}>
              Nog geen account? <Text style={styles.registerTextBold}>Registreren</Text>
            </Text>
          </Pressable>
        </View>
      </View>
      <ForgotPasswordModal
        visible={showForgotPassword}
        onClose={() => setShowForgotPassword(false)}
      />
    </AuthSplitLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: tokens.spacing.xl,
  },
  header: {
    gap: tokens.spacing.sm,
  },
  title: {
    ...tokens.typography.h1,
    color: tokens.colors.textPrimary,
  },
  subtitle: {
    ...tokens.typography.body,
    color: tokens.colors.textSecondary,
  },
  fields: {
    gap: tokens.spacing.lg,
  },
  passwordGroup: {
    gap: tokens.spacing.xs,
  },
  forgotLinkWrap: {
    minHeight: 36,
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  forgotLink: {
    ...tokens.typography.captionBold,
    color: tokens.colors.brandPrimary,
    textDecorationLine: 'underline',
  },
  errorBox: {
    backgroundColor: tokens.colors.errorBackground,
    borderWidth: 1,
    borderColor: tokens.colors.error,
    borderRadius: tokens.radii.m,
    padding: tokens.spacing.md,
  },
  errorText: {
    ...tokens.typography.small,
    color: tokens.colors.error,
  },
  infoBox: {
    backgroundColor: tokens.colors.brandHero,
    borderWidth: 1,
    borderColor: tokens.colors.borderDefault,
    borderRadius: tokens.radii.m,
    padding: tokens.spacing.md,
  },
  infoText: {
    ...tokens.typography.small,
    color: tokens.colors.textPrimary,
  },
  actions: {
    gap: tokens.spacing.md,
  },
  registerLinkWrap: {
    minHeight: tokens.sizes.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerText: {
    ...tokens.typography.small,
    color: tokens.colors.brandPrimary,
    textAlign: 'center',
  },
  registerTextBold: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
