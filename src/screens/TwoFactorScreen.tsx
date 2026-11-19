import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { tokens } from '../theme/tokens';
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

  async function handleSubmit() {
    setSubmitError(null);

    const error = validateTotpCode(code);
    if (error) {
      setFieldError(error);
      return;
    }

    setFieldError(undefined);
    setIsSubmitting(true);
    try {
      await verifyTwoFactor(code);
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
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title} role="heading">
            Tweestapsverificatie (2FA)
          </Text>
          <Text style={styles.subtitle}>
            Voer de 6-cijferige code uit je authenticator-app in.
          </Text>
        </View>

        <View style={styles.fields}>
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
            keyboardType="number-pad"
            autoComplete="one-time-code"
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit()}
          />
        </View>

        {submitError ? (
          <View style={styles.errorBox}>
            <Text testID="two-factor-error" role="alert" style={styles.errorText}>
              {submitError}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            testID="verify-button"
            label="Verifiëren"
            loading={isSubmitting}
            onPress={() => void handleSubmit()}
          />

          <Pressable
            testID="back-to-login-link"
            role="button"
            onPress={handleBackPress}
            style={styles.backLinkWrap}
          >
            <Text style={styles.backLinkText}>Terug naar inloggen</Text>
          </Pressable>
        </View>
      </View>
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
  actions: {
    gap: tokens.spacing.md,
  },
  backLinkWrap: {
    minHeight: tokens.sizes.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backLinkText: {
    ...tokens.typography.small,
    color: tokens.colors.brandPrimary,
    fontWeight: '700',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
});
