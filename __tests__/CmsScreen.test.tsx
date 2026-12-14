import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsScreen } from '../src/screens/CmsScreen';
import {
  AuthUser,
  getDefaultRouteForUser,
  hasCmsAccess,
} from '../src/services/authService';
import * as dashboardService from '../src/services/dashboardService';

vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

const adminUser: AuthUser = {
  uuid: 'u-admin',
  name_first: 'Admin',
  name_last: 'User',
  email: 'admin@demo-hospital.test',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-12-01T10:00:00Z',
  totp_enabled: false,
  general_admin: true,
};

const nurseUser: AuthUser = {
  uuid: 'u-nurse',
  name_first: 'Nina',
  name_last: 'Nurse',
  email: 'nurse@demo-hospital.test',
  status: 'ONBOARDING',
  company_uuid: 'c-1',
  created: '2026-12-01T10:00:00Z',
  totp_enabled: false,
  permissions: [],
};

describe('RBAC helpers and CmsScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: adminUser,
      token: 'jwt-admin',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('determines CMS access and default route from RBAC fields', () => {
    expect(hasCmsAccess(null)).toBe(false);
    expect(hasCmsAccess(nurseUser)).toBe(false);
    expect(getDefaultRouteForUser(nurseUser)).toBe('/menu');

    expect(hasCmsAccess(adminUser)).toBe(true);
    expect(getDefaultRouteForUser(adminUser)).toBe('/cms');

    expect(
      hasCmsAccess({
        ...nurseUser,
        company_admin: true,
      }),
    ).toBe(true);

    expect(
      hasCmsAccess({
        ...nurseUser,
        permissions: [{ resource: 'MODULES', access: 'READ' }],
      }),
    ).toBe(true);
  });

  it('renders CMS header navigation and switches between CMS sections and nurse menu', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/cms']}>
        <Routes>
          <Route path="/cms" element={<CmsScreen user={adminUser} displayName="Admin User" />} />
          <Route
            path="/cms/modules"
            element={<CmsScreen user={adminUser} displayName="Admin User" section="module" />}
          />
          <Route
            path="/cms/users"
            element={<CmsScreen user={adminUser} displayName="Admin User" section="accounts" />}
          />
          <Route path="/menu" element={<div data-testid="nurse-menu">Nurse menu</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('CMS')).toBeInTheDocument();
    expect(screen.getByTestId('cms-role-badge')).toHaveTextContent('Algemeen beheerder');
    expect(screen.getByTestId('cms-heading')).toHaveTextContent('Welkom Admin User!');

    await user.click(screen.getByTestId('cms-module-button'));
    expect(screen.getByTestId('cms-heading')).toHaveTextContent('Modulebeheer');
    expect(screen.getByTestId('cms-module-button')).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByTestId('cms-accounts-button'));
    expect(screen.getByTestId('cms-heading')).toHaveTextContent('Accounts en voortgang');
    expect(screen.getByTestId('cms-accounts-button')).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByTestId('cms-preview-nurse-button'));
    expect(screen.getByTestId('nurse-menu')).toBeInTheDocument();
  });

  it('routes admins to /cms by default and redirects non-admin nurses away from /cms', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      modules: [],
      items: [],
      counts: { published: 0, draft: 0, archived: 0 },
      recentItems: [],
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('cms-heading')).toHaveTextContent('Welkom Admin User');

    mockedUseAuth.mockReturnValue({
      user: nurseUser,
      token: 'jwt-nurse',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/CMS']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Nina Nurse!');
  });
});
