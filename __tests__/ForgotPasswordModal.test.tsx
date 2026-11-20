import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ForgotPasswordModal } from '../src/components/ForgotPasswordModal';

describe('ForgotPasswordModal', () => {
  it('validates email and shows non-enumerating confirmation on submit', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={onClose} />);

    await user.click(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul je e-mailadres in.',
    );

    await user.type(screen.getByTestId('forgot-email-input'), 'geen-email');
    await user.click(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );

    await user.clear(screen.getByTestId('forgot-email-input'));
    await user.type(screen.getByTestId('forgot-email-input'), 'emma@umcg.nl');
    await user.click(screen.getByTestId('forgot-submit-button'));

    expect(screen.getByTestId('forgot-success')).toHaveTextContent(
      'Herstelaanvraag verwerkt. Controleer je inbox en ongewenste e-mail.',
    );

    await user.click(screen.getByTestId('forgot-close-link'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
