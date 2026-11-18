import { render, screen, userEvent } from '@testing-library/react-native';

import { FormField } from '../src/components/FormField';

describe('FormField', () => {
  it('renders its label, updates text, and shows validation errors', async () => {
    const onChangeText = jest.fn();
    const user = userEvent.setup();

    await render(
      <FormField
        label="E-mailadres"
        placeholder="voorbeeld@umcg.nl"
        value=""
        onChangeText={onChangeText}
        error="Vul een geldig e-mailadres in."
        testID="email-field"
      />,
    );

    expect(screen.getByText('E-mailadres')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent('Vul een geldig e-mailadres in.');

    await user.type(screen.getByTestId('email-field'), 'nina@umcg.nl');
    expect(onChangeText).toHaveBeenCalled();
  });

  it('toggles password visibility when secureTextEntry is enabled', async () => {
    const user = userEvent.setup();

    await render(
      <FormField
        label="Wachtwoord"
        value="geheim123"
        onChangeText={jest.fn()}
        secureTextEntry
        testID="password-field"
      />,
    );

    const input = screen.getByTestId('password-field');
    expect(input.props.secureTextEntry).toBe(true);

    await user.press(screen.getByRole('button', { name: 'Toon wachtwoord' }));
    expect(screen.getByTestId('password-field').props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Verberg wachtwoord' })).toBeOnTheScreen();
  });
});
