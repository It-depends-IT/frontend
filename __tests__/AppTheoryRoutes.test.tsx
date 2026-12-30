import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { getModule, getModuleTheory, listModuleTheories, listModules } from '../src/services/coursesService';

vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: vi.fn(),
}));

vi.mock('../src/services/coursesService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/coursesService')>(
    '../src/services/coursesService',
  );
  return {
    ...actual,
    listModules: vi.fn(),
    getModule: vi.fn(),
    listModuleTheories: vi.fn(),
    getModuleTheory: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedListModules = vi.mocked(listModules);
const mockedGetModule = vi.mocked(getModule);
const mockedListModuleTheories = vi.mocked(listModuleTheories);
const mockedGetModuleTheory = vi.mocked(getModuleTheory);

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-location">{location.pathname}</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationDisplay />
    </MemoryRouter>,
  );
}

describe('App theory routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    '/theorie',
    '/modules/mod-1/theories',
    '/modules/mod-1/theories/t-1',
  ])('redirects unauthenticated users from %s to /login', (path) => {
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    renderAt(path);

    expect(screen.getByTestId('current-location')).toHaveTextContent('/login');
  });

  it.each([
    '/theorie',
    '/modules/mod-1/theories',
    '/modules/mod-1/theories/t-1',
  ])('redirects users with pending 2FA from %s to /login/2fa', (path) => {
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      pendingChallengeToken: 'challenge-1',
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    renderAt(path);

    expect(screen.getByTestId('current-location')).toHaveTextContent('/login/2fa');
  });

  it('allows logged-in CMS admins to open a direct theory link', async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'admin-1',
        name_first: 'Sanne',
        name_last: 'Bakker',
        email: 'sanne@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'c-1',
        created: '2026-12-01T10:00:00Z',
        totp_enabled: true,
        company_admin: true,
        permissions: [],
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedListModules.mockResolvedValue([]);
    mockedGetModule.mockResolvedValue({
      uuid: 'mod-1',
      department_uuid: 'dep-1',
      title: 'Kraamzorg',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleTheories.mockResolvedValue([]);
    mockedGetModuleTheory.mockResolvedValue({
      uuid: 't-1',
      module_uuid: 'mod-1',
      name: 'CMS voorbeeld',
      description: '<p>Inhoud vanuit CMS</p>',
      estimated_study_time: 5,
      sort_index: 0,
      status: 'CONCEPT',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
    });

    renderAt('/modules/mod-1/theories/t-1');

    expect(await screen.findByTestId('theory-title')).toHaveTextContent('CMS voorbeeld');
    expect(screen.getByTestId('current-location')).toHaveTextContent('/modules/mod-1/theories/t-1');
  });
});
