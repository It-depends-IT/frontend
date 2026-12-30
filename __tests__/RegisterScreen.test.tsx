import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RegisterScreen } from '../src/screens/RegisterScreen';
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

describe('RegisterScreen', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(() => {
    delete window.turnstile;
    vi.restoreAllMocks();
  });

  it('does not render password inputs and validates work email locally', async () => {
    const registerSpy = vi.spyOn(authService, 'register');
    const user = userEvent.setup();
    render(<RegisterScreen />);

    expect(screen.queryByTestId('register-password-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('register-password-confirm-input')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('register-button'));
    expect(screen.getByTestId('register-email-input-error')).toHaveTextContent(
      'Vul je werkmailadres in.',
    );
    expect(registerSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('register-email-input'), 'geen-email');
    await user.click(screen.getByTestId('register-button'));
    expect(screen.getByTestId('register-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('registers without password, shows confirmation view, and supports resending verification email', async () => {
    const onNavigateToLogin = vi.fn();
    const registerSpy = vi.spyOn(authService, 'register').mockResolvedValue({
      uuid: 'u1',
      name_first: 'Nina',
      name_last: 'Bakker',
      email: 'nina@umcg.nl',
      status: 'ONBOARDING',
      company_uuid: 'c1',
      created: '2026-12-30T10:00:00Z',
      totp_enabled: false,
    });
    const loginSpy = vi.spyOn(authService, 'login');
    const resendSpy = vi
      .spyOn(authService, 'resendVerificationEmail')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ApiError(500, 'server error'));
    const user = userEvent.setup();

    render(<RegisterScreen onNavigateToLogin={onNavigateToLogin} />);

    await user.type(screen.getByTestId('name-first-input'), ' Nina ');
    await user.type(screen.getByTestId('name-last-input'), ' Bakker ');
    await user.type(screen.getByTestId('register-email-input'), ' nina@umcg.nl ');
    await user.click(screen.getByTestId('register-button'));

    await waitFor(() => {
      expect(screen.getByTestId('register-success')).toHaveTextContent(
        'We hebben een bevestigingsmail gestuurd naar nina@umcg.nl.',
      );
    });
    expect(registerSpy).toHaveBeenCalledWith(
      {
        email: 'nina@umcg.nl',
        name_first: 'Nina',
        name_last: 'Bakker',
      },
      'mock-turnstile-token',
    );
    expect(loginSpy).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('register-resend-button'));
    await waitFor(() => {
      expect(resendSpy).toHaveBeenNthCalledWith(1, 'nina@umcg.nl', 'mock-turnstile-token');
      expect(screen.getByTestId('register-resend-success')).toHaveTextContent(
        'Bevestigingsmail opnieuw verstuurd. Controleer je inbox en ongewenste e-mail.',
      );
    });

    await user.click(screen.getByTestId('register-resend-button'));
    await waitFor(() => {
      expect(screen.getByTestId('register-resend-error')).toHaveRole('alert');
      expect(screen.getByTestId('register-resend-error')).toHaveTextContent(
        'Er is iets misgegaan. Probeer het later opnieuw.',
      );
    });

    await user.click(screen.getByTestId('login-link'));
    expect(onNavigateToLogin).toHaveBeenCalledTimes(1);
  });

  it('displays Dutch errors on 409 and 422 and lets a 409 user open resend with email prefilled', async () => {
    const registerSpy = vi
      .spyOn(authService, 'register')
      .mockRejectedValueOnce(new ApiError(422, 'no company is registered for this email domain'))
      .mockRejectedValueOnce(new ApiError(409, 'user exists'));
    const resendSpy = vi.spyOn(authService, 'resendVerificationEmail').mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(<RegisterScreen />);

    await user.type(screen.getByTestId('register-email-input'), 'nina@umcg.nl');
    await user.click(screen.getByTestId('register-button'));

    await waitFor(() => {
      expect(screen.getByTestId('register-error')).toHaveTextContent(
        'Dit e-maildomein is nog niet gekoppeld aan een ziekenhuis of organisatie.',
      );
    });
    expect(registerSpy).toHaveBeenCalledWith({ email: 'nina@umcg.nl' }, 'mock-turnstile-token');

    await user.click(screen.getByTestId('register-button'));
    await waitFor(() => {
      expect(screen.getByTestId('register-error')).toHaveTextContent(
        'Er bestaat al een account met dit e-mailadres.',
      );
    });

    await user.click(screen.getByTestId('open-resend-link'));
    expect(screen.getByTestId('register-resend-email-input')).toHaveValue('nina@umcg.nl');

    await user.click(screen.getByTestId('register-resend-button'));
    await waitFor(() => {
      expect(resendSpy).toHaveBeenCalledWith('nina@umcg.nl', 'mock-turnstile-token');
      expect(screen.getByTestId('register-resend-success')).toHaveTextContent(
        'Als er een account bestaat dat nog niet is bevestigd, hebben we een nieuwe bevestigingsmail verstuurd.',
      );
    });
  });

  it('supports opening manual resend mode, validating email, and returning to register', async () => {
    const resendSpy = vi.spyOn(authService, 'resendVerificationEmail').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<RegisterScreen />);

    await user.click(screen.getByTestId('open-resend-link'));
    await user.click(screen.getByTestId('register-resend-button'));
    expect(screen.getByTestId('register-resend-email-input-error')).toHaveTextContent(
      'Vul je werkmailadres in.',
    );
    expect(resendSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('register-resend-email-input'), 'fout');
    await user.click(screen.getByTestId('register-resend-button'));
    expect(screen.getByTestId('register-resend-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );
    expect(resendSpy).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('back-to-register-link'));
    expect(screen.getByTestId('register-button')).toBeInTheDocument();
  });

  it('calls onNavigateToLogin when login link is pressed', async () => {
    const onNavigateToLogin = vi.fn();
    const user = userEvent.setup();
    render(<RegisterScreen onNavigateToLogin={onNavigateToLogin} />);

    await user.click(screen.getByTestId('login-link'));
    expect(onNavigateToLogin).toHaveBeenCalledTimes(1);
  });
});
