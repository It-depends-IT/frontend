import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FormField } from '../src/components/FormField';

describe('FormField', () => {
  it('renders its label, updates text, and shows validation errors', async () => {
    const onChangeText = vi.fn();
    const user = userEvent.setup();

    render(
      <FormField
        label="E-mailadres"
        placeholder="voorbeeld@umcg.nl"
        value=""
        onChangeText={onChangeText}
        error="Vul een geldig e-mailadres in."
        testID="email-field"
      />,
    );

    expect(screen.getByText('E-mailadres')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Vul een geldig e-mailadres in.');

    await user.type(screen.getByTestId('email-field'), 'nina@umcg.nl');
    expect(onChangeText).toHaveBeenCalled();
  });

  it('toggles password visibility when secureTextEntry is enabled', async () => {
    const user = userEvent.setup();

    render(
      <FormField
        label="Wachtwoord"
        value="geheim123"
        onChangeText={vi.fn()}
        secureTextEntry
        testID="password-field"
      />,
    );

    const input = screen.getByTestId('password-field');
    expect(input).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Toon wachtwoord' }));
    expect(screen.getByTestId('password-field')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Verberg wachtwoord' })).toBeInTheDocument();
  });
});
