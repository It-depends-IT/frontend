import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { ModulesScreen } from '../src/screens/ModulesScreen';
import { ApiError } from '../src/services/apiClient';
import { listModules } from '../src/services/coursesService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/coursesService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/coursesService')>(
    '../src/services/coursesService',
  );
  return {
    ...actual,
    listModules: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedListModules = vi.mocked(listModules);

function renderModulesScreen() {
  return render(
    <MemoryRouter initialEntries={['/modules']}>
      <Routes>
        <Route path="/modules" element={<ModulesScreen />} />
        <Route
          path="/modules/:moduleId"
          element={<div data-testid="module-overview-placeholder">Module overzicht</div>}
        />
        <Route path="/menu" element={<div data-testid="menu-placeholder">Menu scherm</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ModulesScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u-1',
        name_first: 'Emma',
        name_last: 'de Vries',
        email: 'emma@umcg.nl',
        status: 'ONBOARDING',
        company_uuid: 'c-1',
        created: '2026-12-01T10:00:00Z',
        totp_enabled: false,
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('loads modules from the Courses API and navigates to the chosen module', async () => {
    mockedListModules.mockResolvedValueOnce([
      {
        uuid: 'mod-kraam',
        department_uuid: 'dep-1',
        title: 'Inwerken kraamafdeling',
        description: 'Inwerkprogramma voor nieuwe verpleegkundigen op de kraamafdeling',
        estimated_study_time: 30,
        certificate_enabled: true,
      },
      {
        uuid: 'mod-bls',
        department_uuid: 'dep-2',
        title: 'Basic Life Support',
        description: 'Recognising and responding to cardiac arrest',
        estimated_study_time: 45,
        certificate_enabled: true,
      },
    ]);

    const user = userEvent.setup();
    renderModulesScreen();

    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('Modules')).toBeInTheDocument();
    expect(screen.getByTestId('modules-heading')).toHaveTextContent('Kies een module');

    const kraamButton = await screen.findByTestId('module-button-mod-kraam');
    expect(kraamButton).toHaveTextContent('Inwerken kraamafdeling');
    expect(screen.getByTestId('module-button-mod-bls')).toHaveTextContent('Basic Life Support');
    expect(screen.getByTestId('module-button-draft-module-3')).toHaveTextContent('Module 3');
    expect(screen.getByTestId('module-button-draft-module-8')).toHaveTextContent('Module 8');

    await user.click(screen.getByTestId('module-button-draft-module-3'));
    expect(screen.queryByTestId('modules-info')).not.toBeInTheDocument();
    expect(screen.getByTestId('modules-heading')).toBeInTheDocument();

    await user.click(kraamButton);
    expect(screen.getByTestId('module-overview-placeholder')).toBeInTheDocument();
  });

  it('shows an error message on failure, supports retry, and navigates back to /menu', async () => {
    mockedListModules
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce([
        {
          uuid: 'mod-kraam',
          department_uuid: 'dep-1',
          title: 'Inwerken kraamafdeling',
          description: null,
          estimated_study_time: 30,
          certificate_enabled: true,
        },
      ]);

    const user = userEvent.setup();
    renderModulesScreen();

    await screen.findByTestId('modules-error');
    await user.click(screen.getByTestId('modules-retry-button'));

    await waitFor(() => {
      expect(screen.getByTestId('module-button-mod-kraam')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('back-to-menu-button'));
    expect(screen.getByTestId('menu-placeholder')).toBeInTheDocument();
  });
});
