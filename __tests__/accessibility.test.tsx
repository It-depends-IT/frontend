import { tokens } from '../src/theme/tokens';

function computeContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const toLuminance = (hex: string) => {
    const numeric = Number.parseInt(hex.slice(1), 16);
    const [r, g, b] = [(numeric >> 16) & 255, (numeric >> 8) & 255, numeric & 255].map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.03928
        ? normalized / 12.92
        : Math.pow((normalized + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const l1 = toLuminance(foregroundHex);
  const l2 = toLuminance(backgroundHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Accessibility contrast tokens', () => {
  it('meets WCAG 2.2 AA contrast ratio (>= 4.5:1) for core text tokens', () => {
    expect(computeContrastRatio(tokens.colors.textPrimary, tokens.colors.surfacePage)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.colors.textSecondary, tokens.colors.surfacePage)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.colors.textPlaceholder, tokens.colors.surfaceCard)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.colors.brandPrimary, tokens.colors.surfacePage)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.colors.textInverse, tokens.colors.brandPrimary)).toBeGreaterThanOrEqual(4.5);
    expect(computeContrastRatio(tokens.colors.error, tokens.colors.errorBackground)).toBeGreaterThanOrEqual(4.5);
  });
});
