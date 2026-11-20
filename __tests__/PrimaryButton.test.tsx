import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PrimaryButton } from '../src/components/PrimaryButton';

describe('PrimaryButton', () => {
  it('calls onPress when pressed', async () => {
    const onPress = vi.fn();
    const user = userEvent.setup();

    render(<PrimaryButton label="Inloggen" onPress={onPress} />);
    await user.click(screen.getByRole('button', { name: 'Inloggen' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled or loading', async () => {
    const onPress = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <PrimaryButton label="Inloggen" onPress={onPress} disabled testID="btn" />,
    );
    await user.click(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();

    rerender(<PrimaryButton label="Inloggen" onPress={onPress} loading testID="btn" />);
    await user.click(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
