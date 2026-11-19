import { render, screen, userEvent } from '@testing-library/react-native';

import { ForgotPasswordModal } from '../src/components/ForgotPasswordModal';

describe('ForgotPasswordModal', () => {
  it('validates email and shows non-enumerating confirmation on submit', async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(<ForgotPasswordModal visible onClose={onClose} />);

    await user.press(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul je e-mailadres in.',
    );

    await user.type(screen.getByTestId('forgot-email-input'), 'geen-email');
    await user.press(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );

    await user.clear(screen.getByTestId('forgot-email-input'));
    await user.type(screen.getByTestId('forgot-email-input'), 'emma@umcg.nl');
    await user.press(screen.getByTestId('forgot-submit-button'));

    expect(screen.getByTestId('forgot-success')).toHaveTextContent(
      'Herstelaanvraag verwerkt. Controleer je inbox en ongewenste e-mail.',
    );

    await user.press(screen.getByTestId('forgot-close-link'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
