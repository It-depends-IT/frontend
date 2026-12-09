import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { CmsCaseStepEditorScreen } from '../src/screens/CmsCaseStepEditorScreen';
import { AuthUser } from '../src/services/authService';
import * as assetService from '../src/services/cmsAssetService';
import * as editorService from '../src/services/cmsCaseEditorService';
import { buildCaseGraph, INTRO_STEP_ID, SITUATION_NODE_ID } from '../src/utils/caseGraph';
import { saveStepDraft } from '../src/utils/stepEditorDraftStorage';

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
      uuid: 'q-vraag',
      case_uuid: 'case-1',
      title: 'Fluxus vraag',
      description: 'Was het bloedverlies rond de bevalling een fluxus?',
      type: 'TRUE_FALSE',
      option_sort_type: 'INDEX',
      is_branching: false,
    },
    {
      uuid: 'q-beslis',
      case_uuid: 'case-1',
      title: 'Eerste handeling',
      description: 'Kies de optimale eerste handeling.',
      type: 'MULTIPLE_CHOICE',
      option_sort_type: 'INDEX',
      is_branching: true,
    },
    {
      uuid: 'q-mc',
      case_uuid: 'case-1',
      title: 'Vervolgstappen',
      description: 'Wat doe je nadat het bloedverlies afneemt?',
      type: 'MULTIPLE_CHOICE',
      option_sort_type: 'INDEX',
      is_branching: false,
    },
  ];

  const options: editorService.CmsOptionDto[] = [
    {
      uuid: 'opt-v1',
      question_uuid: 'q-vraag',
      next_question_uuid: 'q-beslis',
      ends_case: false,
      is_correct: false,
      explanation: '<p>800 ml is onder 1000 ml.</p>',
      text: 'Ja',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-v2',
      question_uuid: 'q-vraag',
      next_question_uuid: 'q-beslis',
      ends_case: false,
      is_correct: true,
      explanation: '<p>Juist, 800 ml is geen fluxus.</p>',
      text: 'Nee',
      image_uuid: null,
      sort_index: 1,
    },
    {
      uuid: 'opt-b1',
      question_uuid: 'q-beslis',
      next_question_uuid: 'q-mc',
      ends_case: false,
      is_correct: true,
      assessment: 'OPTIMAL',
      explanation: '<p>Optimale handeling.</p>',
      text: 'Op de assistentiebel drukken.',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-b2',
      question_uuid: 'q-beslis',
      next_question_uuid: null,
      ends_case: true,
      is_correct: false,
      assessment: 'UNSAFE',
      explanation: '<p>Onveilige handeling.</p>',
      text: '10 seconden afwachten.',
      image_uuid: null,
      sort_index: 1,
    },
    {
      uuid: 'opt-b3',
      question_uuid: 'q-beslis',
      next_question_uuid: null,
      ends_case: false,
      is_correct: false,
      assessment: 'AWKWARD',
      explanation: '<p>Onhandige handeling.</p>',
      text: 'Eerst de controles uitvoeren.',
      image_uuid: null,
      sort_index: 2,
    },
    {
      uuid: 'opt-m1',
      question_uuid: 'q-mc',
      next_question_uuid: null,
      ends_case: true,
      is_correct: true,
      explanation: '<p>Alle juiste keuzes geselecteerd.</p>',
      text: 'De vitale functies controleren.',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-m2',
      question_uuid: 'q-mc',
      next_question_uuid: null,
      ends_case: false,
      is_correct: true,
      explanation: '<p>Alle juiste keuzes geselecteerd.</p>',
      text: 'Het matje wegen.',
      image_uuid: null,
      sort_index: 1,
    },
    {
      uuid: 'opt-m3',
      question_uuid: 'q-mc',
      next_question_uuid: null,
      ends_case: false,
      is_correct: false,
      explanation: '<p>Nog niet compleet.</p>',
      text: 'Extra vocht buiten protocol.',
      image_uuid: null,
      sort_index: 2,
    },
  ];

  const caseData: editorService.CmsEditorCaseDto = {
    uuid: 'case-1',
    module_uuid: 'mod-1',
    name: 'Postpartum bloedverlies',
    description: '<p>Introductietekst</p>',
    background_text: '<p>Mevrouw C. is bevallen.</p>',
    estimated_study_time: 15,
    start_question_uuid: 'q-vraag',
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
    graph: buildCaseGraph('q-vraag', questions, options),
    originalQuestions: questions,
    originalOptions: options,
    ...overrides,
  };
}

function renderStepRoute(stepId: string) {
  return render(
    <MemoryRouter initialEntries={[`/cms/modules/mod-1/cases/case-1/edit/steps/${stepId}`]}>
      <Routes>
        <Route
          path="/cms/modules/:id/cases/:caseId/edit/steps/:stepId"
          element={<CmsCaseStepEditorScreen />}
        />
        <Route
          path="/cms/modules/:id/cases/:caseId/edit"
          element={<div data-testid="flowchart-route">Flowchart</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsCaseStepEditorScreen (spec 23)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    mockMatchMedia(true);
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

  it('redirects nurses away from the step editor route to /menu', async () => {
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
      <MemoryRouter initialEntries={['/cms/modules/mod-1/cases/case-1/edit/steps/introductie']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Welkom terug/i)).toBeInTheDocument();
  });

  it('shows 404 for unknown stepId and supports error retry', async () => {
    const loadSpy = vi
      .spyOn(editorService, 'loadCmsCaseEditorData')
      .mockResolvedValueOnce(buildEditorData());

    const first = renderStepRoute('does-not-exist');
    expect(await screen.findByTestId('cms-step-not-found')).toHaveTextContent(
      'Deze stap kon niet worden gevonden.',
    );
    first.unmount();

    loadSpy.mockRejectedValueOnce(new Error('Network fail'));
    renderStepRoute(INTRO_STEP_ID);
    const retryBtn = await screen.findByTestId('cms-step-retry-button');
    loadSpy.mockResolvedValueOnce(buildEditorData());
    await userEvent.click(retryBtn);
    expect(await screen.findByTestId('cms-step-editor-intro')).toBeInTheDocument();
  });

  it('renders Introductie, Situatie (with image upload), Casus Afgerond, and Casus Beëindigd editors', async () => {
    const user = userEvent.setup();
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());
    vi.spyOn(assetService, 'uploadCmsAsset').mockResolvedValue({
      uuid: 'asset-sit-1',
      filename: 'situatie.png',
      mimetype: 'image/png',
      path: 'https://cdn.example/situatie.png',
    });

    // Introductie
    const introView = renderStepRoute(INTRO_STEP_ID);
    expect(await screen.findByTestId('cms-step-editor-intro')).toBeInTheDocument();
    introView.unmount();

    // Situatie + valid image upload
    const sitView = renderStepRoute(SITUATION_NODE_ID);
    expect(await screen.findByTestId('cms-step-editor-situation')).toBeInTheDocument();
    const sitFileInput = screen.getByTestId('cms-situation-image-upload-input');
    const validFile = new File(['abc'], 'situatie.png', { type: 'image/png' });
    await user.upload(sitFileInput, validFile);
    expect(await screen.findByTestId('cms-situation-image-upload-preview')).toHaveAttribute(
      'src',
      'https://cdn.example/situatie.png',
    );
    sitView.unmount();

    // Casus Afgerond
    const finishView = renderStepRoute('end-finish-q-mc');
    expect(await screen.findByTestId('cms-step-editor-finish')).toBeInTheDocument();
    finishView.unmount();

    // Casus Beëindigd
    const retryView = renderStepRoute('end-retry-q-beslis');
    expect(await screen.findByTestId('cms-step-editor-retry')).toBeInTheDocument();
    retryView.unmount();
  });

  it('toggles Vraag between text rows and 3-column image cards, validates uploads, and allows incomplete Concept save', async () => {
    const user = userEvent.setup();
    const data = buildEditorData();
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(data);
    const saveSpy = vi.spyOn(editorService, 'saveCmsStepContent').mockResolvedValue(data);

    renderStepRoute('q-vraag');
    expect(await screen.findByTestId('cms-question-text-options')).toBeInTheDocument();

    // Toggle images on -> switches same node to card grid with optional image upload (no missing-image warnings)
    await user.click(screen.getByTestId('cms-question-images-toggle'));
    expect(screen.getByTestId('cms-question-image-grid')).toBeInTheDocument();

    // Invalid file size triggers literal Dutch alert without clearing other fields
    const oversizedFile = new File(['x'], 'te-groot.png', { type: 'image/png' });
    Object.defineProperty(oversizedFile, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(screen.getByTestId('cms-question-option-upload-0-input'), oversizedFile);
    expect(screen.getByTestId('cms-question-option-upload-0-error')).toHaveTextContent(
      'De afbeelding mag maximaal 5 MB groot zijn.',
    );

    // Clear Vraagtekst (incomplete draft) -> Opslaan still saves freely without blocking
    const questionInput = screen.getByTestId('cms-question-text-input');
    await user.clear(questionInput);
    await user.click(screen.getByTestId('cms-step-feedback-tab-incorrect'));
    expect(screen.getByTestId('cms-step-feedback-incorrect-editor')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-step-save-button'));
    await waitFor(() => expect(saveSpy).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('cms-step-status-banner')).toHaveTextContent(
      'Wijzigingen opgeslagen.',
    );
  });

  it('renders Beslismoment master-detail with 4 clinical ratings, no-optimal draft banner, and linked choice delete confirmation', async () => {
    const user = userEvent.setup();
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());

    renderStepRoute('q-beslis');
    expect(await screen.findByTestId('cms-decision-master-detail')).toBeInTheDocument();

    // Change choice A from OPTIMAL to APPROPRIATE -> calm no-optimal draft notice appears
    const ratingSelect = screen.getByTestId('cms-decision-rating-select');
    await user.selectOptions(ratingSelect, 'APPROPRIATE');
    expect(screen.getByTestId('cms-decision-no-optimal-banner')).toHaveTextContent(
      'er is nog geen keuze gemarkeerd als Optimale handeling',
    );

    // Add a 4th choice -> defaults to AWKWARD (Onhandige handeling)
    await user.click(screen.getByTestId('cms-decision-add-choice'));
    expect(screen.getByTestId('cms-decision-rating-select')).toHaveValue('AWKWARD');

    // Select choice A (linked to Vervolgstappen) and click Verwijder keuze -> confirmation dialog opens
    await user.click(screen.getByTestId('cms-decision-choice-row-0'));
    await user.click(screen.getByTestId('cms-decision-delete-choice-0'));
    const dialog = screen.getByTestId('cms-delete-linked-choice-dialog');
    expect(dialog).toHaveTextContent('Vervolgstappen');
    await user.click(within(dialog).getByTestId('cms-delete-choice-confirm'));

    expect(screen.queryByTestId('cms-delete-linked-choice-dialog')).not.toBeInTheDocument();
  });

  it('renders Beslismoment single-expanded mobile list below 900px', async () => {
    mockMatchMedia(false);
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(buildEditorData());

    renderStepRoute('q-beslis');
    expect(await screen.findByTestId('cms-decision-mobile-list')).toBeInTheDocument();
    expect(screen.queryByTestId('cms-decision-master-detail')).not.toBeInTheDocument();
  });

  it('supports Meerkeuzevraag multi-select checkboxes and unsaved-changes guard + sessionStorage recovery', async () => {
    const user = userEvent.setup();
    const data = buildEditorData();
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(data);

    // Seed an unsaved local draft in sessionStorage to verify recovery banner
    saveStepDraft('case-1', 'q-mc', {
      kind: 'MULTIPLE_CHOICE',
      stepId: 'q-mc',
      defaultTitle: 'Vervolgstappen',
      stepTitle: 'Herstelde titel',
      questionText: 'Herstelde vraagtekst',
      instruction: '',
      optionSortType: 'INDEX',
      options: [
        {
          id: 'opt-m1',
          text: 'Optie 1',
          isCorrect: false,
          rating: 'AWKWARD',
          explanationHtml: '',
          imageUuid: null,
          imageUrl: null,
          imageFilename: null,
          endsCase: false,
          nextNodeId: null,
          linkedTargetTitle: null,
        },
        {
          id: 'opt-m2',
          text: 'Optie 2',
          isCorrect: false,
          rating: 'AWKWARD',
          explanationHtml: '',
          imageUuid: null,
          imageUrl: null,
          imageFilename: null,
          endsCase: false,
          nextNodeId: null,
          linkedTargetTitle: null,
        },
      ],
      feedbackCorrectHtml: '',
      feedbackIncorrectHtml: '',
    });

    renderStepRoute('q-mc');
    expect(await screen.findByTestId('cms-step-draft-recovery-banner')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-step-restore-draft-button'));
    expect(screen.getByTestId('cms-mc-question-text-input')).toHaveValue('Herstelde vraagtekst');
    expect(screen.getByTestId('cms-mc-no-correct-banner')).toBeInTheDocument();

    // Navigating away while dirty opens the unsaved-changes confirmation dialog
    await user.click(screen.getByTestId('cms-step-back-button'));
    expect(screen.getByTestId('cms-unsaved-graph-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('cms-unsaved-discard-button'));
    expect(await screen.findByTestId('flowchart-route')).toBeInTheDocument();
  });

  it('renders Gepubliceerd steps read-only with v2 clone button and remaps stepId after cloning', async () => {
    const user = userEvent.setup();
    const published = buildEditorData({ caseStatus: 'published' });
    const v2Draft = buildEditorData({
      caseStatus: 'draft',
      caseVersion: 2,
      caseData: { ...published.caseData, uuid: 'case-v2', status: 'DRAFT', version: 2 },
    });

    const loadSpy = vi
      .spyOn(editorService, 'loadCmsCaseEditorData')
      .mockResolvedValueOnce(published)
      .mockResolvedValueOnce(v2Draft);

    const cloneSpy = vi.spyOn(editorService, 'clonePublishedCaseToDraft').mockResolvedValue({
      newCase: { ...published.caseData, uuid: 'case-v2', status: 'DRAFT', version: 2 },
      nextVersion: 2,
      questionIdMap: { 'q-vraag': 'q-vraag' },
    });

    renderStepRoute('q-vraag');
    expect(await screen.findByTestId('cms-step-published-banner')).toBeInTheDocument();
    expect(screen.queryByTestId('cms-step-save-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('cms-question-text-input')).toBeDisabled();

    await user.click(screen.getByTestId('cms-step-clone-button'));
    await user.click(screen.getByTestId('cms-clone-confirm-button'));

    await waitFor(() => expect(cloneSpy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadSpy).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('cms-step-save-button')).toBeInTheDocument();
  });

  it('renders Gearchiveerd cases and read-only CMS users strictly read-only without save or clone controls', async () => {
    vi.spyOn(editorService, 'loadCmsCaseEditorData').mockResolvedValue(
      buildEditorData({ caseStatus: 'archived' }),
    );
    const archivedView = renderStepRoute('q-vraag');
    expect(await screen.findByTestId('cms-step-archived-banner')).toHaveTextContent(
      'Deze casus is gearchiveerd en kan alleen worden bekeken.',
    );
    expect(screen.queryByTestId('cms-step-save-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-step-clone-button')).not.toBeInTheDocument();
    archivedView.unmount();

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

    renderStepRoute('q-vraag');
    expect(await screen.findByTestId('cms-question-text-input')).toBeDisabled();
    expect(screen.queryByTestId('cms-step-save-button')).not.toBeInTheDocument();
  });
});
