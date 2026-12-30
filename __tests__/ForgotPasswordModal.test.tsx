import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ForgotPasswordModal } from '../src/components/ForgotPasswordModal';
import { ApiError } from '../src/services/apiClient';
import * as authService from '../src/services/authService';
import { TurnstileRenderOptions } from '../src/services/turnstile';

function installMockTurnstile(token = 'mock-turnstile-token') {
  let options: TurnstileRenderOptions | undefined;
  window.turnstile = {
    ready: (cb) => cb(),
    render: (_container, opts) => {
      options = opts;
      return 'mock-widget';
    },
    execute: () => {
      options?.callback?.(token);
    },
    reset: vi.fn(),
    remove: vi.fn(),
  };
}

describe('ForgotPasswordModal', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(() => {
    delete window.turnstile;
    vi.restoreAllMocks();
  });

  it('validates email, calls requestPasswordReset with turnstile token, and shows non-enumerating confirmation', async () => {
    const onClose = vi.fn();
    const requestSpy = vi.spyOn(authService, 'requestPasswordReset').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={onClose} />);

    await user.click(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul je e-mailadres in.',
    );
    expect(requestSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('forgot-email-input'), 'geen-email');
    await user.click(screen.getByTestId('forgot-submit-button'));
    expect(screen.getByTestId('forgot-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );
    expect(requestSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByTestId('forgot-email-input'));
    await user.type(screen.getByTestId('forgot-email-input'), '  emma@umcg.nl  ');
    await user.click(screen.getByTestId('forgot-submit-button'));

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith('emma@umcg.nl', 'mock-turnstile-token');
      expect(screen.getByTestId('forgot-success')).toHaveTextContent(
        'Herstelaanvraag verwerkt. Als er een account bestaat met dit e-mailadres, ontvang je een e-mail. Controleer ook je ongewenste e-mail.',
      );
    });

    await user.click(screen.getByTestId('forgot-close-link'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows forgot-error and hides forgot-success when request fails', async () => {
    vi.spyOn(authService, 'requestPasswordReset').mockRejectedValue(
      new ApiError(500, 'server error'),
    );
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={vi.fn()} />);

    await user.type(screen.getByTestId('forgot-email-input'), 'emma@umcg.nl');
    await user.click(screen.getByTestId('forgot-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('forgot-error')).toHaveRole('alert');
      expect(screen.getByTestId('forgot-error')).toHaveTextContent(
        'Er is iets misgegaan. Probeer het later opnieuw.',
      );
    });
    expect(screen.queryByTestId('forgot-success')).not.toBeInTheDocument();
  });

  it('shows forgot-error and skips API call when turnstile fails', async () => {
    let options: TurnstileRenderOptions | undefined;
    window.turnstile = {
      ready: (cb) => cb(),
      render: (_container, opts) => {
        options = opts;
        return 'mock-widget';
      },
      execute: () => {
        options?.['error-callback']?.('600010');
      },
      reset: vi.fn(),
      remove: vi.fn(),
    };
    const requestSpy = vi.spyOn(authService, 'requestPasswordReset');
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={vi.fn()} />);

    await user.type(screen.getByTestId('forgot-email-input'), 'emma@umcg.nl');
    await user.click(screen.getByTestId('forgot-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('forgot-error')).toHaveRole('alert');
      expect(screen.getByTestId('forgot-error')).toHaveTextContent(
        'De beveiligingscontrole is mislukt. Ververs de pagina en probeer het opnieuw.',
      );
    });
    expect(requestSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('forgot-success')).not.toBeInTheDocument();
  });

  it('prevents closing via backdrop, Escape, or close button while submitting', async () => {
    let resolveRequest: (() => void) | undefined;
    vi.spyOn(authService, 'requestPasswordReset').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={onClose} />);

    await user.type(screen.getByTestId('forgot-email-input'), 'emma@umcg.nl');
    await user.click(screen.getByTestId('forgot-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('forgot-close-link')).toBeDisabled();
    });

    await user.keyboard('{Escape}');
    const backdrop = screen.getByTestId('forgot-password-modal').parentElement;
    if (backdrop) {
      await user.click(backdrop);
    }
    expect(onClose).not.toHaveBeenCalled();

    resolveRequest?.();

    await waitFor(() => {
      expect(screen.getByTestId('forgot-success')).toBeInTheDocument();
    });

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('traps keyboard focus inside the dialog and closes on Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ForgotPasswordModal visible onClose={onClose} />);

    const emailInput = screen.getByTestId('forgot-email-input');
    const submitButton = screen.getByTestId('forgot-submit-button');
    const closeLink = screen.getByTestId('forgot-close-link');

    expect(emailInput).toHaveFocus();

    await user.tab();
    expect(submitButton).toHaveFocus();

    await user.tab();
    expect(closeLink).toHaveFocus();

    await user.tab();
    expect(emailInput).toHaveFocus();

    await user.tab({ shift: true });
    expect(closeLink).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
