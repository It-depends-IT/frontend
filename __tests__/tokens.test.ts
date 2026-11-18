import { tokens } from '../src/theme/tokens';

describe('theme tokens', () => {
  it('defines expected Figma colors and minimum accessible target sizes', () => {
    expect(tokens.colors.surfacePage).toBe('#fff9f5');
    expect(tokens.colors.brandHero).toBe('#ffe3c7');
    expect(tokens.colors.brandPrimary).toBe('#b54708');
    expect(tokens.colors.textPrimary).toBe('#2b2118');
    expect(tokens.sizes.inputHeight).toBeGreaterThanOrEqual(48);
    expect(tokens.sizes.minTouchTarget).toBeGreaterThanOrEqual(48);
  });
});
