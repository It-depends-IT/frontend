import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { tokens } from '../theme/tokens';
import { hasErrors, RegisterFieldErrors, validateRegisterFields } from '../utils/validation';

type RegisterScreenProps = {
  onNavigateToLogin?: () => void;
  onTwoFactorRequired?: () => void;
};

const HERO_BULLETS = [
  { bold: 'Gebruik je werkmailadres voor je account.' },
  {
    bold: 'Kies een lang, uniek wachtwoord.',
    rest: 'Gebruik het voorbeeld niet als echt wachtwoord.',
  },
  {
    bold: 'Je antwoorden, fouten en oefenroute blijven privé.',
    rest: 'Je leidinggevende ziet alleen of een toegewezen casus gestart of afgerond is.',
  },
  { bold: 'Een afgeronde casus is geen bewijs van bekwaamheid.' },
];

export function RegisterScreen({
  onNavigateToLogin,
  onTwoFactorRequired,
}: RegisterScreenProps) {
  const { registerAccount } = useAuth();
  const [nameFirst, setNameFirst] = useState('');
  const [nameLast, setNameLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setSubmitError(null);

    const errors = validateRegisterFields({
      nameFirst,
      nameLast,
      email,
      password,
      passwordConfirm,
    });
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerAccount({
        name_first: nameFirst,
        name_last: nameLast,
        email,
        password,
      });
      if (result.twoFactorRequired) {
        onTwoFactorRequired?.();
      }
    } catch (err) {
      setSubmitError(mapAuthError(err, 'register'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      heroTitle={'Goed om te weten\nvoordat je begint'}
      heroBullets={HERO_BULLETS}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title} role="heading">
            Account aanmaken
          </Text>
          <Text style={styles.subtitle}>
            Maak een persoonlijk account aan om te beginnen met oefenen!
          </Text>
        </View>

        <View style={styles.fields}>
          <View style={styles.nameRow}>
            <View style={styles.nameCol}>
              <FormField
                testID="name-first-input"
                label="Voornaam"
                placeholder="Je voornaam"
                value={nameFirst}
                onChangeText={(value) => {
                  setNameFirst(value);
                  if (fieldErrors.nameFirst) {
                    setFieldErrors((prev) => ({ ...prev, nameFirst: undefined }));
                  }
                }}
                error={fieldErrors.nameFirst}
                autoComplete="given-name"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </View>
            <View style={styles.nameCol}>
              <FormField
                testID="name-last-input"
                label="Achternaam"
                placeholder="Je achternaam"
                value={nameLast}
                onChangeText={(value) => {
                  setNameLast(value);
                  if (fieldErrors.nameLast) {
                    setFieldErrors((prev) => ({ ...prev, nameLast: undefined }));
                  }
                }}
                error={fieldErrors.nameLast}
                autoComplete="family-name"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </View>
          </View>

          <FormField
            testID="register-email-input"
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

          <FormField
            testID="register-password-input"
            label="Wachtwoord"
            placeholder="Voorbeeld123!"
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
            returnKeyType="next"
          />

          <FormField
            testID="register-password-confirm-input"
            label="Wachtwoord bevestigen"
            placeholder="Herhaal je wachtwoord"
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
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit()}
          />
        </View>

        {submitError ? (
          <View style={styles.errorBox}>
            <Text testID="register-error" role="alert" style={styles.errorText}>
              {submitError}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            testID="register-button"
            label="Account aanmaken"
            loading={isSubmitting}
            onPress={() => void handleSubmit()}
          />

          <Pressable
            testID="login-link"
            role="button"
            onPress={() => onNavigateToLogin?.()}
            style={styles.loginLinkWrap}
          >
            <Text style={styles.loginText}>
              Al een account? <Text style={styles.loginTextBold}>Inloggen</Text>
            </Text>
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
  nameRow: {
    flexDirection: 'row',
    gap: tokens.spacing.md,
  },
  nameCol: {
    flex: 1,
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
  loginLinkWrap: {
    minHeight: tokens.sizes.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginText: {
    ...tokens.typography.small,
    color: tokens.colors.brandPrimary,
    textAlign: 'center',
  },
  loginTextBold: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
