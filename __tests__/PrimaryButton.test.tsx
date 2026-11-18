import { render, screen, userEvent } from '@testing-library/react-native';

import { PrimaryButton } from '../src/components/PrimaryButton';

describe('PrimaryButton', () => {
  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();

    await render(<PrimaryButton label="Inloggen" onPress={onPress} />);
    await user.press(screen.getByRole('button', { name: 'Inloggen' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled or loading', async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();

    const { rerender } = await render(
      <PrimaryButton label="Inloggen" onPress={onPress} disabled testID="btn" />,
    );
    await user.press(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();

    await rerender(<PrimaryButton label="Inloggen" onPress={onPress} loading testID="btn" />);
    await user.press(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
