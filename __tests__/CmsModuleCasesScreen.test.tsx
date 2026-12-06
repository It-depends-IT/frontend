import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsModuleCasesScreen } from '../src/screens/CmsModuleCasesScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import * as cmsCasesService from '../src/services/cmsCasesService';

vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

const adminUser: AuthUser = {
  uuid: 'u-admin',
  name_first: 'Emma',
  name_last: 'de Vries',
  email: 'emma@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  general_admin: true,
};

const readOnlyCmsUser: AuthUser = {
  uuid: 'u-reader',
  name_first: 'Robin',
  name_last: 'Reader',
  email: 'robin@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  permissions: [
    { resource: 'CASES', access: 'READ' },
    { resource: 'THEORIES', access: 'READ' },
  ],
};

const nurseUser: AuthUser = {
  uuid: 'u-nurse',
  name_first: 'Nina',
  name_last: 'Nurse',
  email: 'nina@umcg.nl',
  status: 'ONBOARDING',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  permissions: [],
};

const sampleContent: cmsCasesService.CmsModuleContent = {
  moduleId: 'mod-1',
  moduleTitle: 'Kraamzorg',
  items: [
    {
      uuid: 'case-1',
      moduleUuid: 'mod-1',
      title: 'Actief bloedverlies na bevalling',
      description: 'Acute situatie op de kraamafdeling',
      tab: 'casussen',
      categoryLabel: 'Inwerken',
      estimatedStudyTime: 15,
      status: 'published',
      sortIndex: 1,
    },
    {
      uuid: 'case-2',
      moduleUuid: 'mod-1',
      title: 'Observaties bij de pasgeborene',
      description: null,
      tab: 'casussen',
      categoryLabel: null,
      estimatedStudyTime: 10,
      status: 'published',
      sortIndex: 2,
    },
    {
      uuid: 'case-draft',
      moduleUuid: 'mod-1',
      title: 'Nieuwe concept casus',
      description: null,
      tab: 'casussen',
      categoryLabel: 'Verdieping',
      estimatedStudyTime: 12,
      status: 'draft',
      sortIndex: 3,
    },
    {
      uuid: 'theory-1',
      moduleUuid: 'mod-1',
      title: 'Borstvoeding en voedingssignalen',
      description: null,
      tab: 'theorie',
      categoryLabel: null,
      estimatedStudyTime: 8,
      status: 'published',
      sortIndex: 1,
    },
    {
      uuid: 'theory-draft',
      moduleUuid: 'mod-1',
      title: 'Concept theorie',
      description: null,
      tab: 'theorie',
      categoryLabel: null,
      estimatedStudyTime: null,
      status: 'draft',
      sortIndex: 2,
    },
    {
      uuid: 'test-1',
      moduleUuid: 'mod-1',
      title: 'Eindtoets Kraamzorg',
      description: null,
      tab: 'eindtoets',
      categoryLabel: null,
      estimatedStudyTime: 25,
      status: 'published',
      sortIndex: 1,
    },
  ],
};

// Expose React Router location inside component tests so navigation targets are verifiable
function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

// Render the screen under /cms/modules/:id with a catch-all location probe
function renderScreen(initialEntry = '/cms/modules/mod-1') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/cms/modules/:id"
          element={
            <>
              <CmsModuleCasesScreen />
              <LocationProbe />
            </>
          }
        />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsModuleCasesScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: adminUser,
      token: 'admin-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn().mockResolvedValue(undefined),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state and then renders AppHeader, grouped-list rows, optional category, and 3 write buttons', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);

    renderScreen();

    expect(screen.getByTestId('cms-cases-loading')).toBeInTheDocument();
    expect(await screen.findByTestId('cms-cases-list')).toBeInTheDocument();

    expect(screen.getByText('Module - Kraamzorg')).toBeInTheDocument();
    expect(screen.getByTestId('cms-module-button')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('cms-cases-heading')).toHaveTextContent('Casussen');
    expect(screen.getByPlaceholderText('Zoek Casus...')).toBeInTheDocument();
    expect(screen.getByTestId('cms-add-item-button')).toHaveTextContent('Casus toevoegen');

    const firstRow = screen.getByTestId('cms-item-row-case-1');
    expect(within(firstRow).getByRole('link', { name: 'Actief bloedverlies na bevalling' })).toBeInTheDocument();
    expect(within(firstRow).getByText('Inwerken')).toBeInTheDocument();
    expect(within(firstRow).getByText('Geschatte tijd: 15 min')).toBeInTheDocument();
    expect(within(firstRow).getByText('Gepubliceerd')).toBeInTheDocument();
    expect(within(firstRow).getByRole('button', { name: 'Bewerk Inhoud' })).toBeInTheDocument();
    expect(within(firstRow).getByRole('button', { name: 'Bewerk Gegevens' })).toBeInTheDocument();
    expect(within(firstRow).getByRole('button', { name: 'Archiveren' })).toBeInTheDocument();

    // Ensure no interactive button is nested inside the stretched <Link>
    const rowLink = within(firstRow).getByTestId('cms-item-link-case-1');
    expect(rowLink.querySelector('button')).toBeNull();

    // Case without category from API does not render a guessed Inwerken label
    const secondRow = screen.getByTestId('cms-item-row-case-2');
    expect(within(secondRow).queryByText('Inwerken')).not.toBeInTheDocument();
    expect(within(secondRow).getByText('Geschatte tijd: 10 min')).toBeInTheDocument();

    expect(screen.queryByTestId('cms-item-row-case-draft')).not.toBeInTheDocument();
  });

  it('switches tabs in-place, clears search input, and preserves the active status filter', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);
    const user = userEvent.setup();

    renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-status-draft'));
    expect(screen.getByTestId('cms-item-row-case-draft')).toBeInTheDocument();

    const searchInput = screen.getByTestId('cms-cases-search-input');
    await user.type(searchInput, 'concept');
    expect(searchInput).toHaveValue('concept');

    // Switching to Theorie clears search while keeping Concept status active
    await user.click(screen.getByTestId('cms-tab-theorie'));
    expect(screen.getByTestId('cms-cases-heading')).toHaveTextContent('Theorie');
    expect(screen.getByPlaceholderText('Zoek Theorie...')).toHaveValue('');
    expect(screen.getByTestId('cms-status-draft')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('cms-item-row-theory-draft')).toBeInTheDocument();
    expect(screen.queryByTestId('cms-item-row-theory-1')).not.toBeInTheDocument();

    // Switching to Eindtoets + Gepubliceerd shows TEST items without changing route
    await user.click(screen.getByTestId('cms-status-published'));
    await user.click(screen.getByTestId('cms-tab-eindtoets'));
    expect(screen.getByTestId('cms-cases-heading')).toHaveTextContent('Eindtoets');
    expect(screen.getByPlaceholderText('Zoek Eindtoets...')).toBeInTheDocument();
    expect(screen.getByTestId('cms-item-row-test-1')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1');
  });

  it('honors ?tab= and ?status= query params and supports search clearing from the empty state', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);
    const user = userEvent.setup();

    renderScreen('/cms/modules/mod-1?tab=casussen&status=concept');

    expect(await screen.findByTestId('cms-item-row-case-draft')).toBeInTheDocument();
    expect(screen.getByTestId('cms-status-draft')).toHaveAttribute('aria-pressed', 'true');

    const searchInput = screen.getByTestId('cms-cases-search-input');
    await user.type(searchInput, 'bestaatniet');
    expect(screen.getByTestId('cms-cases-empty')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-cases-clear-search-button'));
    expect(screen.getByTestId('cms-item-row-case-draft')).toBeInTheDocument();
  });

  it('hides write buttons for read-only CMS users while keeping row preview links active', async () => {
    mockedUseAuth.mockReturnValue({
      user: readOnlyCmsUser,
      token: 'reader-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);
    const user = userEvent.setup();

    renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();

    expect(screen.queryByTestId('cms-add-item-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-item-edit-content-case-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-item-edit-details-case-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-item-archive-case-1')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('cms-item-link-case-1'));
    expect(screen.getByTestId('location')).toHaveTextContent('/modules/mod-1/cases/case-1');
  });

  it('navigates on row click, add CTA, edit content, and edit details buttons', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);
    const user = userEvent.setup();

    const r1 = renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-add-item-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1/cases/new');
    r1.unmount();

    const r2 = renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-item-edit-content-case-1'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1/cases/case-1/edit');
    r2.unmount();

    const r3 = renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-item-edit-details-case-1'));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1/cases/case-1/details',
    );
    r3.unmount();

    renderScreen('/cms/modules/mod-1?tab=theorie');
    expect(await screen.findByTestId('cms-item-row-theory-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-item-link-theory-1'));
    expect(screen.getByTestId('location')).toHaveTextContent('/modules/mod-1/theories/theory-1');
  });

  it('confirms before archiving, restores focus on cancel, handles errors, and moves item to Gearchiveerd on success', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);
    const archiveSpy = vi
      .spyOn(cmsCasesService, 'archiveCmsItem')
      .mockRejectedValueOnce(new ApiError(500, 'Serverfout'))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();

    renderScreen();
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();

    const archiveTrigger = screen.getByTestId('cms-item-archive-case-1');
    await user.click(archiveTrigger);
    expect(screen.getByTestId('cms-archive-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('cms-archive-cancel-button')).toHaveFocus();
    expect(archiveSpy).not.toHaveBeenCalled();

    // Pressing Escape closes the dialog and returns focus to the triggering button
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('cms-archive-dialog')).not.toBeInTheDocument();
    expect(archiveTrigger).toHaveFocus();

    // Failed archive keeps dialog open with alert and leaves item in Gepubliceerd
    await user.click(archiveTrigger);
    await user.click(screen.getByTestId('cms-archive-confirm-button'));
    expect(await screen.findByTestId('cms-archive-error')).toBeInTheDocument();
    expect(screen.getByTestId('cms-item-row-case-1')).toBeInTheDocument();

    // Retry confirm succeeds and moves item to Gearchiveerd
    await user.click(screen.getByTestId('cms-archive-confirm-button'));
    await waitFor(() => {
      expect(archiveSpy).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByTestId('cms-archive-dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-item-row-case-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('cms-cases-status')).toHaveTextContent(
      '"Actief bloedverlies na bevalling" is verplaatst naar Gearchiveerd.',
    );
    expect(screen.getByTestId('cms-cases-heading')).toHaveFocus();

    await user.click(screen.getByTestId('cms-status-archived'));
    const archivedRow = screen.getByTestId('cms-item-row-case-1');
    expect(archivedRow).toBeInTheDocument();
    expect(within(archivedRow).getByTestId('cms-item-archive-case-1')).toBeDisabled();
    expect(within(archivedRow).getByTestId('cms-item-archive-case-1')).toHaveTextContent(
      'Gearchiveerd',
    );
  });

  it('shows Terug naar modules on 404 and Opnieuw proberen on general errors', async () => {
    const getContentSpy = vi
      .spyOn(cmsCasesService, 'getCmsModuleContent')
      .mockRejectedValueOnce(new ApiError(404, 'Not found'));
    const user = userEvent.setup();

    const r1 = renderScreen('/cms/modules/missing-id');
    expect(await screen.findByTestId('cms-cases-not-found')).toBeInTheDocument();
    expect(screen.getByText('Deze module kon niet worden gevonden.')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-cases-back-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
    r1.unmount();

    getContentSpy
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(sampleContent);

    renderScreen();
    expect(await screen.findByTestId('cms-cases-error')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-cases-retry-button'));
    expect(await screen.findByTestId('cms-item-row-case-1')).toBeInTheDocument();
  });

  it('guards /cms/modules/:id in App so CMS users access it and nurses redirect to /menu', async () => {
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue(sampleContent);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('cms-cases-heading')).toHaveTextContent('Casussen');
    unmount();

    mockedUseAuth.mockReturnValue({
      user: nurseUser,
      token: 'nurse-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Nina Nurse!');
  });
});
