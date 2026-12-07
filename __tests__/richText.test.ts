import { ApiError } from '../src/services/apiClient';
import {
  mapCmsAssetUploadError,
  MAX_IMAGE_FILE_BYTES,
  uploadCmsAsset,
  validateImageFile,
} from '../src/services/cmsAssetService';
import {
  remapStepIdAfterClone,
  saveCmsStepContent,
} from '../src/services/cmsCaseEditorService';
import {
  buildCaseGraph,
  buildOrderedStepSequence,
  INTRO_STEP_ID,
  SITUATION_NODE_ID,
  SourceOptionRecord,
  SourceQuestionRecord,
} from '../src/utils/caseGraph';
import {
  isRichTextEmpty,
  normalizeInitialHtml,
  sanitizeLinkHref,
  sanitizeRichTextHtml,
} from '../src/utils/richText';
import {
  clearStepDraft,
  loadCaseStepMetadata,
  loadStepDraft,
  saveCaseStepMetadata,
  saveStepDraft,
} from '../src/utils/stepEditorDraftStorage';
import {
  areStepDraftsEqual,
  buildStepEditorDraft,
  CLINICAL_RATING_META,
  createBlankOptionDraft,
  createEmptyCaseStepMetadata,
  DecisionStepDraft,
  QuestionStepDraft,
} from '../src/utils/stepEditorState';

describe('richText utilities (spec 23)', () => {
  it('sanitizes disallowed scripts/styles/protocols while preserving Standard TipTap markup', () => {
    const dirty =
      '<h2>Kop</h2><p>Tekst <strong>vet</strong> en <a href="https://umcg.nl/protocol">link</a></p>' +
      '<p><a href="javascript:alert(1)">kwaadaardig</a></p><script>alert("xss")</script>';
    const clean = sanitizeRichTextHtml(dirty);

    expect(clean).toContain('<h2>Kop</h2>');
    expect(clean).toContain('<strong>vet</strong>');
    expect(clean).toContain('href="https://umcg.nl/protocol"');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('kwaadaardig');
  });

  it('normalizes legacy plain text into clean paragraphs and detects empty HTML', () => {
    expect(normalizeInitialHtml('Regel 1\nRegel 2\n\nAlinea 2')).toBe(
      '<p>Regel 1<br>Regel 2</p><p>Alinea 2</p>',
    );
    expect(isRichTextEmpty('<p>   &nbsp; </p>')).toBe(true);
    expect(isRichTextEmpty('<p>Inhoud</p>')).toBe(false);
    expect(sanitizeLinkHref('https://umcg.nl')).toBe('https://umcg.nl/');
    expect(sanitizeLinkHref('javascript:void(0)')).toBeNull();
  });
});

describe('cmsAssetService validation and upload (spec 23)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates allowed image MIME types and 5 MB maximum size', () => {
    expect(validateImageFile({ type: 'image/png', size: 1024 })).toBeNull();
    expect(validateImageFile({ type: 'image/jpeg', size: 1024 })).toBeNull();
    expect(validateImageFile({ type: 'image/webp', size: 1024 })).toBeNull();
    expect(validateImageFile({ type: 'application/pdf', size: 1024 })).toBe(
      'Kies een PNG-, JPG- of WebP-afbeelding.',
    );
    expect(validateImageFile({ type: 'image/png', size: MAX_IMAGE_FILE_BYTES + 1 })).toBe(
      'De afbeelding mag maximaal 5 MB groot zijn.',
    );
  });

  it('uploads multipart FormData to POST /api/cms/assets without Content-Type JSON override', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          uuid: 'asset-1',
          filename: 'hand.png',
          mimetype: 'image/png',
          path: 'https://cdn.example/hand.png',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const file = new File(['png-bytes'], 'hand.png', { type: 'image/png' });
    const uploaded = await uploadCmsAsset('tok-123', file);

    expect(uploaded.uuid).toBe('asset-1');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0];
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.headers as Record<string, string>)['Content-Type']).toBeUndefined();
    expect(mapCmsAssetUploadError(new ApiError(413, 'Payload Too Large'))).toContain('maximaal 5 MB');
  });
});

describe('stepEditorState, draft storage, and remap helpers (spec 23)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  const sampleQuestions: SourceQuestionRecord[] = [
    {
      uuid: 'q-1',
      case_uuid: 'case-1',
      title: 'Fluxus vraag',
      description: 'Was 800 ml een fluxus?',
      type: 'TRUE_FALSE',
      option_sort_type: 'INDEX',
      is_branching: false,
    },
    {
      uuid: 'q-2',
      case_uuid: 'case-1',
      title: 'Eerste handeling',
      description: 'Wat doe je eerst?',
      type: 'MULTIPLE_CHOICE',
      option_sort_type: 'INDEX',
      is_branching: true,
    },
  ];

  const sampleOptions: SourceOptionRecord[] = [
    {
      uuid: 'opt-1',
      question_uuid: 'q-1',
      next_question_uuid: 'q-2',
      ends_case: false,
      is_correct: false,
      explanation: '<p>Niet juist.</p>',
      text: 'Ja',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-2',
      question_uuid: 'q-1',
      next_question_uuid: 'q-2',
      ends_case: false,
      is_correct: true,
      explanation: '<p>Juist.</p>',
      text: 'Nee',
      image_uuid: null,
      sort_index: 1,
    },
    {
      uuid: 'opt-3',
      question_uuid: 'q-2',
      next_question_uuid: null,
      ends_case: true,
      is_correct: true,
      assessment: 'OPTIMAL',
      explanation: '<p>Optimale handeling.</p>',
      text: 'Op de assistentiebel drukken.',
      image_uuid: null,
      sort_index: 0,
    },
    {
      uuid: 'opt-4',
      question_uuid: 'q-2',
      next_question_uuid: null,
      ends_case: true,
      is_correct: false,
      assessment: 'UNSAFE',
      explanation: '<p>Onveilige handeling.</p>',
      text: 'Afwachten.',
      image_uuid: null,
      sort_index: 1,
    },
  ];

  it('builds drafts for all step kinds, extracts mirrored feedback, and sets Beslismoment smart defaults', () => {
    const graph = buildCaseGraph('q-1', sampleQuestions, sampleOptions);
    const sequence = buildOrderedStepSequence(graph);
    expect(sequence[0].stepId).toBe(INTRO_STEP_ID);
    expect(sequence[1].stepId).toBe(SITUATION_NODE_ID);

    const vraagDraft = buildStepEditorDraft({
      stepId: 'q-1',
      caseData: { name: 'Casus', description: 'Intro', background_text: 'Mevrouw C.' },
      graph,
      originalQuestions: sampleQuestions,
      originalOptions: sampleOptions,
      metadata: createEmptyCaseStepMetadata(),
    }) as QuestionStepDraft;

    expect(vraagDraft.kind).toBe('QUESTION');
    expect(vraagDraft.feedbackCorrectHtml).toBe('<p>Juist.</p>');
    expect(vraagDraft.feedbackIncorrectHtml).toBe('<p>Niet juist.</p>');

    const decisionDraft = buildStepEditorDraft({
      stepId: 'q-2',
      caseData: { name: 'Casus' },
      graph,
      originalQuestions: sampleQuestions,
      originalOptions: sampleOptions,
      metadata: createEmptyCaseStepMetadata(),
    }) as DecisionStepDraft;

    expect(decisionDraft.options[0].rating).toBe('OPTIMAL');
    expect(decisionDraft.options[1].rating).toBe('UNSAFE');
    expect(CLINICAL_RATING_META.APPROPRIATE.isCorrect).toBe(true);
    expect(CLINICAL_RATING_META.AWKWARD.isCorrect).toBe(false);

    const firstBlank = createBlankOptionDraft('DECISION', 0);
    const secondBlank = createBlankOptionDraft('DECISION', 1);
    expect(firstBlank.rating).toBe('OPTIMAL');
    expect(secondBlank.rating).toBe('AWKWARD');

    expect(areStepDraftsEqual(vraagDraft, { ...vraagDraft, questionText: 'Gewijzigd' })).toBe(false);
  });

  it('persists and clears step drafts and case metadata overlay in sessionStorage', () => {
    const draft = {
      kind: 'INTRO' as const,
      stepId: INTRO_STEP_ID,
      subtitle: 'Sub',
      bodyHtml: '<p>Hallo</p>',
    };
    saveStepDraft('case-1', INTRO_STEP_ID, draft);
    expect(loadStepDraft('case-1', INTRO_STEP_ID)?.draft).toEqual(draft);
    clearStepDraft('case-1', INTRO_STEP_ID);
    expect(loadStepDraft('case-1', INTRO_STEP_ID)).toBeNull();

    const meta = createEmptyCaseStepMetadata();
    meta.questionTitles['q-1'] = 'Aangepaste titel';
    saveCaseStepMetadata('case-1', meta);
    expect(loadCaseStepMetadata('case-1').questionTitles['q-1']).toBe('Aangepaste titel');
  });

  it('remaps fixed, question, and virtual terminal step IDs after cloning', () => {
    const map = { 'q-1': 'q-1-v2', 'q-2': 'q-2-v2' };
    expect(remapStepIdAfterClone(INTRO_STEP_ID, map)).toBe(INTRO_STEP_ID);
    expect(remapStepIdAfterClone(SITUATION_NODE_ID, map)).toBe(SITUATION_NODE_ID);
    expect(remapStepIdAfterClone('q-1', map)).toBe('q-1-v2');
    expect(remapStepIdAfterClone('end-finish-q-2', map)).toBe('end-finish-q-2-v2');
    expect(remapStepIdAfterClone('end-retry-q-2', map)).toBe('end-retry-q-2-v2');
  });

  it('keeps Casus Beëindigd separate from incoming Beslismoment option explanations on save', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/api/cms/modules/')) {
        return Promise.resolve(
          new Response(JSON.stringify({ uuid: 'mod-1', title: 'Kraamzorg' }), { status: 200 }),
        );
      }
      if (url.includes('/api/cms/cases/case-1')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              uuid: 'case-1',
              module_uuid: 'mod-1',
              name: 'Casus',
              type: 'CASE',
              sort_index: 0,
              start_question_uuid: 'q-1',
              status: 'DRAFT',
            }),
            { status: 200 },
          ),
        );
      }
      if (url.endsWith('/api/cms/cases')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      if (url.endsWith('/api/cms/questions')) {
        return Promise.resolve(new Response(JSON.stringify(sampleQuestions), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify(sampleOptions), { status: 200 }));
    });

    await saveCmsStepContent('tok', {
      moduleId: 'mod-1',
      caseData: {
        uuid: 'case-1',
        module_uuid: 'mod-1',
        name: 'Casus',
        type: 'CASE',
        sort_index: 0,
        start_question_uuid: 'q-1',
        status: 'DRAFT',
      },
      caseStatus: 'draft',
      draft: {
        kind: 'RETRY',
        stepId: 'end-retry-q-2',
        heading: 'Deze route stopt hier',
        subtitle: 'Probeer het rustig opnieuw.',
        bodyHtml: '<p>Afzonderlijke uitleg op eindscherm.</p>',
      },
      originalQuestions: sampleQuestions,
      originalOptions: sampleOptions,
    });

    // Must not PUT /api/cms/options for RETRY screen so choice explanation stays untouched
    const optionPutCalls = fetchSpy.mock.calls.filter(
      ([url, init]) => String(url).includes('/api/cms/options') && init?.method === 'PUT',
    );
    expect(optionPutCalls).toHaveLength(0);
    expect(loadCaseStepMetadata('case-1').terminalScreens['end-retry-q-2']?.bodyHtml).toBe(
      '<p>Afzonderlijke uitleg op eindscherm.</p>',
    );
  });
});
