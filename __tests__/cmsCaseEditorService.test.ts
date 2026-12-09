import { ApiError, apiRequest } from '../src/services/apiClient';
import {
  clonePublishedCaseToDraft,
  CmsEditorCaseDto,
  CmsOptionDto,
  CmsQuestionDto,
  loadCmsCaseEditorData,
  mapCaseEditorError,
  saveCmsCaseDetails,
  saveCmsCaseStructure,
} from '../src/services/cmsCaseEditorService';
import {
  addBranchOrNextStep,
  buildCaseGraph,
  deleteStep,
} from '../src/utils/caseGraph';

vi.mock('../src/services/apiClient', async () => {
  const actual = await vi.importActual<typeof import('../src/services/apiClient')>(
    '../src/services/apiClient',
  );
  return {
    ...actual,
    apiRequest: vi.fn(),
  };
});

const mockedApiRequest = vi.mocked(apiRequest);

const baseCase: CmsEditorCaseDto = {
  uuid: 'case-1',
  module_uuid: 'mod-1',
  name: 'Actief bloedverlies na bevalling',
  description: 'Introductietekst',
  background_text: 'Mevrouw C. is bevallen',
  estimated_study_time: 15,
  start_question_uuid: 'q-1',
  sort_index: 0,
  type: 'CASE',
  status: 'DRAFT',
  category: 'INWERKEN',
  version: 1,
};

const baseQuestions: CmsQuestionDto[] = [
  {
    uuid: 'q-1',
    case_uuid: 'case-1',
    description: 'Vraag 1 body',
    type: 'TRUE_FALSE',
    option_sort_type: 'INDEX',
    title: 'Vraag 1',
    is_branching: false,
  },
  {
    uuid: 'q-other',
    case_uuid: 'case-other',
    description: 'Andere casus',
    type: 'TRUE_FALSE',
    option_sort_type: 'INDEX',
  },
];

const baseOptions: CmsOptionDto[] = [
  {
    uuid: 'opt-1',
    question_uuid: 'q-1',
    next_question_uuid: null,
    ends_case: true,
    is_correct: true,
    explanation: null,
    text: 'Juist',
    image_uuid: null,
    sort_index: 0,
  },
  {
    uuid: 'opt-other',
    question_uuid: 'q-other',
    next_question_uuid: null,
    ends_case: false,
    is_correct: true,
    explanation: null,
    text: 'Ignored',
    image_uuid: null,
    sort_index: 0,
  },
];

describe('cmsCaseEditorService', () => {
  beforeEach(() => {
    mockedApiRequest.mockReset();
    window.localStorage.clear();
  });

  it('loads module, case, and filtered questions/options in parallel', async () => {
    mockedApiRequest.mockImplementation(async (path) => {
      if (path === '/api/cms/modules/mod-1') {
        return { uuid: 'mod-1', title: 'Kraamzorg', department_uuid: 'd-1', description: null, estimated_study_time: null, certificate_enabled: false };
      }
      if (path === '/api/cms/cases/case-1') {
        return baseCase;
      }
      if (path === '/api/cms/cases') {
        return [baseCase];
      }
      if (path === '/api/cms/questions') {
        return baseQuestions;
      }
      if (path === '/api/cms/options') {
        return baseOptions;
      }
      throw new Error(`Unexpected path: ${path}`);
    });

    const loaded = await loadCmsCaseEditorData('tok-1', 'mod-1', 'case-1');

    expect(loaded.moduleTitle).toBe('Kraamzorg');
    expect(loaded.caseStatus).toBe('draft');
    expect(loaded.caseCategoryLabel).toBe('Inwerken');
    expect(loaded.originalQuestions).toHaveLength(1);
    expect(loaded.originalOptions).toHaveLength(1);
    expect(loaded.graph.nodes.some((n) => n.kind === 'FINISH')).toBe(true);
  });

  it('throws 404 when the loaded case belongs to a different module', async () => {
    mockedApiRequest.mockImplementation(async (path) => {
      if (path === '/api/cms/modules/mod-2') {
        return { uuid: 'mod-2', title: 'Andere', department_uuid: 'd-1', description: null, estimated_study_time: null, certificate_enabled: false };
      }
      if (path === '/api/cms/cases/case-1') {
        return baseCase;
      }
      return [];
    });

    await expect(loadCmsCaseEditorData('tok-1', 'mod-2', 'case-1')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('saves structure by creating new questions before wiring options and deleting removed records last', async () => {
    const initialGraph = buildCaseGraph('q-1', [baseQuestions[0]], [baseOptions[0]]);
    // Add a new question after removing the virtual FINISH card
    const withoutEnd = deleteStep(initialGraph, 'end-finish-q-1');
    const added = addBranchOrNextStep(withoutEnd, 'q-1', {
      mode: 'new',
      stepKey: 'MULTIPLE_CHOICE',
    });

    const callOrder: string[] = [];
    mockedApiRequest.mockImplementation(async (path, options) => {
      const method = options?.method ?? 'GET';
      callOrder.push(`${method} ${path}`);

      if (method === 'POST' && path === '/api/cms/questions') {
        const body = options?.body as Record<string, unknown>;
        // Verify strict OpenAPI QuestionInput keys only
        expect(Object.keys(body).sort()).toEqual([
          'case_uuid',
          'description',
          'option_sort_type',
          'type',
        ]);
        return {
          uuid: 'q-server-new',
          case_uuid: 'case-1',
          description: null,
          type: 'MULTIPLE_CHOICE',
          option_sort_type: 'INDEX',
        };
      }
      if (method === 'PUT' && path === '/api/cms/options/opt-1') {
        const body = options?.body as Record<string, unknown>;
        expect(body.next_question_uuid).toBe('q-server-new');
        expect(body.ends_case).toBe(false);
        return { ...baseOptions[0], next_question_uuid: 'q-server-new', ends_case: false };
      }
      return {};
    });

    const result = await saveCmsCaseStructure('tok-1', {
      caseData: baseCase,
      caseStatus: 'draft',
      nextGraph: added.graph,
      originalQuestions: [baseQuestions[0]],
      originalOptions: [baseOptions[0]],
    });

    expect(callOrder).toEqual(['POST /api/cms/questions', 'PUT /api/cms/options/opt-1']);
    expect(result.questions).toHaveLength(2);
    expect(result.graph.nodes.some((n) => n.id === 'q-server-new')).toBe(true);
  });

  it('clones a published case into a clean-named Concept copy with remapped question/option UUIDs', async () => {
    const publishedCase: CmsEditorCaseDto = { ...baseCase, status: 'PUBLISHED', version: 1 };
    const calls: Array<{ method: string; path: string; body: unknown }> = [];

    mockedApiRequest.mockImplementation(async (path, options) => {
      const method = options?.method ?? 'GET';
      calls.push({ method, path, body: options?.body });

      if (method === 'POST' && path === '/api/cms/cases') {
        return { ...publishedCase, uuid: 'case-v2', start_question_uuid: null, sort_index: 1 };
      }
      if (method === 'POST' && path === '/api/cms/questions') {
        return { ...baseQuestions[0], uuid: 'q-1-copy', case_uuid: 'case-v2' };
      }
      if (method === 'POST' && path === '/api/cms/options') {
        return { ...baseOptions[0], uuid: 'opt-1-copy', question_uuid: 'q-1-copy' };
      }
      if (method === 'PUT' && path === '/api/cms/cases/case-v2') {
        return { ...publishedCase, uuid: 'case-v2', start_question_uuid: 'q-1-copy', sort_index: 1 };
      }
      return {};
    });

    const cloned = await clonePublishedCaseToDraft('tok-1', {
      moduleId: 'mod-1',
      sourceCase: publishedCase,
      sourceQuestions: [baseQuestions[0]],
      sourceOptions: [baseOptions[0]],
      nextSortIndex: 1,
    });

    expect(cloned.nextVersion).toBe(2);
    expect(cloned.newCase.uuid).toBe('case-v2');
    // Clean title without "(v2)" suffix
    expect(cloned.newCase.name).toBe('Actief bloedverlies na bevalling');
    expect(cloned.newCase.status).toBe('DRAFT');
    expect(calls.some((c) => c.method === 'PUT' && c.path === '/api/cms/cases/case-v2')).toBe(true);
  });

  it('saves metadata details via PUT /api/cms/cases/{id} and maps 404 errors to Dutch', async () => {
    mockedApiRequest.mockResolvedValue({
      ...baseCase,
      name: 'Nieuwe titel',
      estimated_study_time: 20,
    });

    const updated = await saveCmsCaseDetails('tok-1', baseCase, {
      name: 'Nieuwe titel',
      category: 'VERDIEPING',
      estimatedStudyTime: 20,
      status: 'published',
    });

    expect(updated.caseData.name).toBe('Nieuwe titel');
    expect(updated.caseCategoryLabel).toBe('Verdieping');
    expect(updated.caseStatus).toBe('published');
    expect(mapCaseEditorError(new ApiError(404, 'Not Found'))).toBe(
      'Deze casus kon niet worden gevonden.',
    );
  });

  it('keeps Concept status and v2 version after cloning even when live GET omits status and version', async () => {
    const serverCaseWithoutStatus: CmsEditorCaseDto = {
      uuid: 'case-live-1',
      module_uuid: 'mod-1',
      name: 'Live casus',
      description: 'Intro',
      background_text: 'Situatie',
      estimated_study_time: 10,
      start_question_uuid: 'q-1',
      sort_index: 0,
      type: 'CASE',
    };

    mockedApiRequest.mockImplementation(async (path, options) => {
      const method = options?.method ?? 'GET';
      if (method === 'POST' && path === '/api/cms/cases') {
        return { ...serverCaseWithoutStatus, uuid: 'case-live-v2', start_question_uuid: null, sort_index: 1 };
      }
      if (method === 'POST' && path === '/api/cms/questions') {
        return { ...baseQuestions[0], uuid: 'q-live-v2', case_uuid: 'case-live-v2' };
      }
      if (method === 'POST' && path === '/api/cms/options') {
        return { ...baseOptions[0], uuid: 'opt-live-v2', question_uuid: 'q-live-v2' };
      }
      if (method === 'PUT' && path === '/api/cms/cases/case-live-v2') {
        return { ...serverCaseWithoutStatus, uuid: 'case-live-v2', start_question_uuid: 'q-live-v2', sort_index: 1 };
      }
      if (method === 'GET' && path === '/api/cms/modules/mod-1') {
        return { uuid: 'mod-1', title: 'Kraamzorg', department_uuid: 'd-1', description: null, estimated_study_time: null, certificate_enabled: false };
      }
      if (method === 'GET' && path === '/api/cms/cases/case-live-v2') {
        // Simulate live backend response: no status or version fields, non-null start_question_uuid
        return { ...serverCaseWithoutStatus, uuid: 'case-live-v2', start_question_uuid: 'q-live-v2', sort_index: 1 };
      }
      if (method === 'GET' && path === '/api/cms/cases') {
        return [serverCaseWithoutStatus];
      }
      if (method === 'GET' && path === '/api/cms/questions') {
        return [{ ...baseQuestions[0], uuid: 'q-live-v2', case_uuid: 'case-live-v2' }];
      }
      if (method === 'GET' && path === '/api/cms/options') {
        return [{ ...baseOptions[0], uuid: 'opt-live-v2', question_uuid: 'q-live-v2' }];
      }
      return {};
    });

    await clonePublishedCaseToDraft('tok-1', {
      moduleId: 'mod-1',
      sourceCase: serverCaseWithoutStatus,
      sourceQuestions: [baseQuestions[0]],
      sourceOptions: [baseOptions[0]],
      nextSortIndex: 1,
    });

    // Reloading the cloned v2 case (e.g. clicking into a step editor) must keep it Concept v2
    const reloaded = await loadCmsCaseEditorData('tok-1', 'mod-1', 'case-live-v2');
    expect(reloaded.caseStatus).toBe('draft');
    expect(reloaded.caseVersion).toBe(2);
  });
});
