import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { FinalExamModulesScreen } from '../src/screens/FinalExamModulesScreen';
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

describe('FinalExamModulesScreen', () => {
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

  it('reuses LearnerModulePicker for /eindtoets and navigates to /modules/:moduleId/eindtoets', async () => {
    mockedListModules.mockResolvedValueOnce([
      {
        uuid: 'mod-kraam',
        department_uuid: 'dep-1',
        title: 'Inwerken kraamafdeling',
        description: '<p>Basiskennis voor de kraamafdeling.</p>',
        estimated_study_time: 25,
        certificate_enabled: true,
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/eindtoets']}>
        <Routes>
          <Route path="/eindtoets" element={<FinalExamModulesScreen />} />
          <Route
            path="/modules/:moduleId/eindtoets"
            element={<div data-testid="exam-overview-placeholder">Eindtoets overzicht</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('Eindtoets')).toBeInTheDocument();
    expect(screen.getByTestId('exam-modules-heading')).toHaveTextContent(
      'Kies een module voor een eindtoets',
    );
    expect(
      screen.getByText('Kies een module om de eindtoets te bekijken en te maken.'),
    ).toBeInTheDocument();

    const button = await screen.findByTestId('exam-module-button-mod-kraam');
    expect(button).toHaveTextContent('Bekijk eindtoets');
    await user.click(button);

    expect(screen.getByTestId('exam-overview-placeholder')).toBeInTheDocument();
  });
});
