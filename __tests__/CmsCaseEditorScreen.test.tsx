import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsCaseEditorScreen } from '../src/screens/CmsCaseEditorScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import * as editorService from '../src/services/cmsCaseEditorService';
import { saveCaseEditorDraft } from '../src/utils/caseEditorDraftStorage';
import { buildCaseGraph, renameStep } from '../src/utils/caseGraph';

vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

// Provide a minimal ResizeObserver shim for @xyflow/react inside jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (typeof window.ResizeObserver === 'undefined') {
    window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
  }
});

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
  permissions: [{ resource: 'CASES', access: 'READ' }],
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

function mockMatchMedia(isDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: isDesktop,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function buildEditorData(
  overrides: Partial<editorService.CmsCaseEditorData> = {},
): editorService.CmsCaseEditorData {
  const questions: editorService.CmsQuestionDto[] = [
    {
      uuid: 'q-1',
      case_uuid: 'case-1',
      title: 'Vraag 1',
      description: 'Vraag 1 body',
      type: 'TRUE_FALSE',
      option_sort_type: 'INDEX',
      is_branching: false,
    },
    {
      uuid: 'q-2',
      case_uuid: 'case-1',
      title: 'Beslismoment 1',
      description: 'Kies beleid',
      type: 'MULTIPLE_CHOICE',
      option_sort_type: 'INDEX',
      is_branching: true,
    },
    {
      uuid: 'q-3',
      case_uuid: 'case-1',
      title: 'Vraag 2',
      description: 'Vervolg',
      type: 'MULTIPLE_CHOICE',
      option_sort_type: 'INDEX',
      is_branching: false,
    },
  ];
  const options: editorService.CmsOptionDto[] = [
    {
      uuid: 'opt-1',
      question_uuid: 'q-1',
      next_question_uuid: 'q-2',
      ends_case: false,
      is_correct: true,
      explanation: null,
      text: 'Ja',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-2',
      question_uuid: 'q-2',
      next_question_uuid: 'q-3',
      ends_case: false,
      is_correct: true,
      explanation: null,
      text: 'Direct oxytocine geven',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-3',
      question_uuid: 'q-3',
      next_question_uuid: null,
      ends_case: true,
      is_correct: true,
      explanation: null,
      text: 'Afgerond',
      image_uuid: null,
      sort_index: 0,
    },
  ];

  const caseData: editorService.CmsEditorCaseDto = {
    uuid: 'case-1',
    module_uuid: 'mod-1',
    name: 'Actief bloedverlies na bevalling',
    description: 'Intro',
    background_text: 'Mevrouw C.',
    estimated_study_time: 15,
    start_question_uuid: 'q-1',
    sort_index: 0,
    type: 'CASE',
    status: 'DRAFT',
    category: 'INWERKEN',
    version: 1,
  };

  return {
    moduleId: 'mod-1',
    moduleTitle: 'Kraamzorg',
    caseData,
    caseStatus: 'draft',
    caseCategoryLabel: 'Inwerken',
    caseVersion: 1,
    nextSortIndex: 1,
    graph: buildCaseGraph('q-1', questions, options),
    originalQuestions: questions,
    originalOptions: options,
    ...overrides,
  };
}

function renderEditor(initialPath = '/cms/modules/mod-1/cases/case-1/edit') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/cms/modules/:id/cases/:caseId/edit" element={<CmsCaseEditorScreen />} />
        <Route
          path="/cms/modules/:id/cases/:caseId/edit/steps/:stepId"
          element={<div data-testid="step-editor-route">Stap-editor</div>}
        />
        <Route path="/cms/modules/:id" element={<div data-testid="module-list-route">Overzicht</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsCaseEditorScreen', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    mockMatchMedia(false); // Mobile vertical outline renders full DOM cleanly in jsdom; desktop canvas tested separately
    mockedUseAuth.mockReturnValue({
      user: adminUser,
      token: 'tok-admin',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('redirects nurses away from /cms/modules/:id/cases/:caseId/edit to /menu', async () => {
    mockedUseAuth.mockReturnValue({
      user: nurseUser,
      token: 'tok-nurse',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/cms/modules/mod-1/cases/case-1/edit']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Welkom terug/i)).toBeInTheDocument();
  });

  it('shows loading, 404 back state, and retry error state', async () => {
    const loadSpy = vi
      .spyOn(editorService, 'loadCmsCaseEditorData')
      .mockRejectedValueOnce(new ApiError(404, 'Not Found'));

    const first = renderEditor();
    expect(await screen.findByTestId('cms-editor-not-found')).toHaveTextContent(
      'Deze casus kon niet worden gevonden.',
    );
    first.unmount();

    loadSpy.mockRejectedValueOnce(new Error('Network down'));
    renderEditor();
    const retryBtn = await screen.findByTestId('cms-editor-retry-button');
    loadSpy.mockResolvedValueOnce(buildEditorData());
    await userEvent.click(retryBtn);

    expect(await screen.findByTestId('cms-editor-title')).toHaveTextContent(
      'Actief bloedverlies na bevalling',
    );
  });

  it('lets read-only CMS users inspect the case without showing edit buttons', async () => {
    mockedUseAuth.mockReturnValue({
      user: readOnlyCmsUser,
      token: 'tok-read',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());

    renderEditor();
    expect(await screen.findByTestId('cms-editor-title')).toHaveTextContent(
      'Actief bloedverlies na bevalling',
    );
    expect(screen.queryByTestId('cms-editor-edit-structure-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-editor-edit-details-button')).not.toBeInTheDocument();

    // Clicking Introductie in view mode navigates to the Introductie step content editor (spec 23)
    await userEvent.click(screen.getByTestId('cms-editor-intro-card'));
    expect(await screen.findByTestId('step-editor-route')).toBeInTheDocument();
  });

  it('renders archived cases strictly read-only with archived banner', async () => {
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(
      buildEditorData({ caseStatus: 'archived' }),
    );

    renderEditor();
    expect(await screen.findByTestId('cms-editor-archived-banner')).toHaveTextContent(
      'Deze casus is gearchiveerd en kan niet worden bewerkt.',
    );
    expect(screen.queryByTestId('cms-editor-toolbar')).not.toBeInTheDocument();
  });

  it('supports Gegevens bewerken modal with publish gating on Concept and locked status on Gepubliceerd', async () => {
    const user = userEvent.setup();
    const saveDetailsSpy = vi.spyOn(editorService, 'saveCmsCaseDetails').mockResolvedValue({
      caseData: { ...buildEditorData().caseData, name: 'Aangepaste casus', estimated_study_time: 20 },
      caseStatus: 'published',
      caseCategoryLabel: 'Verdieping',
    });

    // Load a complete Concept case -> Gepubliceerd is enabled
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());
    renderEditor();
    await screen.findByTestId('cms-editor-title');

    await user.click(screen.getByTestId('cms-editor-edit-details-button'));
    const modal = screen.getByTestId('cms-details-modal');
    expect(within(modal).getByTestId('cms-details-status-published')).not.toBeDisabled();

    const nameInput = within(modal).getByTestId('cms-details-name-input');
    await user.clear(nameInput);
    await user.type(nameInput, 'Aangepaste casus');
    await user.click(within(modal).getByTestId('cms-details-cat-verdieping'));
    await user.click(within(modal).getByTestId('cms-details-status-published'));
    await user.click(within(modal).getByTestId('cms-details-save-button'));

    await waitFor(() => expect(saveDetailsSpy).toHaveBeenCalled());
    expect(screen.getByTestId('cms-editor-status-badge')).toHaveTextContent('Gepubliceerd');

    // Re-open Gegevens bewerken now that status is Gepubliceerd -> Concept is disabled, metadata editable
    await user.click(screen.getByTestId('cms-editor-edit-details-button'));
    expect(screen.getByTestId('cms-details-status-draft')).toBeDisabled();
    expect(screen.getByTestId('cms-details-name-input')).not.toBeDisabled();
  });

  it('prompts confirmation to clone a Gepubliceerd case into Concept v2 when clicking Structuur bewerken', async () => {
    const user = userEvent.setup();
    const publishedData = buildEditorData({ caseStatus: 'published' });
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(publishedData);
    const cloneSpy = vi.spyOn(editorService, 'clonePublishedCaseToDraft').mockResolvedValue({
      newCase: { ...publishedData.caseData, uuid: 'case-v2', status: 'DRAFT', version: 2 },
      nextVersion: 2,
      questionIdMap: { 'q-1': 'q-1-v2', 'q-2': 'q-2-v2', 'q-3': 'q-3-v2' },
    });

    renderEditor();
    await screen.findByTestId('cms-editor-title');

    await user.click(screen.getByTestId('cms-editor-edit-structure-button'));
    expect(screen.getByTestId('cms-clone-dialog')).toHaveTextContent('Nieuwe conceptversie aanmaken?');
    await user.click(screen.getByTestId('cms-clone-confirm-button'));

    await waitFor(() => expect(cloneSpy).toHaveBeenCalled());
  });

  it('edits structure: rename, Stappen modal (no Situatie), unlink preserving answer, swap, undo, and unsaved guard', async () => {
    const user = userEvent.setup();
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());

    renderEditor();
    await screen.findByTestId('cms-editor-title');

    await user.click(screen.getByTestId('cms-editor-edit-structure-button'));
    expect(screen.queryByTestId('cms-editor-edit-details-button')).not.toBeInTheDocument();

    // Select Vraag 1 and rename it
    await user.click(screen.getByTestId('cms-mobile-select-q-1'));
    await user.click(screen.getByTestId('cms-mobile-rename-q-1'));
    const renameInput = screen.getByTestId('cms-rename-input');
    await user.clear(renameInput);
    await user.type(renameInput, 'Controleer bloeddruk');
    await user.click(screen.getByTestId('cms-rename-confirm-button'));
    expect(screen.getByText('Controleer bloeddruk')).toBeInTheDocument();

    // Open Stappen modal from Beslismoment 1 -> Situatie, answer picker, and answer text input must NOT be rendered; Nieuwe stap & Bestaande stap koppelen tabs stay available
    await user.click(screen.getByTestId('cms-mobile-select-q-2'));
    await user.click(screen.getByTestId('cms-mobile-branch-q-2'));
    const stepModal = screen.getByTestId('cms-step-modal');
    expect(within(stepModal).queryByText('Situatie')).not.toBeInTheDocument();
    expect(within(stepModal).queryByTestId('cms-step-branch-answer-select')).not.toBeInTheDocument();
    expect(within(stepModal).queryByTestId('cms-step-new-answer-input')).not.toBeInTheDocument();
    expect(within(stepModal).getByTestId('cms-step-tab-new')).toBeInTheDocument();
    expect(within(stepModal).getByTestId('cms-step-tab-existing')).toBeInTheDocument();
    expect(within(stepModal).getByTestId('cms-step-choice-RETRY')).toBeInTheDocument();
    await user.click(within(stepModal).getByTestId('cms-step-choice-RETRY'));
    await user.click(within(stepModal).getByTestId('cms-step-confirm-button'));

    // Unlink Beslismoment 1 -> Vraag 2 -> preserves answer text and updates readiness pill
    await user.click(screen.getByTestId('cms-mobile-unlink-q-2__q-3'));
    await user.click(screen.getByTestId('cms-unlink-confirm-button'));
    expect(screen.getByTestId('cms-editor-readiness-pill')).toHaveTextContent('Voor publicatie nodig');

    // Undo restores the unlinked arrow
    await user.click(screen.getByTestId('cms-editor-undo-button'));
    expect(screen.getByTestId('cms-editor-readiness-pill')).toHaveTextContent('Structuur compleet');

    // Clicking Annuleren while dirty opens the 3-action unsaved changes dialog
    await user.click(screen.getByTestId('cms-editor-cancel-button'));
    expect(screen.getByTestId('cms-unsaved-graph-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-unsaved-discard-button'));
    expect(screen.getByTestId('cms-editor-edit-structure-button')).toBeInTheDocument();
  });

  it('offers local sessionStorage draft recovery and renders desktop React Flow canvas at >= 900px', async () => {
    const user = userEvent.setup();
    const data = buildEditorData();
    const modified = renameStep(data.graph, 'q-1', 'Herstelde vraag');
    saveCaseEditorDraft('case-1', modified);

    mockMatchMedia(true);
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(data);

    renderEditor();
    expect(await screen.findByTestId('cms-editor-desktop-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('cms-editor-draft-recovery-banner')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-editor-restore-draft-button'));
    expect(screen.getByTestId('cms-editor-save-button')).toBeInTheDocument();
  });

  it('allows clicking a desktop flowchart node in view mode to open its step editor', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true);
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());

    renderEditor();
    const nodeBtn = await screen.findByTestId('cms-flow-node-q-1');
    const wrapper = nodeBtn.closest('.react-flow__node') as HTMLElement | null;
    expect(wrapper?.style.pointerEvents).toBe('all');

    await user.click(nodeBtn);
    expect(await screen.findByTestId('step-editor-route')).toBeInTheDocument();
  });
});
