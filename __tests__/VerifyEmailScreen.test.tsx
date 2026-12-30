import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { VerifyEmailScreen } from '../src/screens/VerifyEmailScreen';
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

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-location">{location.pathname + location.search}</div>;
}

function renderVerifyRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationDisplay />
      <Routes>
        <Route path="/verify-email" element={<VerifyEmailScreen />} />
        <Route path="/login" element={<div data-testid="login-destination">Inlogscherm</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('VerifyEmailScreen', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(() => {
    delete window.turnstile;
    vi.restoreAllMocks();
  });

  it('shows missing-token state with inline resend form when token is missing or empty', async () => {
    const resendSpy = vi
      .spyOn(authService, 'resendVerificationEmail')
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    const { unmount } = renderVerifyRoute('/verify-email');

    expect(screen.getByTestId('verify-token-missing')).toHaveTextContent(
      'Deze bevestigingslink is onvolledig of ongeldig.',
    );
    expect(screen.queryByTestId('verify-password-input')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('verify-resend-button'));
    expect(screen.getByTestId('verify-resend-email-input-error')).toHaveTextContent(
      'Vul je e-mailadres in.',
    );
    expect(resendSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('verify-resend-email-input'), 'geen-email');
    await user.click(screen.getByTestId('verify-resend-button'));
    expect(screen.getByTestId('verify-resend-email-input-error')).toHaveTextContent(
      'Vul een geldig e-mailadres in.',
    );
    expect(resendSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByTestId('verify-resend-email-input'));
    await user.type(screen.getByTestId('verify-resend-email-input'), ' nina@umcg.nl ');
    await user.click(screen.getByTestId('verify-resend-button'));

    await waitFor(() => {
      expect(resendSpy).toHaveBeenCalledWith('nina@umcg.nl', 'mock-turnstile-token');
      expect(screen.getByTestId('verify-resend-success')).toHaveTextContent(
        'Als er een account bestaat dat nog niet is bevestigd, hebben we een nieuwe bevestigingsmail verstuurd.',
      );
    });

    await user.click(screen.getByTestId('verify-login-link'));
    expect(screen.getByTestId('login-destination')).toBeInTheDocument();

    unmount();

    renderVerifyRoute('/verify-email?token=%20%20');
    expect(screen.getByTestId('verify-token-missing')).toBeInTheDocument();
  });

  it('validates password fields locally before calling verifyEmail', async () => {
    const verifySpy = vi.spyOn(authService, 'verifyEmail');
    const user = userEvent.setup();
    renderVerifyRoute('/verify-email?token=tok-123');

    await user.click(screen.getByTestId('verify-submit-button'));
    expect(screen.getByTestId('verify-password-input-error')).toHaveTextContent(
      'Kies een wachtwoord.',
    );
    expect(screen.getByTestId('verify-password-confirm-input-error')).toHaveTextContent(
      'Herhaal je wachtwoord.',
    );

    await user.type(screen.getByTestId('verify-password-input'), 'kort');
    await user.type(screen.getByTestId('verify-password-confirm-input'), 'anders');
    await user.click(screen.getByTestId('verify-submit-button'));
    expect(screen.getByTestId('verify-password-input-error')).toHaveTextContent(
      'Wachtwoord moet minimaal 8 tekens lang zijn.',
    );
    expect(screen.getByTestId('verify-password-confirm-input-error')).toHaveTextContent(
      'De wachtwoorden komen niet overeen.',
    );

    expect(verifySpy).not.toHaveBeenCalled();
  });

  it('submits verifyEmail and shows success state without auto-redirecting', async () => {
    const verifySpy = vi.spyOn(authService, 'verifyEmail').mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderVerifyRoute('/verify-email?token=tok-123');

    await user.type(screen.getByTestId('verify-password-input'), 'sterkWachtwoord123');
    await user.type(screen.getByTestId('verify-password-confirm-input'), 'sterkWachtwoord123');
    await user.click(screen.getByTestId('verify-submit-button'));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith(
        {
          token: 'tok-123',
          password: 'sterkWachtwoord123',
          password_confirmation: 'sterkWachtwoord123',
        },
        'mock-turnstile-token',
      );
      expect(screen.getByTestId('verify-success')).toHaveTextContent(
        'Je account is bevestigd en je wachtwoord is ingesteld. Je kunt nu inloggen.',
      );
    });

    expect(screen.getByTestId('current-location')).toHaveTextContent('/verify-email?token=tok-123');

    await user.click(screen.getByTestId('verify-login-link'));
    expect(screen.getByTestId('login-destination')).toBeInTheDocument();
  });

  it('handles 401 with resend flow, 403 inactive account, and 422 validation errors', async () => {
    const verifySpy = vi
      .spyOn(authService, 'verifyEmail')
      .mockRejectedValueOnce(new ApiError(403, 'user is inactive'))
      .mockRejectedValueOnce(new ApiError(422, 'validation failed'))
      .mockRejectedValueOnce(new ApiError(401, 'invalid or expired token'));
    const resendSpy = vi
      .spyOn(authService, 'resendVerificationEmail')
      .mockRejectedValueOnce(new ApiError(500, 'server error'))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    renderVerifyRoute('/verify-email?token=expired-token');

    await user.type(screen.getByTestId('verify-password-input'), 'sterkWachtwoord123');
    await user.type(screen.getByTestId('verify-password-confirm-input'), 'sterkWachtwoord123');
    await user.click(screen.getByTestId('verify-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('verify-error')).toHaveRole('alert');
      expect(screen.getByTestId('verify-error')).toHaveTextContent(
        'Dit account is inactief. Neem contact op met je leidinggevende of beheerder.',
      );
    });
    expect(screen.queryByTestId('verify-open-resend-button')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('verify-submit-button'));
    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('verify-error')).toHaveTextContent(
        'Controleer je gekozen wachtwoord en bevestiging.',
      );
    });

    await user.click(screen.getByTestId('verify-submit-button'));
    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledTimes(3);
      expect(screen.getByTestId('verify-error')).toHaveTextContent(
        'Deze bevestigingslink is ongeldig of verlopen. Vraag een nieuwe bevestigingsmail aan.',
      );
      expect(screen.getByTestId('verify-open-resend-button')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('verify-open-resend-button'));
    expect(screen.getByTestId('verify-resend-panel')).toBeInTheDocument();

    await user.type(screen.getByTestId('verify-resend-email-input'), 'nina@umcg.nl');
    await user.click(screen.getByTestId('verify-resend-button'));
    await waitFor(() => {
      expect(screen.getByTestId('verify-resend-error')).toHaveRole('alert');
      expect(screen.getByTestId('verify-resend-error')).toHaveTextContent(
        'Er is iets misgegaan. Probeer het later opnieuw.',
      );
    });

    await user.click(screen.getByTestId('verify-resend-button'));
    await waitFor(() => {
      expect(resendSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('verify-resend-success')).toHaveTextContent(
        'Als er een account bestaat dat nog niet is bevestigd, hebben we een nieuwe bevestigingsmail verstuurd.',
      );
    });
  });

  it('shows verify-error and skips API call when turnstile fails', async () => {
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
    const verifySpy = vi.spyOn(authService, 'verifyEmail');
    const user = userEvent.setup();
    renderVerifyRoute('/verify-email?token=tok-123');

    await user.type(screen.getByTestId('verify-password-input'), 'sterkWachtwoord123');
    await user.type(screen.getByTestId('verify-password-confirm-input'), 'sterkWachtwoord123');
    await user.click(screen.getByTestId('verify-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('verify-error')).toHaveRole('alert');
      expect(screen.getByTestId('verify-error')).toHaveTextContent(
        'De beveiligingscontrole is mislukt. Ververs de pagina en probeer het opnieuw.',
      );
    });
    expect(verifySpy).not.toHaveBeenCalled();
  });

  it('redirects logged-in users away from /verify-email to their default route', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      uuid: 'u1',
      name_first: 'Emma',
      name_last: 'de Vries',
      email: 'emma@umcg.nl',
      status: 'ACTIVE',
      company_uuid: 'c1',
      created: '2026-12-01T10:00:00Z',
      totp_enabled: false,
    });

    render(
      <MemoryRouter initialEntries={['/verify-email?token=tok-123']}>
        <LocationDisplay />
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-location')).toHaveTextContent('/menu');
    });
  });

  it('redirects logged-in CMS users away from /verify-email to /cms', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
      uuid: 'u2',
      name_first: 'Admin',
      name_last: 'User',
      email: 'admin@umcg.nl',
      status: 'ACTIVE',
      company_uuid: 'c1',
      created: '2026-12-01T10:00:00Z',
      totp_enabled: true,
      company_admin: true,
    });

    render(
      <MemoryRouter initialEntries={['/verify-email?token=tok-123']}>
        <LocationDisplay />
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-location')).toHaveTextContent('/cms');
    });
  });
});
