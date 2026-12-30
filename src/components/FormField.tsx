import { InputHTMLAttributes, useId, useState } from 'react';

import { useTranslation } from '../context/PreferencesContext';

type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | null;
  secureTextEntry?: boolean;
  autoComplete?: InputHTMLAttributes<HTMLInputElement>['autoComplete'];
  type?: InputHTMLAttributes<HTMLInputElement>['type'];
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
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
  type = 'text',
  inputMode,
  maxLength,
  testID,
}: FormFieldProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const hasError = Boolean(error);
  const effectiveType = secureTextEntry ? (isPasswordVisible ? 'text' : 'password') : type;

  return (
    <div className="field-wrapper">
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>

      <div className={`field-input-container ${hasError ? 'field-input-container--error' : ''}`}>
        <input
          id={inputId}
          data-testid={testID}
          type={effectiveType}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          maxLength={maxLength}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          onChange={(event) => onChangeText(event.target.value)}
          className="field-input"
        />

        {secureTextEntry ? (
          <button
            type="button"
            data-testid={testID ? `${testID}-toggle` : undefined}
            aria-label={
              isPasswordVisible ? t('formField.hidePasswordAria') : t('formField.showPasswordAria')
            }
            onClick={() => setIsPasswordVisible((prev) => !prev)}
            className="field-toggle"
          >
            {isPasswordVisible ? t('formField.hidePassword') : t('formField.showPassword')}
          </button>
        ) : null}
      </div>

      {hasError ? (
        <p
          id={errorId}
          data-testid={testID ? `${testID}-error` : undefined}
          role="alert"
          className="field-error"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
