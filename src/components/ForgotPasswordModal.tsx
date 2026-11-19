import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { FormField } from './FormField';
import { PrimaryButton } from './PrimaryButton';
import { tokens } from '../theme/tokens';
import { isValidEmail } from '../utils/validation';

type ForgotPasswordModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function ForgotPasswordModal({ visible, onClose }: ForgotPasswordModalProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit() {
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

  function handleClose() {
    setEmail('');
    setError(undefined);
    setSubmitted(false);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.card} testID="forgot-password-modal">
          <Text style={styles.title} role="heading">
            Wachtwoord vergeten?
          </Text>
          <Text style={styles.subtitle}>
            Vul je e-mailadres in om een herstellink aan te vragen.
          </Text>

          <FormField
            testID="forgot-email-input"
            label="E-mailadres"
            placeholder="naam@voorbeeld.nl"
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
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          <Text style={styles.helper}>
            Als er een account bestaat, ontvang je een e-mail. Controleer ook je ongewenste e-mail.
          </Text>

          {submitted ? (
            <View style={styles.successBox}>
              <Text testID="forgot-success" role="status" style={styles.successText}>
                Herstelaanvraag verwerkt. Controleer je inbox en ongewenste e-mail.
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            testID="forgot-submit-button"
            label="Herstellink aanvragen"
            onPress={handleSubmit}
          />

          <Pressable
            testID="forgot-close-link"
            role="button"
            onPress={handleClose}
            style={styles.closeWrap}
          >
            <Text style={styles.closeText}>Terug naar inloggen</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 33, 24, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderDefault,
    borderRadius: tokens.radii.l,
    padding: 28,
    gap: tokens.spacing.lg,
  },
  title: {
    ...tokens.typography.h2,
    color: tokens.colors.textPrimary,
  },
  subtitle: {
    ...tokens.typography.body,
    color: tokens.colors.textSecondary,
  },
  helper: {
    ...tokens.typography.small,
    color: tokens.colors.textSecondary,
  },
  successBox: {
    backgroundColor: tokens.colors.brandHero,
    borderWidth: 1,
    borderColor: tokens.colors.borderDefault,
    borderRadius: tokens.radii.m,
    padding: tokens.spacing.md,
  },
  successText: {
    ...tokens.typography.small,
    color: tokens.colors.textPrimary,
  },
  closeWrap: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  closeText: {
    ...tokens.typography.small,
    color: tokens.colors.brandPrimary,
    textDecorationLine: 'underline',
  },
});
