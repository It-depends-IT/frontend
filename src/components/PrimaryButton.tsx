type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
};

export function PrimaryButton({
  label,
  onPress,
  type = 'button',
  disabled = false,
  loading = false,
  testID,
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      data-testid={testID}
      aria-busy={loading}
      disabled={isDisabled}
      onClick={onPress}
      className="primary-button"
    >
      {loading ? <span className="spinner-inline" aria-hidden="true" /> : label}
    </button>
  );
}
