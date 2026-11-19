import { useId, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';

import { tokens } from '../theme/tokens';

type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | null;
  secureTextEntry?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  testID?: string;
};

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry = false,
  autoComplete,
  keyboardType,
  autoCapitalize = 'none',
  returnKeyType,
  onSubmitEditing,
  testID,
}: FormFieldProps) {
  const inputId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isToggleFocused, setIsToggleFocused] = useState(false);

  const hasError = Boolean(error);
  const effectiveSecure = secureTextEntry && !isPasswordVisible;

  return (
    <View style={styles.wrapper}>
      <Text nativeID={inputId} style={styles.label}>
        {label}
      </Text>

      <View
        style={[
          styles.inputContainer,
          isFocused && styles.inputContainerFocused,
          hasError && styles.inputContainerError,
        ]}
      >
        <TextInput
          testID={testID}
          aria-label={label}
          aria-labelledby={inputId}
          placeholder={placeholder}
          placeholderTextColor={tokens.colors.textPlaceholder}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={effectiveSecure}
          autoComplete={autoComplete}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[styles.input, Platform.OS === 'web' && webNoOutlineStyle]}
        />

        {secureTextEntry ? (
          <Pressable
            testID={testID ? `${testID}-toggle` : undefined}
            role="button"
            aria-label={isPasswordVisible ? 'Verberg wachtwoord' : 'Toon wachtwoord'}
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            onFocus={() => setIsToggleFocused(true)}
            onBlur={() => setIsToggleFocused(false)}
            style={[
              styles.toggleButton,
              isToggleFocused && styles.toggleFocused,
              Platform.OS === 'web' && webNoOutlineStyle,
            ]}
          >
            <Text style={styles.toggleText}>{isPasswordVisible ? 'Verberg' : 'Toon'}</Text>
          </Pressable>
        ) : null}
      </View>

      {hasError ? (
        <Text
          testID={testID ? `${testID}-error` : undefined}
          role="alert"
          style={styles.errorText}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const webNoOutlineStyle = {
  outlineStyle: 'none',
  outlineWidth: 0,
} as never;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: tokens.spacing.sm,
  },
  label: {
    ...tokens.typography.smallStrong,
    color: tokens.colors.textPrimary,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: tokens.sizes.inputHeight,
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.m,
    paddingLeft: 16,
    paddingRight: 8,
  },
  inputContainerFocused: {
    borderWidth: 2,
    borderColor: tokens.colors.focusRing,
  },
  inputContainerError: {
    borderWidth: 2,
    borderColor: tokens.colors.error,
  },
  input: {
    flex: 1,
    minHeight: tokens.sizes.inputHeight - 4,
    ...tokens.typography.body,
    color: tokens.colors.textPrimary,
    paddingVertical: tokens.spacing.sm,
  },
  toggleButton: {
    minWidth: tokens.sizes.minTouchTarget,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radii.m - 4,
  },
  toggleFocused: {
    borderWidth: 2,
    borderColor: tokens.colors.focusRing,
  },
  toggleText: {
    ...tokens.typography.captionBold,
    color: tokens.colors.brandPrimary,
  },
  errorText: {
    ...tokens.typography.small,
    color: tokens.colors.error,
  },
});
