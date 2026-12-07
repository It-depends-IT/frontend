import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsCaseFormScreen } from '../src/screens/CmsCaseFormScreen';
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

const readOnlyUser: AuthUser = {
  uuid: 'u-reader',
  name_first: 'Robin',
  name_last: 'Reader',
  email: 'robin@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  permissions: [{ resource: 'CASES', access: 'READ' }],
};

// Expose current pathname and query string inside component tests
function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

// Render case create or edit screen with route probes
function renderCaseFormScreen(initialEntry: string, mode: 'create' | 'edit') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path={
            mode === 'create'
              ? '/cms/modules/:id/cases/new'
              : '/cms/modules/:id/cases/:caseId/edit'
          }
          element={
            <>
              <CmsCaseFormScreen mode={mode} />
              <LocationProbe />
            </>
          }
        />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsCaseFormScreen', () => {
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

  it('creates a new case with computed sort_index and start_question_uuid null, returning to Concept without a banner', async () => {
    const user = userEvent.setup();
    vi.spyOn(cmsCasesService, 'loadCmsCaseCreateContext').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Inwerken kraamafdeling',
      nextSortIndex: 3,
    });
    const createSpy = vi.spyOn(cmsCasesService, 'createCmsCase').mockResolvedValue({
      uuid: 'case-new',
      module_uuid: 'mod-1',
      name: 'Haemorrhagia postpartum',
      type: 'CASE',
      sort_index: 3,
      start_question_uuid: null,
    });

    renderCaseFormScreen('/cms/modules/mod-1/cases/new', 'create');

    expect(await screen.findByTestId('case-name-input')).toBeInTheDocument();
    expect(screen.getByText('Module - Inwerken kraamafdeling')).toBeInTheDocument();
    expect(screen.getByTestId('case-form-heading')).toHaveTextContent('Casus toevoegen');
    expect(screen.getByTestId('case-type-select')).toHaveValue('CASE');

    // Empty name triggers validation
    await user.click(screen.getByTestId('case-form-submit-button'));
    expect(screen.getByTestId('case-name-input-error')).toHaveTextContent('Vul een naam in.');
    expect(createSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('case-name-input'), '  Haemorrhagia postpartum  ');
    await user.type(screen.getByTestId('case-description-input'), 'Ruim bloedverlies');
    await user.type(screen.getByTestId('case-background-input'), 'Mevrouw C. is net bevallen.');
    await user.type(screen.getByTestId('case-study-time-input'), '15');
    await user.click(screen.getByTestId('case-form-submit-button'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith('jwt-admin', {
        module_uuid: 'mod-1',
        type: 'CASE',
        sort_index: 3,
        name: 'Haemorrhagia postpartum',
        description: 'Ruim bloedverlies',
        background_text: 'Mevrouw C. is net bevallen.',
        estimated_study_time: 15,
        start_question_uuid: null,
      });
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?status=concept',
    );
  });

  it('pre-selects TEST from ?type=TEST and allows switching type before creating', async () => {
    const user = userEvent.setup();
    vi.spyOn(cmsCasesService, 'loadCmsCaseCreateContext').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      nextSortIndex: 0,
    });
    const createSpy = vi.spyOn(cmsCasesService, 'createCmsCase').mockResolvedValue({
      uuid: 'test-new',
      module_uuid: 'mod-1',
      name: 'Eindtoets',
      type: 'TEST',
      sort_index: 0,
      start_question_uuid: null,
    });

    renderCaseFormScreen('/cms/modules/mod-1/cases/new?type=TEST', 'create');

    expect(await screen.findByTestId('case-type-select')).toHaveValue('TEST');
    expect(screen.getByTestId('case-form-heading')).toHaveTextContent('Eindtoets toevoegen');
    expect(screen.getByTestId('case-form-submit-button')).toHaveTextContent('Eindtoets opslaan');

    await user.type(screen.getByTestId('case-name-input'), 'Eindtoets');
    await user.click(screen.getByTestId('case-form-submit-button'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        'jwt-admin',
        expect.objectContaining({ type: 'TEST', sort_index: 0, start_question_uuid: null }),
      );
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?tab=eindtoets&status=concept',
    );
  });

  it('updates a Concept case in place via PUT /api/cms/cases/:caseId and keeps entered values on API error', async () => {
    const user = userEvent.setup();
    vi.spyOn(cmsCasesService, 'loadCmsCaseEditContext').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      nextSortIndex: 5,
      caseStatus: 'draft',
      caseData: {
        uuid: 'case-draft',
        module_uuid: 'mod-1',
        name: 'Concept casus',
        type: 'CASE',
        description: 'Oude beschrijving',
        background_text: 'Achtergrond',
        estimated_study_time: 12,
        sort_index: 2,
        start_question_uuid: null,
      },
    });
    const updateSpy = vi
      .spyOn(cmsCasesService, 'updateCmsCase')
      .mockRejectedValueOnce(new ApiError(500, 'Serverfout'))
      .mockResolvedValueOnce({ uuid: 'case-draft', module_uuid: 'mod-1' });
    const createSpy = vi.spyOn(cmsCasesService, 'createCmsCase');

    renderCaseFormScreen('/cms/modules/mod-1/cases/case-draft/edit', 'edit');

    expect(await screen.findByTestId('case-name-input')).toHaveValue('Concept casus');
    expect(screen.queryByTestId('case-form-published-notice')).not.toBeInTheDocument();
    expect(screen.getByTestId('case-form-submit-button')).toHaveTextContent('Wijzigingen opslaan');

    await user.clear(screen.getByTestId('case-name-input'));
    await user.type(screen.getByTestId('case-name-input'), 'Bijgewerkt concept');

    // First submit fails: input stays intact
    await user.click(screen.getByTestId('case-form-submit-button'));
    expect(await screen.findByTestId('case-form-error')).toBeInTheDocument();
    expect(screen.getByTestId('case-name-input')).toHaveValue('Bijgewerkt concept');

    // Second submit updates via PUT and never calls POST
    await user.click(screen.getByTestId('case-form-submit-button'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenLastCalledWith('jwt-admin', 'case-draft', {
        module_uuid: 'mod-1',
        type: 'CASE',
        sort_index: 2,
        name: 'Bijgewerkt concept',
        description: 'Oude beschrijving',
        background_text: 'Achtergrond',
        estimated_study_time: 12,
        start_question_uuid: null,
      });
    });
    expect(createSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?status=concept',
    );
  });

  it('creates a new Concept copy via POST when editing a Published case and never overwrites the published case', async () => {
    const user = userEvent.setup();
    vi.spyOn(cmsCasesService, 'loadCmsCaseEditContext').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      nextSortIndex: 4,
      caseStatus: 'published',
      caseData: {
        uuid: 'case-pub',
        module_uuid: 'mod-1',
        name: 'Haemorrhagia postpartum',
        type: 'CASE',
        description: 'Gepubliceerde beschrijving',
        background_text: 'Mevrouw C.',
        estimated_study_time: 10,
        sort_index: 1,
        start_question_uuid: 'q-1',
      },
    });
    const createSpy = vi.spyOn(cmsCasesService, 'createCmsCase').mockResolvedValue({
      uuid: 'case-copy',
      module_uuid: 'mod-1',
      name: 'Haemorrhagia postpartum V2',
      type: 'CASE',
      sort_index: 4,
      start_question_uuid: null,
    });
    const updateSpy = vi.spyOn(cmsCasesService, 'updateCmsCase');

    renderCaseFormScreen('/cms/modules/mod-1/cases/case-pub/edit', 'edit');

    expect(await screen.findByTestId('case-form-published-notice')).toHaveTextContent(
      'Deze casus is gepubliceerd. Bij het opslaan wordt een kopie als concept aangemaakt; de gepubliceerde casus blijft ongewijzigd.',
    );
    expect(screen.getByTestId('case-form-submit-button')).toHaveTextContent('Opslaan als concept');

    await user.clear(screen.getByTestId('case-name-input'));
    await user.type(screen.getByTestId('case-name-input'), 'Haemorrhagia postpartum V2');
    await user.click(screen.getByTestId('case-form-submit-button'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith('jwt-admin', {
        module_uuid: 'mod-1',
        type: 'CASE',
        sort_index: 4,
        name: 'Haemorrhagia postpartum V2',
        description: 'Gepubliceerde beschrijving',
        background_text: 'Mevrouw C.',
        estimated_study_time: 10,
        start_question_uuid: null,
      });
    });
    expect(updateSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?status=concept',
    );
  });

  it('blocks editing when an archived case edit URL is opened directly', async () => {
    const user = userEvent.setup();
    vi.spyOn(cmsCasesService, 'loadCmsCaseEditContext').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      nextSortIndex: 2,
      caseStatus: 'archived',
      caseData: {
        uuid: 'case-arch',
        module_uuid: 'mod-1',
        name: 'Oude casus',
        type: 'CASE',
        sort_index: 1,
        archived: true,
      },
    });

    renderCaseFormScreen('/cms/modules/mod-1/cases/case-arch/edit', 'edit');

    expect(await screen.findByTestId('case-form-archived-notice')).toHaveTextContent(
      'Gearchiveerde casussen kunnen niet worden bewerkt.',
    );
    expect(screen.queryByTestId('case-name-input')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('case-form-back-button'));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?status=gearchiveerd',
    );
  });

  it('prompts on unsaved changes when leaving and handles 404 and retry errors', async () => {
    const user = userEvent.setup();
    const loadEditSpy = vi
      .spyOn(cmsCasesService, 'loadCmsCaseEditContext')
      .mockRejectedValueOnce(new ApiError(404, 'Not found'));

    const r1 = renderCaseFormScreen('/cms/modules/mod-1/cases/missing/edit', 'edit');
    expect(await screen.findByTestId('case-form-not-found')).toHaveTextContent(
      'Deze casus kon niet worden gevonden.',
    );
    await user.click(screen.getByTestId('case-form-back-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1');
    r1.unmount();

    loadEditSpy
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        moduleId: 'mod-1',
        moduleTitle: 'Kraamzorg',
        nextSortIndex: 2,
        caseStatus: 'published',
        caseData: {
          uuid: 'case-pub',
          module_uuid: 'mod-1',
          name: 'Casus 1',
          type: 'CASE',
          sort_index: 1,
          start_question_uuid: 'q-1',
        },
      });
    const createSpy = vi.spyOn(cmsCasesService, 'createCmsCase');

    renderCaseFormScreen('/cms/modules/mod-1/cases/case-pub/edit', 'edit');
    expect(await screen.findByTestId('case-form-load-error')).toBeInTheDocument();
    await user.click(screen.getByTestId('case-form-retry-button'));

    await user.type(await screen.findByTestId('case-name-input'), ' gewijzigd');
    await user.click(screen.getByTestId('case-form-cancel-button'));
    expect(screen.getByTestId('unsaved-changes-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('unsaved-changes-discard-button'));

    // Cancelling a published case edit creates no copy
    expect(createSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1');
  });

  it('redirects read-only CMS users away from case create and edit routes back to /cms/modules/:id', async () => {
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
    vi.spyOn(cmsCasesService, 'getCmsModuleContent').mockResolvedValue({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      items: [],
    });

    const r1 = render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1/cases/new']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('cms-cases-heading')).toHaveTextContent('Casussen');
    r1.unmount();

    render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1/cases/case-1/edit']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('cms-cases-heading')).toHaveTextContent('Casussen');
  });
});
