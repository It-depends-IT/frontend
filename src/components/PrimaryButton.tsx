import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { tokens } from '../theme/tokens';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link';
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
};

export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  testID,
}: PrimaryButtonProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isInactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      role="button"
      aria-disabled={isInactive}
      disabled={isInactive}
      onPress={onPress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'primary' && pressed && !isInactive && styles.primaryPressed,
        variant === 'primary' && isInactive && styles.primaryDisabled,
        variant === 'secondary' && styles.secondary,
        variant === 'link' && styles.link,
        isFocused && styles.focused,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? tokens.colors.textInverse : tokens.colors.brandPrimary}
        />
      ) : (
        <Text
          style={[
            styles.label,
            variant === 'primary' && styles.labelPrimary,
            variant === 'secondary' && styles.labelSecondary,
            variant === 'link' && styles.labelLink,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    minHeight: tokens.sizes.minTouchTarget,
    borderRadius: tokens.radii.m,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: tokens.colors.brandPrimary,
  },
  primaryPressed: {
    backgroundColor: tokens.colors.brandPrimaryPressed,
  },
  primaryDisabled: {
    backgroundColor: tokens.colors.brandPrimaryDisabled,
  },
  secondary: {
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
  },
  link: {
    backgroundColor: 'transparent',
    paddingHorizontal: tokens.spacing.sm,
  },
  focused: {
    borderWidth: 2,
    borderColor: tokens.colors.focusRing,
  },
  label: {
    ...tokens.typography.bodyStrong,
    textAlign: 'center',
  },
  labelPrimary: {
    color: tokens.colors.textInverse,
  },
  labelSecondary: {
    color: tokens.colors.textPrimary,
  },
  labelLink: {
    ...tokens.typography.small,
    fontWeight: '700',
    color: tokens.colors.brandPrimary,
    textDecorationLine: 'underline',
  },
});
