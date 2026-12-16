type ArrowSelectorProps = {
  label: string;
  value: string;
  positionText?: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  disabled?: boolean;
  size?: 'default' | 'compact';
  testIdPrefix: string;
};

// Reusable horizontal arrow selector with fixed-width value slot so switching options never shifts layout.
export function ArrowSelector({
  label,
  value,
  positionText,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  disabled = false,
  size = 'default',
  testIdPrefix,
}: ArrowSelectorProps) {
  const rootClassName =
    size === 'compact'
      ? 'arrow-selector arrow-selector--compact'
      : 'arrow-selector arrow-selector--default';

  return (
    <div className={rootClassName} role="group" aria-label={label} data-testid={testIdPrefix}>
      <button
        type="button"
        className="arrow-selector-button"
        aria-label={previousLabel}
        data-testid={`${testIdPrefix}-prev`}
        disabled={disabled}
        onClick={onPrevious}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M15 18l-6-6 6-6"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div className="arrow-selector-value-wrap">
        <span className="arrow-selector-value" data-testid={`${testIdPrefix}-value`} title={value}>
          {value}
        </span>
        {positionText ? <span className="arrow-selector-meta">{positionText}</span> : null}
      </div>

      <button
        type="button"
        className="arrow-selector-button"
        aria-label={nextLabel}
        data-testid={`${testIdPrefix}-next`}
        disabled={disabled}
        onClick={onNext}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9 18l6-6-6-6"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
