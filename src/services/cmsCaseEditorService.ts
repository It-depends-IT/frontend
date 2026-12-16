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
  getCmsCaseLocalState,
  getCmsModule,
  listCmsCases,
  mapCmsCasesError,
  resolveCmsItemStatus,
  setCmsCaseLocalState,
  updateCmsCase,
} from './cmsCasesService';
import {
  ApiOptionSortType,
  ApiQuestionType,
  buildCaseGraph,
  CaseEditorGraph,
  EditorNode,
  INTRO_STEP_ID,
  isTerminalStepKind,
  SITUATION_NODE_ID,
  SourceOptionRecord,
  SourceQuestionRecord,
} from '../utils/caseGraph';
import { normalizeCaseCategoryCode } from '../utils/cmsCases';
import { sanitizeRichTextHtml } from '../utils/richText';
import {
  loadCaseStepMetadata,
  saveCaseStepMetadata,
} from '../utils/stepEditorDraftStorage';
import {
  CLINICAL_RATING_META,
  EditableOptionDraft,
  StepEditorDraft,
} from '../utils/stepEditorState';

export type CmsEditorCaseDto = CmsModuleCaseDto & {
  version?: number | null;
  parent_case_uuid?: string | null;
  intro_subtitle?: string | null;
  situation_title?: string | null;
  situation_image_uuid?: string | null;
  situation_image_url?: string | null;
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
  questionIdMap: Record<string, string>;
};

// Normalize optional CMS-only version metadata to a positive integer (default 1, never shown to nurses) (spec 21, 23)
export function resolveCmsCaseVersion(
  caseData: Pick<CmsEditorCaseDto, 'version'> & { uuid?: string },
): number {
  const value = caseData.version;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1) {
    return value;
  }
  const localVersion = getCmsCaseLocalState(caseData.uuid)?.version;
  return typeof localVersion === 'number' && Number.isInteger(localVersion) && localVersion >= 1
    ? localVersion
    : 1;
}

// Fetch a CMS list endpoint and normalize a null API response to an empty array
async function listCmsEditorCollection<T>(path: string, token: string): Promise<T[]> {
  const response = await apiRequest<T[] | null>(path, {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Fetch all CMS questions, safely normalizing a null API response to an empty array
export async function listCmsQuestions(token: string): Promise<CmsQuestionDto[]> {
  return listCmsEditorCollection<CmsQuestionDto>('/api/cms/questions', token);
}

// Fetch all CMS options, safely normalizing a null API response to an empty array
export async function listCmsOptions(token: string): Promise<CmsOptionDto[]> {
  return listCmsEditorCollection<CmsOptionDto>('/api/cms/options', token);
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

  const metadata = loadCaseStepMetadata(caseId);
  const caseQuestions = allQuestions
    .filter((question) => question.case_uuid === caseId)
    .map((question) => ({
      ...question,
      // Spec 23: yield to backend title/instruction when present, otherwise hydrate from client metadata overlay
      title: question.title?.trim() || metadata.questionTitles[question.uuid] || null,
      instruction: question.instruction ?? metadata.questionInstructions[question.uuid] ?? null,
    }));
  const questionIds = new Set(caseQuestions.map((question) => question.uuid));
  const caseOptions = allOptions
    .filter((option) => questionIds.has(option.question_uuid))
    .map((option) => ({
      ...option,
      assessment: option.assessment ?? metadata.optionAssessments[option.uuid] ?? null,
    }));

  const graph = buildCaseGraph(caseData.start_question_uuid ?? null, caseQuestions, caseOptions);

  const localState = getCmsCaseLocalState(caseId);
  const resolvedCategory = caseData.category ?? localState?.category ?? null;
  const hydratedCaseData: CmsEditorCaseDto = {
    ...caseData,
    category: resolvedCategory,
  };

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    caseData: hydratedCaseData,
    caseStatus: resolveCmsItemStatus(hydratedCaseData),
    caseCategoryLabel: formatCaseCategory(resolvedCategory),
    caseVersion: resolveCmsCaseVersion(hydratedCaseData),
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

// Create new questions and update modified ones, returning temp/existing ID -> server UUID mapping (spec 21)
async function syncCaseQuestions(
  token: string,
  caseUuid: string,
  questionNodes: EditorNode[],
  originalQuestions: CmsQuestionDto[],
): Promise<{ idMap: Map<string, string>; savedQuestions: CmsQuestionDto[] }> {
  const originalQuestionMap = new Map(originalQuestions.map((q) => [q.uuid, q]));
  const idMap = new Map<string, string>();
  const savedQuestions: CmsQuestionDto[] = [];

  for (const node of questionNodes) {
    const existing = originalQuestionMap.get(node.id);
    const input: CmsQuestionInput = {
      case_uuid: caseUuid,
      description: node.description ?? existing?.description ?? null,
      type: node.apiQuestionType ?? existing?.type ?? 'TRUE_FALSE',
      option_sort_type: node.optionSortType ?? existing?.option_sort_type ?? 'INDEX',
    };

    if (!existing) {
      const created = await createCmsQuestion(token, input);
      idMap.set(node.id, created.uuid);
      savedQuestions.push({ ...created, title: node.title, is_branching: node.isBranching });
      continue;
    }

    idMap.set(node.id, existing.uuid);
    const needsUpdate =
      existing.type !== input.type ||
      existing.option_sort_type !== input.option_sort_type ||
      existing.description !== input.description;
    const persisted = needsUpdate ? await updateCmsQuestion(token, existing.uuid, input) : existing;
    savedQuestions.push({ ...persisted, title: node.title, is_branching: node.isBranching });
  }

  return { idMap, savedQuestions };
}

// Create or update answer options using resolved server question UUIDs (spec 21)
async function syncCaseOptions(
  token: string,
  questionNodes: EditorNode[],
  terminalIds: Set<string>,
  idMap: Map<string, string>,
  originalOptions: CmsOptionDto[],
): Promise<{ keptOptionIds: Set<string>; savedOptions: CmsOptionDto[] }> {
  const originalOptionMap = new Map(originalOptions.map((opt) => [opt.uuid, opt]));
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
      const persisted = existingOption
        ? await updateCmsOption(token, existingOption.uuid, input)
        : await createCmsOption(token, input);
      keptOptionIds.add(persisted.uuid);
      savedOptions.push(persisted);
    }
  }

  return { keptOptionIds, savedOptions };
}

// Delete removed options first and then removed questions so foreign-key references stay valid (spec 21)
async function deleteRemovedGraphRecords(
  token: string,
  originalOptions: CmsOptionDto[],
  keptOptionIds: Set<string>,
  originalQuestions: CmsQuestionDto[],
  keptQuestionIds: Set<string>,
): Promise<void> {
  for (const originalOption of originalOptions) {
    if (!keptOptionIds.has(originalOption.uuid)) {
      await deleteCmsOption(token, originalOption.uuid);
    }
  }

  for (const originalQuestion of originalQuestions) {
    if (!keptQuestionIds.has(originalQuestion.uuid)) {
      await deleteCmsQuestion(token, originalQuestion.uuid);
    }
  }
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

  const questionNodes = params.nextGraph.nodes.filter(isQuestionNode);
  const terminalIds = new Set(
    params.nextGraph.nodes.filter((n) => isTerminalStepKind(n.kind)).map((n) => n.id),
  );

  // Step 1 & 2: Sync questions first so server UUIDs exist before wiring option pointers
  const { idMap, savedQuestions } = await syncCaseQuestions(
    token,
    params.caseData.uuid,
    questionNodes,
    params.originalQuestions,
  );
  const { keptOptionIds, savedOptions } = await syncCaseOptions(
    token,
    questionNodes,
    terminalIds,
    idMap,
    params.originalOptions,
  );

  // Step 3: Update Case.start_question_uuid only when it changed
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

  // Step 4: Delete removed options before removed questions
  await deleteRemovedGraphRecords(
    token,
    params.originalOptions,
    keptOptionIds,
    params.originalQuestions,
    new Set(idMap.values()),
  );

  // Keep Concept status recorded locally even after start_question_uuid becomes non-null
  const version = resolveCmsCaseVersion(params.caseData);
  setCmsCaseLocalState(params.caseData.uuid, { status: 'draft', version });

  return {
    caseData: {
      ...updatedCase,
      status: params.caseData.status ?? 'DRAFT',
      category: params.caseData.category ?? null,
      version,
    },
    graph: buildCaseGraph(resolvedStartQuestionUuid, savedQuestions, savedOptions),
    questions: savedQuestions,
    options: savedOptions,
  };
}

// Clone every source question onto a newly created draft case and return oldUuid -> newUuid mapping (spec 21)
async function cloneCaseQuestions(
  token: string,
  targetCaseUuid: string,
  sourceQuestions: CmsQuestionDto[],
): Promise<Map<string, string>> {
  const questionIdMap = new Map<string, string>();
  for (const question of sourceQuestions) {
    const clonedQuestion = await createCmsQuestion(token, {
      case_uuid: targetCaseUuid,
      description: question.description ?? null,
      type: question.type,
      option_sort_type: question.option_sort_type,
    });
    questionIdMap.set(question.uuid, clonedQuestion.uuid);
  }
  return questionIdMap;
}

// Clone every source option with remapped question_uuid and next_question_uuid pointers (spec 21)
async function cloneCaseOptions(
  token: string,
  sourceOptions: CmsOptionDto[],
  questionIdMap: Map<string, string>,
): Promise<void> {
  for (const option of sourceOptions) {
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

  const questionIdMap = await cloneCaseQuestions(token, createdCase.uuid, params.sourceQuestions);
  await cloneCaseOptions(token, params.sourceOptions, questionIdMap);

  const mappedStartQuestionId = params.sourceCase.start_question_uuid
    ? (questionIdMap.get(params.sourceCase.start_question_uuid) ?? null)
    : null;

  const finalCase = mappedStartQuestionId
    ? ((await updateCmsCase(
        token,
        createdCase.uuid,
        buildCaseInput(createdCase, { start_question_uuid: mappedStartQuestionId }),
      )) as CmsEditorCaseDto)
    : createdCase;

  const nextVersion = resolveCmsCaseVersion(params.sourceCase) + 1;

  // Record v2 clone as Concept locally so navigating into the flowchart or any step keeps it editable until published
  setCmsCaseLocalState(createdCase.uuid, {
    status: 'draft',
    version: nextVersion,
    category: normalizeCaseCategoryCode(params.sourceCase.category),
  });

  return {
    newCase: {
      ...finalCase,
      status: 'DRAFT',
      category: params.sourceCase.category ?? null,
      version: nextVersion,
      parent_case_uuid: params.sourceCase.uuid,
    },
    nextVersion,
    questionIdMap: Object.fromEntries(questionIdMap.entries()),
  };
}

// Remap a step route parameter to the matching step ID on a newly cloned Concept copy (spec 23)
export function remapStepIdAfterClone(
  stepId: string,
  questionIdMap: Record<string, string>,
): string {
  if (stepId === INTRO_STEP_ID || stepId === SITUATION_NODE_ID) {
    return stepId;
  }
  if (stepId.startsWith('end-finish-')) {
    const oldQuestionId = stepId.slice('end-finish-'.length);
    const mapped = questionIdMap[oldQuestionId];
    return mapped ? `end-finish-${mapped}` : SITUATION_NODE_ID;
  }
  if (stepId.startsWith('end-retry-')) {
    const oldQuestionId = stepId.slice('end-retry-'.length);
    const mapped = questionIdMap[oldQuestionId];
    return mapped ? `end-retry-${mapped}` : SITUATION_NODE_ID;
  }
  return questionIdMap[stepId] ?? SITUATION_NODE_ID;
}

// Compute the outgoing linear transition (next_question_uuid / ends_case) so editing options never breaks flowchart links (spec 23)
function resolveLinearTransition(existingOptions: CmsOptionDto[]): {
  nextQuestionUuid: string | null;
  endsCase: boolean;
} {
  const linked =
    existingOptions.find((opt) => opt.next_question_uuid !== null || opt.ends_case) ?? null;
  return {
    nextQuestionUuid: linked?.next_question_uuid ?? null,
    endsCase: linked?.ends_case ?? false,
  };
}

// Determine which option index carries the single linear outgoing transition for Vraag / Meerkeuzevraag
function findLinearTransitionOwnerIndex(options: EditableOptionDraft[]): number {
  const firstCorrectIndex = options.findIndex((opt) => opt.isCorrect);
  return firstCorrectIndex >= 0 ? firstCorrectIndex : 0;
}

type QuestionStepDraftVariant = Extract<
  StepEditorDraft,
  { kind: 'QUESTION' | 'DECISION' | 'MULTIPLE_CHOICE' }
>;

// Build one OpenAPI-strict OptionInput payload for Vraag, Meerkeuzevraag, or Beslismoment (spec 23)
function buildStepOptionInput(params: {
  draft: QuestionStepDraftVariant;
  option: EditableOptionDraft;
  index: number;
  existing?: CmsOptionDto;
  linearTransition: { nextQuestionUuid: string | null; endsCase: boolean } | null;
  linearOwnerIndex: number;
  sanitizedCorrectFeedback: string;
  sanitizedIncorrectFeedback: string;
}): { payload: CmsOptionInput; resolvedImageUuid: string | null } {
  const {
    draft,
    option,
    index,
    existing,
    linearTransition,
    linearOwnerIndex,
    sanitizedCorrectFeedback,
    sanitizedIncorrectFeedback,
  } = params;

  const isDecision = draft.kind === 'DECISION';
  const isCorrect = isDecision ? CLINICAL_RATING_META[option.rating].isCorrect : option.isCorrect;

  // Spec 23: mirror general feedback onto matching options for Vraag/Meerkeuzevraag; use per-choice feedback on Beslismoment
  const rawExplanation = isDecision
    ? sanitizeRichTextHtml(option.explanationHtml)
    : isCorrect
      ? sanitizedCorrectFeedback
      : sanitizedIncorrectFeedback;

  const carriesLinearTransition =
    !isDecision && index === linearOwnerIndex && linearTransition !== null;
  const nextQuestionUuid = isDecision
    ? (existing?.next_question_uuid ?? null)
    : carriesLinearTransition
      ? linearTransition.nextQuestionUuid
      : null;
  const endsCase = isDecision
    ? (existing?.ends_case ?? option.endsCase)
    : carriesLinearTransition
      ? linearTransition.endsCase
      : false;

  // Spec 23: only persist image_uuid on Vraag when images toggle is enabled
  const resolvedImageUuid = draft.kind === 'QUESTION' && draft.useImages ? option.imageUuid : null;

  return {
    resolvedImageUuid,
    payload: {
      question_uuid: draft.stepId,
      text: option.text.trim().length > 0 ? option.text : null,
      image_uuid: resolvedImageUuid,
      is_correct: isCorrect,
      ends_case: endsCase,
      next_question_uuid: nextQuestionUuid,
      explanation: rawExplanation.length > 0 ? rawExplanation : null,
      sort_index: index,
    },
  };
}

// Persist question metadata, diffed options, and client metadata overlay for Vraag / Meerkeuzevraag / Beslismoment (spec 23)
async function saveQuestionStepContent(
  token: string,
  caseUuid: string,
  draft: QuestionStepDraftVariant,
  originalOptions: CmsOptionDto[],
  metadata: ReturnType<typeof loadCaseStepMetadata>,
): Promise<void> {
  const questionId = draft.stepId;
  const questionType: ApiQuestionType =
    draft.kind === 'QUESTION'
      ? draft.useImages
        ? 'IMAGE'
        : 'TRUE_FALSE'
      : 'MULTIPLE_CHOICE';

  await updateCmsQuestion(token, questionId, {
    case_uuid: caseUuid,
    description: draft.questionText.trim().length > 0 ? draft.questionText : null,
    type: questionType,
    option_sort_type: draft.optionSortType,
  });

  const existingQuestionOptions = originalOptions.filter((opt) => opt.question_uuid === questionId);
  const existingById = new Map(existingQuestionOptions.map((opt) => [opt.uuid, opt]));
  const keptOptionIds = new Set<string>();

  const linearTransition =
    draft.kind === 'DECISION' ? null : resolveLinearTransition(existingQuestionOptions);
  const linearOwnerIndex =
    draft.kind === 'DECISION' ? -1 : findLinearTransitionOwnerIndex(draft.options);
  const sanitizedCorrectFeedback =
    draft.kind === 'DECISION' ? '' : sanitizeRichTextHtml(draft.feedbackCorrectHtml);
  const sanitizedIncorrectFeedback =
    draft.kind === 'DECISION' ? '' : sanitizeRichTextHtml(draft.feedbackIncorrectHtml);

  for (let index = 0; index < draft.options.length; index += 1) {
    const option = draft.options[index];
    const existing = existingById.get(option.id);
    const { payload, resolvedImageUuid } = buildStepOptionInput({
      draft,
      option,
      index,
      existing,
      linearTransition,
      linearOwnerIndex,
      sanitizedCorrectFeedback,
      sanitizedIncorrectFeedback,
    });

    const persisted = existing
      ? await updateCmsOption(token, existing.uuid, payload)
      : await createCmsOption(token, payload);
    keptOptionIds.add(persisted.uuid);

    if (draft.kind === 'DECISION') {
      metadata.optionAssessments[persisted.uuid] = option.rating;
    }
    if (resolvedImageUuid && (option.imageUrl || option.imageFilename)) {
      metadata.optionImages[resolvedImageUuid] = {
        uuid: resolvedImageUuid,
        url: option.imageUrl,
        filename: option.imageFilename,
      };
    }
  }

  for (const existing of existingQuestionOptions) {
    if (!keptOptionIds.has(existing.uuid)) {
      await deleteCmsOption(token, existing.uuid);
      delete metadata.optionAssessments[existing.uuid];
    }
  }

  const trimmedStepTitle = draft.stepTitle.trim();
  metadata.questionTitles[questionId] =
    trimmedStepTitle.length > 0 ? trimmedStepTitle : draft.defaultTitle;
  metadata.questionInstructions[questionId] = draft.instruction.trim();
}

// Persist content edits for any of the 7 step editors cleanly against live CMS OpenAPI endpoints (spec 23)
export async function saveCmsStepContent(
  token: string,
  params: {
    moduleId: string;
    caseData: CmsEditorCaseDto;
    caseStatus: CmsItemStatus;
    draft: StepEditorDraft;
    originalQuestions: CmsQuestionDto[];
    originalOptions: CmsOptionDto[];
  },
): Promise<CmsCaseEditorData> {
  if (params.caseStatus !== 'draft') {
    throw new ApiError(
      409,
      'Conflict',
      'Alleen conceptcasussen kunnen direct worden bewerkt.',
    );
  }

  const metadata = loadCaseStepMetadata(params.caseData.uuid);
  const { draft } = params;

  if (draft.kind === 'INTRO') {
    const cleanHtml = sanitizeRichTextHtml(draft.bodyHtml);
    await updateCmsCase(
      token,
      params.caseData.uuid,
      buildCaseInput(params.caseData, {
        description: cleanHtml.length > 0 ? cleanHtml : null,
      }),
    );
    metadata.introSubtitle = draft.subtitle.trim();
  } else if (draft.kind === 'SITUATION') {
    const cleanHtml = sanitizeRichTextHtml(draft.bodyHtml);
    await updateCmsCase(
      token,
      params.caseData.uuid,
      buildCaseInput(params.caseData, {
        background_text: cleanHtml.length > 0 ? cleanHtml : null,
      }),
    );
    metadata.situationTitle = draft.heading.trim();
    metadata.situationImage = draft.imageUuid
      ? {
          uuid: draft.imageUuid,
          url: draft.imageUrl,
          filename: draft.imageFilename,
        }
      : null;
  } else if (draft.kind === 'FINISH' || draft.kind === 'RETRY') {
    // Spec 23: keep terminal closing screens strictly separate from incoming Beslismoment option explanations
    metadata.terminalScreens[draft.stepId] = {
      heading: draft.heading.trim(),
      subtitle: draft.subtitle.trim(),
      bodyHtml: sanitizeRichTextHtml(draft.bodyHtml),
    };
  } else {
    await saveQuestionStepContent(
      token,
      params.caseData.uuid,
      draft,
      params.originalOptions,
      metadata,
    );
  }

  saveCaseStepMetadata(params.caseData.uuid, metadata);
  return loadCmsCaseEditorData(token, params.moduleId, params.caseData.uuid);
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
  const version = resolveCmsCaseVersion(caseData);

  setCmsCaseLocalState(caseData.uuid, {
    status: details.status,
    version,
    category: normalizeCaseCategoryCode(nextCategory),
  });

  return {
    caseData: {
      ...updated,
      category: nextCategory,
      status: nextStatusString,
      version,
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
