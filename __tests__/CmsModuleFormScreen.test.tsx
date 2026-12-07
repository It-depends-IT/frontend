import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsModuleFormScreen } from '../src/screens/CmsModuleFormScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import * as moduleService from '../src/services/moduleService';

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

const readOnlyUser: AuthUser = {
  uuid: 'u-reader',
  name_first: 'Robin',
  name_last: 'Reader',
  email: 'robin@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  permissions: [{ resource: 'MODULES', access: 'READ' }],
};

const departments: moduleService.CmsDepartmentDto[] = [
  { uuid: 'dept-1', name: 'Kraamafdeling', description: null, company_uuid: 'c-1' },
  { uuid: 'dept-2', name: 'Neonatologie', description: null, company_uuid: 'c-1' },
];

const existingModule: moduleService.CmsModuleDto = {
  uuid: 'mod-1',
  department_uuid: 'dept-1',
  department: departments[0],
  title: 'Inwerken kraamafdeling',
  description: 'Inwerkmodule',
  estimated_study_time: 45,
  certificate_enabled: true,
};

// Expose current route path during component tests
function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

// Render module create or edit screen with route probes
function renderModuleFormScreen(initialEntry: string, mode: 'create' | 'edit') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path={mode === 'create' ? '/cms/modules/nieuw' : '/cms/modules/:id/bewerken'}
          element={
            <>
              <CmsModuleFormScreen mode={mode} />
              <LocationProbe />
            </>
          }
        />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsModuleFormScreen', () => {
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
      signOut: vi.fn().mockResolvedValue(undefined),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pre-selects a single department, validates required fields, submits POST /api/cms/modules, and navigates back to /cms/modules', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getDepartments').mockResolvedValue([departments[0]]);
    const createSpy = vi.spyOn(moduleService, 'createModule').mockResolvedValue(existingModule);

    renderModuleFormScreen('/cms/modules/nieuw', 'create');

    expect(await screen.findByTestId('module-title-input')).toBeInTheDocument();
    expect(screen.getByTestId('module-department-select')).toHaveValue('dept-1');
    expect(screen.queryByTestId('module-issue-existing-checkbox')).not.toBeInTheDocument();

    // Empty submit triggers literal Dutch validation without calling API
    await user.click(screen.getByTestId('module-form-submit-button'));
    expect(screen.getByTestId('module-title-input-error')).toHaveTextContent('Vul een titel in.');
    expect(createSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('module-title-input'), '  Basis kraamzorg  ');
    await user.type(screen.getByTestId('module-description-input'), 'Korte omschrijving');
    await user.type(screen.getByTestId('module-study-time-input'), '30');
    await user.click(screen.getByTestId('module-certificate-checkbox'));
    await user.click(screen.getByTestId('module-form-submit-button'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        {
          department_uuid: 'dept-1',
          title: 'Basis kraamzorg',
          description: 'Korte omschrijving',
          estimated_study_time: 30,
          certificate_enabled: true,
        },
        'jwt-admin',
      );
    });
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
  });

  it('falls back to departments from GET /api/cms/modules when GET /api/cms/company-departments returns 403', async () => {
    vi.spyOn(moduleService, 'getDepartments').mockRejectedValue(new ApiError(403, 'Forbidden'));
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([existingModule]);

    renderModuleFormScreen('/cms/modules/nieuw', 'create');

    const select = await screen.findByTestId('module-department-select');
    expect(select).toHaveValue('dept-1');
    expect(screen.getByRole('option', { name: 'Kraamafdeling' })).toBeInTheDocument();
  });

  it('loads module for edit, toggles issue_existing_certificates with certificate_enabled, and preserves values on API save error', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getModuleById').mockResolvedValue(existingModule);
    vi.spyOn(moduleService, 'getDepartments').mockResolvedValue(departments);
    const updateSpy = vi
      .spyOn(moduleService, 'updateModule')
      .mockRejectedValueOnce(new ApiError(500, 'Serverfout'))
      .mockResolvedValueOnce(existingModule);

    renderModuleFormScreen('/cms/modules/mod-1/bewerken', 'edit');

    expect(await screen.findByTestId('module-title-input')).toHaveValue('Inwerken kraamafdeling');
    expect(screen.getByTestId('module-department-select')).toHaveValue('dept-1');
    expect(screen.getByTestId('module-certificate-checkbox')).toBeChecked();
    expect(screen.getByTestId('module-issue-existing-checkbox')).not.toBeChecked();

    // Unchecking certificate_enabled hides and resets issue_existing_certificates
    await user.click(screen.getByTestId('module-issue-existing-checkbox'));
    expect(screen.getByTestId('module-issue-existing-checkbox')).toBeChecked();
    await user.click(screen.getByTestId('module-certificate-checkbox'));
    expect(screen.queryByTestId('module-issue-existing-checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('module-certificate-checkbox'));
    expect(screen.getByTestId('module-issue-existing-checkbox')).not.toBeChecked();

    await user.click(screen.getByTestId('module-issue-existing-checkbox'));
    await user.clear(screen.getByTestId('module-title-input'));
    await user.type(screen.getByTestId('module-title-input'), 'Inwerken V2');

    // First submit fails: entered values stay intact and error alert is shown
    await user.click(screen.getByTestId('module-form-submit-button'));
    expect(await screen.findByTestId('module-form-error')).toBeInTheDocument();
    expect(screen.getByTestId('module-title-input')).toHaveValue('Inwerken V2');

    // Second submit succeeds
    await user.click(screen.getByTestId('module-form-submit-button'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenLastCalledWith(
        'mod-1',
        {
          department_uuid: 'dept-1',
          title: 'Inwerken V2',
          description: 'Inwerkmodule',
          estimated_study_time: 45,
          certificate_enabled: true,
          issue_existing_certificates: true,
        },
        'jwt-admin',
      );
    });
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
  });

  it('asks for confirmation before leaving a dirty form and returns immediately when clean', async () => {
    const user = userEvent.setup();
    vi.spyOn(moduleService, 'getDepartments').mockResolvedValue(departments);

    const cleanView = renderModuleFormScreen('/cms/modules/nieuw', 'create');
    await screen.findByTestId('module-title-input');
    await user.click(screen.getByTestId('module-form-cancel-button'));
    expect(screen.queryByTestId('unsaved-changes-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
    cleanView.unmount();

    renderModuleFormScreen('/cms/modules/nieuw', 'create');
    await user.type(await screen.findByTestId('module-title-input'), 'Concept');
    const backButton = screen.getByTestId('module-form-back-button');
    await user.click(backButton);

    expect(screen.getByTestId('unsaved-changes-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('unsaved-changes-stay-button')).toHaveFocus();

    await user.click(screen.getByTestId('unsaved-changes-stay-button'));
    expect(screen.queryByTestId('unsaved-changes-dialog')).not.toBeInTheDocument();
    expect(backButton).toHaveFocus();

    await user.click(screen.getByTestId('module-form-cancel-button'));
    await user.click(screen.getByTestId('unsaved-changes-discard-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
  });

  it('renders 404 back action and general error retry state on edit load failure', async () => {
    const user = userEvent.setup();
    const getModuleSpy = vi
      .spyOn(moduleService, 'getModuleById')
      .mockRejectedValueOnce(new ApiError(404, 'Not found'));
    vi.spyOn(moduleService, 'getDepartments').mockResolvedValue(departments);

    const r1 = renderModuleFormScreen('/cms/modules/missing/bewerken', 'edit');
    expect(await screen.findByTestId('module-form-not-found')).toHaveTextContent(
      'Deze module kon niet worden gevonden.',
    );
    await user.click(screen.getByTestId('module-form-back-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
    r1.unmount();

    getModuleSpy
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(existingModule);

    renderModuleFormScreen('/cms/modules/mod-1/bewerken', 'edit');
    expect(await screen.findByTestId('module-form-load-error')).toBeInTheDocument();
    await user.click(screen.getByTestId('module-form-retry-button'));
    expect(await screen.findByTestId('module-title-input')).toHaveValue('Inwerken kraamafdeling');
  });

  it('redirects read-only CMS users away from /cms/modules/nieuw and /cms/modules/:id/bewerken to /cms/modules', async () => {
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
    vi.spyOn(moduleService, 'getModules').mockResolvedValue([existingModule]);

    const r1 = render(
      <MemoryRouter initialEntries={['/cms/modules/nieuw']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('modules-heading')).toHaveTextContent('Modules');
    r1.unmount();

    render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1/bewerken']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('modules-heading')).toHaveTextContent('Modules');
  });
});
