import { ApiError, apiRequest } from './apiClient';
import {
  CmsCaseInput,
  CmsCaseType,
  CmsItemStatus,
  CmsModuleCaseDto,
  computeNextCaseSortIndex,
  createCmsCase,
  formatCaseCategory,
  getCmsCaseById,
  getCmsModule,
  listCmsCases,
  mapCmsCasesError,
  resolveCmsItemStatus,
  updateCmsCase,
} from './cmsCasesService';
import {
  ApiOptionSortType,
  ApiQuestionType,
  buildCaseGraph,
  CaseEditorGraph,
  EditorNode,
  isTerminalStepKind,
  SourceOptionRecord,
  SourceQuestionRecord,
} from '../utils/caseGraph';

export type CmsEditorCaseDto = CmsModuleCaseDto & {
  version?: number | null;
  parent_case_uuid?: string | null;
};

export type CmsQuestionDto = SourceQuestionRecord;
export type CmsOptionDto = SourceOptionRecord;

export type CmsQuestionInput = {
  case_uuid: string;
  description: string | null;
  type: ApiQuestionType;
  option_sort_type: ApiOptionSortType;
};

export type CmsOptionInput = {
  question_uuid: string;
  text: string | null;
  image_uuid: string | null;
  is_correct: boolean;
  ends_case: boolean;
  next_question_uuid: string | null;
  explanation: string | null;
  sort_index: number;
};

export type CmsCaseDetailsInput = {
  name: string;
  category: 'INWERKEN' | 'VERDIEPING' | null;
  estimatedStudyTime: number | null;
  status: 'draft' | 'published';
};

export type CmsCaseEditorData = {
  moduleId: string;
  moduleTitle: string;
  caseData: CmsEditorCaseDto;
  caseStatus: CmsItemStatus;
  caseCategoryLabel: string | null;
  caseVersion: number;
  nextSortIndex: number;
  graph: CaseEditorGraph;
  originalQuestions: CmsQuestionDto[];
  originalOptions: CmsOptionDto[];
};

export type SaveCaseStructureResult = {
  caseData: CmsEditorCaseDto;
  graph: CaseEditorGraph;
  questions: CmsQuestionDto[];
  options: CmsOptionDto[];
};

export type ClonePublishedCaseResult = {
  newCase: CmsEditorCaseDto;
  nextVersion: number;
};

// Normalize optional CMS-only version metadata to a positive integer (default 1, never shown to nurses) (spec 21)
export function resolveCmsCaseVersion(caseData: Pick<CmsEditorCaseDto, 'version'>): number {
  const value = caseData.version;
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1;
}

// Fetch all CMS questions, safely normalizing a null API response to an empty array
export async function listCmsQuestions(token: string): Promise<CmsQuestionDto[]> {
  const response = await apiRequest<CmsQuestionDto[] | null>('/api/cms/questions', {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Fetch all CMS options, safely normalizing a null API response to an empty array
export async function listCmsOptions(token: string): Promise<CmsOptionDto[]> {
  const response = await apiRequest<CmsOptionDto[] | null>('/api/cms/options', {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Create a single CMS question using OpenAPI-strict QuestionInput fields (spec 21)
export async function createCmsQuestion(
  token: string,
  input: CmsQuestionInput,
): Promise<CmsQuestionDto> {
  return apiRequest<CmsQuestionDto>('/api/cms/questions', {
    method: 'POST',
    token,
    body: input,
  });
}

// Update a single CMS question using OpenAPI-strict QuestionInput fields (spec 21)
export async function updateCmsQuestion(
  token: string,
  questionId: string,
  input: CmsQuestionInput,
): Promise<CmsQuestionDto> {
  return apiRequest<CmsQuestionDto>(`/api/cms/questions/${encodeURIComponent(questionId)}`, {
    method: 'PUT',
    token,
    body: input,
  });
}

// Delete a single CMS question by UUID
export async function deleteCmsQuestion(token: string, questionId: string): Promise<void> {
  await apiRequest<void>(`/api/cms/questions/${encodeURIComponent(questionId)}`, {
    method: 'DELETE',
    token,
  });
}

// Create a single CMS answer option using OpenAPI-strict OptionInput fields (spec 21)
export async function createCmsOption(
  token: string,
  input: CmsOptionInput,
): Promise<CmsOptionDto> {
  return apiRequest<CmsOptionDto>('/api/cms/options', {
    method: 'POST',
    token,
    body: input,
  });
}

// Update a single CMS answer option using OpenAPI-strict OptionInput fields (spec 21)
export async function updateCmsOption(
  token: string,
  optionId: string,
  input: CmsOptionInput,
): Promise<CmsOptionDto> {
  return apiRequest<CmsOptionDto>(`/api/cms/options/${encodeURIComponent(optionId)}`, {
    method: 'PUT',
    token,
    body: input,
  });
}

// Delete a single CMS answer option by UUID
export async function deleteCmsOption(token: string, optionId: string): Promise<void> {
  await apiRequest<void>(`/api/cms/options/${encodeURIComponent(optionId)}`, {
    method: 'DELETE',
    token,
  });
}

// Load module metadata, target case, and its complete question/option graph in parallel (spec 21)
export async function loadCmsCaseEditorData(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<CmsCaseEditorData> {
  const [moduleData, caseData, allCases, allQuestions, allOptions] = await Promise.all([
    getCmsModule(token, moduleId),
    getCmsCaseById(token, caseId) as Promise<CmsEditorCaseDto>,
    listCmsCases(token),
    listCmsQuestions(token),
    listCmsOptions(token),
  ]);

  // Spec 21: treat a case belonging to a different module as 404 for this route
  if (caseData.module_uuid !== moduleId) {
    throw new ApiError(404, 'Not Found');
  }

  const caseQuestions = allQuestions.filter((question) => question.case_uuid === caseId);
  const questionIds = new Set(caseQuestions.map((question) => question.uuid));
  const caseOptions = allOptions.filter((option) => questionIds.has(option.question_uuid));

  const graph = buildCaseGraph(caseData.start_question_uuid ?? null, caseQuestions, caseOptions);

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    caseData,
    caseStatus: resolveCmsItemStatus(caseData),
    caseCategoryLabel: formatCaseCategory(caseData.category),
    caseVersion: resolveCmsCaseVersion(caseData),
    nextSortIndex: computeNextCaseSortIndex(allCases, moduleId),
    graph,
    originalQuestions: caseQuestions,
    originalOptions: caseOptions,
  };
}

// Build a strict OpenAPI CaseInput object from an existing case DTO with explicit overrides
function buildCaseInput(
  caseData: CmsEditorCaseDto,
  overrides: Partial<CmsCaseInput>,
): CmsCaseInput {
  const caseType: CmsCaseType = caseData.type === 'TEST' ? 'TEST' : 'CASE';
  return {
    module_uuid: caseData.module_uuid,
    type: caseType,
    sort_index: typeof caseData.sort_index === 'number' ? caseData.sort_index : 0,
    name: caseData.name ?? null,
    description: caseData.description ?? null,
    background_text: caseData.background_text ?? null,
    estimated_study_time: caseData.estimated_study_time ?? null,
    start_question_uuid: caseData.start_question_uuid ?? null,
    ...overrides,
  };
}

// Check whether a node corresponds to a real persisted Question row (excluding fixed Situatie and virtual end cards)
function isQuestionNode(node: EditorNode): boolean {
  return !node.isStart && !isTerminalStepKind(node.kind);
}

// Diff and persist structural graph edits against live /questions, /options, and /cases/{id} endpoints (spec 21)
export async function saveCmsCaseStructure(
  token: string,
  params: {
    caseData: CmsEditorCaseDto;
    caseStatus: CmsItemStatus;
    nextGraph: CaseEditorGraph;
    originalQuestions: CmsQuestionDto[];
    originalOptions: CmsOptionDto[];
  },
): Promise<SaveCaseStructureResult> {
  if (params.caseStatus !== 'draft') {
    throw new ApiError(
      409,
      'Conflict',
      'Alleen conceptcasussen kunnen direct structureel worden bewerkt.',
    );
  }

  const originalQuestionMap = new Map(params.originalQuestions.map((q) => [q.uuid, q]));
  const originalOptionMap = new Map(params.originalOptions.map((opt) => [opt.uuid, opt]));
  const questionNodes = params.nextGraph.nodes.filter(isQuestionNode);
  const terminalIds = new Set(
    params.nextGraph.nodes.filter((n) => isTerminalStepKind(n.kind)).map((n) => n.id),
  );

  // Step 1: Create newly added questions first so real server UUIDs are available for option pointers
  const idMap = new Map<string, string>();
  const savedQuestions: CmsQuestionDto[] = [];

  for (const node of questionNodes) {
    const existing = originalQuestionMap.get(node.id);
    const input: CmsQuestionInput = {
      case_uuid: params.caseData.uuid,
      description: node.description ?? existing?.description ?? null,
      type: node.apiQuestionType ?? existing?.type ?? 'TRUE_FALSE',
      option_sort_type: node.optionSortType ?? existing?.option_sort_type ?? 'INDEX',
    };

    if (!existing) {
      const created = await createCmsQuestion(token, input);
      idMap.set(node.id, created.uuid);
      savedQuestions.push({
        ...created,
        title: node.title,
        is_branching: node.isBranching,
      });
    } else {
      idMap.set(node.id, existing.uuid);
      const needsUpdate =
        existing.type !== input.type ||
        existing.option_sort_type !== input.option_sort_type ||
        existing.description !== input.description;
      const persisted = needsUpdate
        ? await updateCmsQuestion(token, existing.uuid, input)
        : existing;
      savedQuestions.push({
        ...persisted,
        title: node.title,
        is_branching: node.isBranching,
      });
    }
  }

  // Step 2: Create or update options using resolved server question UUIDs
  const keptOptionIds = new Set<string>();
  const savedOptions: CmsOptionDto[] = [];

  for (const node of questionNodes) {
    const serverQuestionUuid = idMap.get(node.id) ?? node.id;

    for (let index = 0; index < node.options.length; index += 1) {
      const opt = node.options[index];
      const pointsToTerminal = opt.nextNodeId !== null && terminalIds.has(opt.nextNodeId);
      const resolvedNextQuestionUuid =
        opt.nextNodeId && !pointsToTerminal ? (idMap.get(opt.nextNodeId) ?? null) : null;

      const input: CmsOptionInput = {
        question_uuid: serverQuestionUuid,
        text: opt.text,
        image_uuid: opt.imageUuid,
        is_correct: opt.isCorrect,
        ends_case: opt.endsCase || pointsToTerminal,
        next_question_uuid: resolvedNextQuestionUuid,
        explanation: opt.explanation,
        sort_index: index,
      };

      const existingOption = originalOptionMap.get(opt.id);
      if (!existingOption) {
        const createdOption = await createCmsOption(token, input);
        keptOptionIds.add(createdOption.uuid);
        savedOptions.push(createdOption);
      } else {
        const updatedOption = await updateCmsOption(token, existingOption.uuid, input);
        keptOptionIds.add(updatedOption.uuid);
        savedOptions.push(updatedOption);
      }
    }
  }

  // Step 3: Update Case.start_question_uuid if it changed
  const resolvedStartQuestionUuid = params.nextGraph.startQuestionId
    ? (idMap.get(params.nextGraph.startQuestionId) ?? null)
    : null;

  let updatedCase: CmsEditorCaseDto = params.caseData;
  if ((params.caseData.start_question_uuid ?? null) !== resolvedStartQuestionUuid) {
    updatedCase = (await updateCmsCase(
      token,
      params.caseData.uuid,
      buildCaseInput(params.caseData, { start_question_uuid: resolvedStartQuestionUuid }),
    )) as CmsEditorCaseDto;
  }

  // Step 4: Delete removed options first, then removed questions so FK references stay valid
  for (const originalOption of params.originalOptions) {
    if (!keptOptionIds.has(originalOption.uuid)) {
      await deleteCmsOption(token, originalOption.uuid);
    }
  }

  const keptQuestionIds = new Set(idMap.values());
  for (const originalQuestion of params.originalQuestions) {
    if (!keptQuestionIds.has(originalQuestion.uuid)) {
      await deleteCmsQuestion(token, originalQuestion.uuid);
    }
  }

  const rebuiltGraph = buildCaseGraph(resolvedStartQuestionUuid, savedQuestions, savedOptions);

  return {
    caseData: {
      ...updatedCase,
      status: params.caseData.status ?? 'DRAFT',
      category: params.caseData.category ?? null,
      version: resolveCmsCaseVersion(params.caseData),
    },
    graph: rebuiltGraph,
    questions: savedQuestions,
    options: savedOptions,
  };
}

// Deep-clone a published case and all of its questions/options into a new Concept copy without modifying v1 (spec 21)
export async function clonePublishedCaseToDraft(
  token: string,
  params: {
    moduleId: string;
    sourceCase: CmsEditorCaseDto;
    sourceQuestions: CmsQuestionDto[];
    sourceOptions: CmsOptionDto[];
    nextSortIndex: number;
  },
): Promise<ClonePublishedCaseResult> {
  // Spec 21: keep clean case name with no "(v2)" suffix; track version separately as CMS-only metadata
  const createdCase = (await createCmsCase(
    token,
    buildCaseInput(params.sourceCase, {
      module_uuid: params.moduleId,
      sort_index: params.nextSortIndex,
      start_question_uuid: null,
    }),
  )) as CmsEditorCaseDto;

  // Clone every question and record oldUuid -> newUuid
  const questionIdMap = new Map<string, string>();
  for (const question of params.sourceQuestions) {
    const clonedQuestion = await createCmsQuestion(token, {
      case_uuid: createdCase.uuid,
      description: question.description ?? null,
      type: question.type,
      option_sort_type: question.option_sort_type,
    });
    questionIdMap.set(question.uuid, clonedQuestion.uuid);
  }

  // Clone every option with remapped question_uuid and next_question_uuid
  for (const option of params.sourceOptions) {
    const mappedQuestionId = questionIdMap.get(option.question_uuid);
    if (!mappedQuestionId) {
      continue;
    }
    const mappedNextQuestionId = option.next_question_uuid
      ? (questionIdMap.get(option.next_question_uuid) ?? null)
      : null;

    await createCmsOption(token, {
      question_uuid: mappedQuestionId,
      text: option.text ?? null,
      image_uuid: option.image_uuid ?? null,
      is_correct: option.is_correct,
      ends_case: option.ends_case,
      next_question_uuid: mappedNextQuestionId,
      explanation: option.explanation ?? null,
      sort_index: option.sort_index,
    });
  }

  // Wire start_question_uuid on the newly cloned draft when the source case had a start question
  const mappedStartQuestionId = params.sourceCase.start_question_uuid
    ? (questionIdMap.get(params.sourceCase.start_question_uuid) ?? null)
    : null;

  let finalCase = createdCase;
  if (mappedStartQuestionId) {
    finalCase = (await updateCmsCase(
      token,
      createdCase.uuid,
      buildCaseInput(createdCase, { start_question_uuid: mappedStartQuestionId }),
    )) as CmsEditorCaseDto;
  }

  const nextVersion = resolveCmsCaseVersion(params.sourceCase) + 1;
  return {
    newCase: {
      ...finalCase,
      status: 'DRAFT',
      category: params.sourceCase.category ?? null,
      version: nextVersion,
      parent_case_uuid: params.sourceCase.uuid,
    },
    nextVersion,
  };
}

// Persist case metadata edits from Gegevens bewerken via PUT /api/cms/cases/{id} (spec 21)
export async function saveCmsCaseDetails(
  token: string,
  caseData: CmsEditorCaseDto,
  details: CmsCaseDetailsInput,
): Promise<{
  caseData: CmsEditorCaseDto;
  caseStatus: CmsItemStatus;
  caseCategoryLabel: string | null;
}> {
  const updated = (await updateCmsCase(
    token,
    caseData.uuid,
    buildCaseInput(caseData, {
      name: details.name.trim(),
      estimated_study_time: details.estimatedStudyTime,
    }),
  )) as CmsEditorCaseDto;

  const nextCategory = details.category ?? caseData.category ?? null;
  const nextStatusString = details.status === 'published' ? 'PUBLISHED' : 'DRAFT';

  return {
    caseData: {
      ...updated,
      category: nextCategory,
      status: nextStatusString,
      version: resolveCmsCaseVersion(caseData),
    },
    caseStatus: details.status,
    caseCategoryLabel: formatCaseCategory(nextCategory),
  };
}

// Map API and network errors into short, literal Dutch messages for the case editor (spec 21)
export function mapCaseEditorError(err: unknown): string {
  if (err instanceof ApiError && err.status === 404) {
    return 'Deze casus kon niet worden gevonden.';
  }
  return mapCmsCasesError(err);
}
