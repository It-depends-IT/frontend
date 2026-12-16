import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CmsModulesScreen } from '../src/screens/CmsModulesScreen';
import { AuthUser } from '../src/services/authService';
import * as moduleService from '../src/services/moduleService';

vi.mock('../src/context/AuthContext', () => ({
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
  created: '2026-01-01',
  totp_enabled: false,
  general_admin: true,
};

const readOnlyUser: AuthUser = {
  uuid: 'u-reader',
  name_first: 'Sanne',
  name_last: 'Bakker',
  email: 'sanne@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01',
  totp_enabled: false,
  permissions: [{ resource: 'MODULES', access: 'READ' }],
};

// Display current route path during component tests without adding real app routes
function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

// Render CmsModulesScreen at /cms/modules with route probes for all target paths
function renderCmsModulesScreen() {
  return render(
    <MemoryRouter initialEntries={['/cms/modules']}>
      <Routes>
        <Route
          path="/cms/modules"
          element={
            <>
              <CmsModulesScreen />
              <LocationProbe />
            </>
          }
        />
        <Route path="/cms" element={<LocationProbe />} />
        <Route path="/cms/users" element={<LocationProbe />} />
        <Route path="/cms/modules/nieuw" element={<LocationProbe />} />
        <Route path="/cms/modules/:id" element={<LocationProbe />} />
        <Route path="/cms/modules/:id/bewerken" element={<LocationProbe />} />
        <Route path="/leesinstellingen" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

// Build a sample module DTO with sensible defaults for component tests
function makeModule(overrides: Partial<moduleService.CmsModuleDto> = {}): moduleService.CmsModuleDto {
  return {
    uuid: 'mod-1',
    department_uuid: 'dept-1',
    department: {
      uuid: 'dept-1',
      name: 'Kraamafdeling',
      description: null,
      company_uuid: 'c-1',
    },
    title: 'Kraamzorg',
    description: null,
    estimated_study_time: 30,
    certificate_enabled: false,
    ...overrides,
  };
}

describe('CmsModulesScreen', () => {
  beforeEach(() => {
    mockedUseAuth.mockReturnValue({
      user: adminUser,
      token: 'jwt-admin',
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

  it('shows CMS header, loading state, and renders modules in exact API order with fallback title', async () => {
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({ uuid: 'mod-z', title: 'Zorgpad kraambed' }),
      makeModule({ uuid: 'mod-empty', title: null }),
      makeModule({ uuid: 'mod-a', title: 'Acute zorg' }),
    ]);

    renderCmsModulesScreen();

    expect(screen.getByRole('status', { name: 'Modules laden' })).toBeInTheDocument();
    expect(screen.getByTestId('cms-module-button')).toHaveAttribute('aria-current', 'page');

    await screen.findByRole('link', { name: 'Zorgpad kraambed' });
    const links = within(screen.getByRole('main')).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Zorgpad kraambed',
      'Naamloze module',
      'Acute zorg',
    ]);
    // Single department only: muted department label should stay hidden
    expect(screen.queryByText('Kraamafdeling')).not.toBeInTheDocument();
  });

  it('shows an error alert when loading fails and retries GET /api/cms/modules', async () => {
    const user = userEvent.setup();
    const getModulesSpy = vi
      .spyOn(moduleService, 'getModules')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([makeModule({ uuid: 'mod-1', title: 'Kraamzorg' })]);

    renderCmsModulesScreen();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'De modules kunnen niet worden geladen.',
    );
    await user.click(screen.getByTestId('modules-retry-button'));

    expect(await screen.findByTestId('module-link-mod-1')).toHaveTextContent('Kraamzorg');
    expect(getModulesSpy).toHaveBeenCalledTimes(2);
  });

  it('shows muted department subtitles only when modules belong to multiple departments and filters via search', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({
        uuid: 'mod-1',
        title: 'Kraamzorg',
        department_uuid: 'dept-1',
        department: {
          uuid: 'dept-1',
          name: 'Kraamafdeling',
          description: null,
          company_uuid: 'c-1',
        },
      }),
      makeModule({
        uuid: 'mod-2',
        title: 'Observaties',
        department_uuid: 'dept-2',
        department: {
          uuid: 'dept-2',
          name: 'Neonatologie',
          description: null,
          company_uuid: 'c-1',
        },
      }),
    ]);

    renderCmsModulesScreen();

    expect(await screen.findByText('Kraamafdeling')).toBeInTheDocument();
    expect(screen.getByText('Neonatologie')).toBeInTheDocument();

    const searchInput = screen.getByTestId('modules-search-input');
    await user.type(searchInput, 'neonat');

    expect(screen.queryByTestId('module-row-mod-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('module-row-mod-2')).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'onbekend');
    expect(screen.getByText('Geen modules gevonden.')).toBeInTheDocument();
  });

  it('shows calm empty state when the CMS API returns no modules', async () => {
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([]);

    renderCmsModulesScreen();

    expect(await screen.findByText('Er zijn nog geen modules.')).toBeInTheDocument();
  });

  it('hides write buttons for read-only CMS users', async () => {
    mockedUseAuth.mockReturnValue({
      user: readOnlyUser,
      token: 'jwt-reader',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn().mockResolvedValue(undefined),
    });
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({ uuid: 'mod-1', title: 'Kraamzorg' }),
    ]);

    renderCmsModulesScreen();

    expect(await screen.findByTestId('module-link-mod-1')).toBeInTheDocument();
    expect(screen.queryByTestId('add-module-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('module-edit-mod-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('module-delete-mod-1')).not.toBeInTheDocument();
  });

  it('navigates on row link, add, edit, and header settings clicks without nesting buttons inside links', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({ uuid: 'mod-1', title: 'Kraamzorg' }),
    ]);

    const { unmount } = renderCmsModulesScreen();
    const rowLink = await screen.findByTestId('module-link-mod-1');
    expect(rowLink.querySelector('button')).toBeNull();

    await user.click(rowLink);
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1');
    unmount();

    const addView = renderCmsModulesScreen();
    await user.click(await screen.findByTestId('add-module-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/nieuw');
    addView.unmount();

    const editView = renderCmsModulesScreen();
    await user.click(await screen.findByTestId('module-edit-mod-1'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1/bewerken');
    editView.unmount();

    const settingsView = renderCmsModulesScreen();
    await screen.findByTestId('module-link-mod-1');
    await user.click(screen.getByTestId('settings-button'));
    await user.click(screen.getByTestId('settings-security-option'));
    expect(screen.getByTestId('location')).toHaveTextContent('/leesinstellingen');
    settingsView.unmount();
  });

  it('confirms module archiving, locks buttons while pending, and removes the module with a status banner on success', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({ uuid: 'mod-1', title: 'Kraamzorg' }),
      makeModule({ uuid: 'mod-2', title: 'Postnatale zorg' }),
    ]);

    let resolveDelete: (() => void) | undefined;
    const deleteSpy = vi.spyOn(moduleService, 'deleteModule').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        }),
    );

    renderCmsModulesScreen();
    const deleteTrigger = await screen.findByTestId('module-delete-mod-1');
    expect(deleteTrigger).toHaveTextContent('Archiveren');

    // Open and cancel via Escape first to verify focus restoration and zero API calls
    await user.click(deleteTrigger);
    const dialog = screen.getByTestId('delete-module-dialog');
    expect(within(dialog).getByRole('heading', { name: 'Module archiveren' })).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Weet je zeker dat je de module 'Kraamzorg' wilt archiveren\?/),
    ).toBeInTheDocument();
    expect(screen.getByTestId('delete-module-cancel-button')).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('delete-module-dialog')).not.toBeInTheDocument();
    expect(deleteTrigger).toHaveFocus();
    expect(deleteSpy).not.toHaveBeenCalled();

    // Open again and confirm archiving
    await user.click(deleteTrigger);
    const confirmButton = screen.getByTestId('delete-module-confirm-button');
    const cancelButton = screen.getByTestId('delete-module-cancel-button');
    await user.click(confirmButton);

    expect(deleteSpy).toHaveBeenCalledWith('mod-1', 'jwt-admin');
    expect(confirmButton).toBeDisabled();
    expect(confirmButton).toHaveTextContent('Archiveren...');
    expect(cancelButton).toBeDisabled();

    resolveDelete?.();

    await waitFor(() => {
      expect(screen.queryByTestId('delete-module-dialog')).not.toBeInTheDocument();
    });
    expect(screen.queryByTestId('module-row-mod-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('module-row-mod-2')).toBeInTheDocument();
    expect(screen.getByTestId('modules-status')).toHaveTextContent(
      'Module "Kraamzorg" is gearchiveerd.',
    );
    expect(screen.getByTestId('modules-heading')).toHaveFocus();
  });

  it('shows an error alert in the dialog and preserves the module list when DELETE fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([
      makeModule({ uuid: 'mod-1', title: 'Kraamzorg' }),
    ]);
    vi.spyOn(moduleService, 'deleteModule').mockRejectedValue(new Error('Server error'));

    renderCmsModulesScreen();

    await user.click(await screen.findByTestId('module-delete-mod-1'));
    await user.click(screen.getByTestId('delete-module-confirm-button'));

    expect(await screen.findByTestId('delete-module-error')).toHaveTextContent(
      'De module kon niet worden gearchiveerd. Probeer het opnieuw.',
    );
    expect(screen.getByTestId('delete-module-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('module-row-mod-1')).toBeInTheDocument();
  });
});
