import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { ResetPasswordScreen } from '../src/screens/ResetPasswordScreen';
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

function renderResetRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationDisplay />
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordScreen />} />
        <Route path="/login" element={<div data-testid="login-destination">Inlogscherm</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ResetPasswordScreen', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(() => {
    delete window.turnstile;
    vi.restoreAllMocks();
  });

  it('shows missing-token state when token query param is missing or empty', async () => {
    const user = userEvent.setup();
    const { unmount } = renderResetRoute('/reset-password');

    expect(screen.getByTestId('reset-token-missing')).toHaveTextContent(
      'Deze herstellink is onvolledig of ongeldig.',
    );
    expect(screen.queryByTestId('reset-password-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turnstile-widget')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('reset-login-link'));
    expect(screen.getByTestId('login-destination')).toBeInTheDocument();

    unmount();

    renderResetRoute('/reset-password?token=%20%20');
    expect(screen.getByTestId('reset-token-missing')).toBeInTheDocument();
  });

  it('validates password fields locally before calling resetPassword', async () => {
    const resetSpy = vi.spyOn(authService, 'resetPassword');
    const user = userEvent.setup();
    renderResetRoute('/reset-password?token=tok-123');

    await user.click(screen.getByTestId('reset-submit-button'));
    expect(screen.getByTestId('reset-password-input-error')).toHaveTextContent(
      'Kies een wachtwoord.',
    );
    expect(screen.getByTestId('reset-password-confirm-input-error')).toHaveTextContent(
      'Herhaal je wachtwoord.',
    );

    await user.type(screen.getByTestId('reset-password-input'), 'kort');
    await user.type(screen.getByTestId('reset-password-confirm-input'), 'anders');
    await user.click(screen.getByTestId('reset-submit-button'));
    expect(screen.getByTestId('reset-password-input-error')).toHaveTextContent(
      'Wachtwoord moet minimaal 8 tekens lang zijn.',
    );
    expect(screen.getByTestId('reset-password-confirm-input-error')).toHaveTextContent(
      'De wachtwoorden komen niet overeen.',
    );

    expect(resetSpy).not.toHaveBeenCalled();
  });

  it('submits resetPassword and shows success state without auto-redirecting', async () => {
    const resetSpy = vi.spyOn(authService, 'resetPassword').mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderResetRoute('/reset-password?token=tok-123');

    await user.type(screen.getByTestId('reset-password-input'), 'nieuwWachtwoord123');
    await user.type(screen.getByTestId('reset-password-confirm-input'), 'nieuwWachtwoord123');
    await user.click(screen.getByTestId('reset-submit-button'));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith(
        {
          token: 'tok-123',
          password: 'nieuwWachtwoord123',
          password_confirmation: 'nieuwWachtwoord123',
        },
        'mock-turnstile-token',
      );
      expect(screen.getByTestId('reset-success')).toHaveTextContent(
        'Je wachtwoord is gewijzigd. Je kunt nu inloggen met je nieuwe wachtwoord.',
      );
    });

    expect(screen.getByTestId('current-location')).toHaveTextContent('/reset-password?token=tok-123');

    await user.click(screen.getByTestId('reset-login-link'));
    expect(screen.getByTestId('login-destination')).toBeInTheDocument();
  });

  it('handles 401 invalid or expired link and 422 validation errors cleanly', async () => {
    const resetSpy = vi
      .spyOn(authService, 'resetPassword')
      .mockRejectedValueOnce(new ApiError(401, 'invalid or expired token'))
      .mockRejectedValueOnce(new ApiError(422, 'validation failed'));
    const user = userEvent.setup();
    renderResetRoute('/reset-password?token=expired-token');

    await user.type(screen.getByTestId('reset-password-input'), 'nieuwWachtwoord123');
    await user.type(screen.getByTestId('reset-password-confirm-input'), 'nieuwWachtwoord123');
    await user.click(screen.getByTestId('reset-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('reset-error')).toHaveRole('alert');
      expect(screen.getByTestId('reset-error')).toHaveTextContent(
        'Deze herstellink is ongeldig of verlopen. Vraag een nieuwe herstellink aan.',
      );
    });
    expect(screen.queryByTestId('reset-success')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('reset-submit-button'));
    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('reset-error')).toHaveTextContent(
        'Controleer je nieuwe wachtwoord en bevestiging.',
      );
    });
  });

  it('shows reset-error and skips API call when turnstile fails', async () => {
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
    const resetSpy = vi.spyOn(authService, 'resetPassword');
    const user = userEvent.setup();
    renderResetRoute('/reset-password?token=tok-123');

    await user.type(screen.getByTestId('reset-password-input'), 'nieuwWachtwoord123');
    await user.type(screen.getByTestId('reset-password-confirm-input'), 'nieuwWachtwoord123');
    await user.click(screen.getByTestId('reset-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('reset-error')).toHaveRole('alert');
      expect(screen.getByTestId('reset-error')).toHaveTextContent(
        'De beveiligingscontrole is mislukt. Ververs de pagina en probeer het opnieuw.',
      );
    });
    expect(resetSpy).not.toHaveBeenCalled();
  });

  it('redirects logged-in users away from /reset-password to their default route', async () => {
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
      <MemoryRouter initialEntries={['/reset-password?token=tok-123']}>
        <LocationDisplay />
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-location')).toHaveTextContent('/menu');
    });
  });

  it('redirects logged-in CMS users away from /reset-password to /cms', async () => {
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
      <MemoryRouter initialEntries={['/reset-password?token=tok-123']}>
        <LocationDisplay />
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-location')).toHaveTextContent('/cms');
    });
  });
});
