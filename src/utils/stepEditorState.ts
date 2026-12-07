import {
  ApiOptionSortType,
  CaseEditorGraph,
  ClinicalRating,
  createTempId,
  EditorNode,
  INTRO_STEP_ID,
  SITUATION_NODE_ID,
  SourceOptionRecord,
  SourceQuestionRecord,
} from './caseGraph';
import { normalizeInitialHtml } from './richText';

export type { ClinicalRating };

export type StoredImageMeta = {
  uuid: string;
  url: string | null;
  filename: string | null;
};

export type StoredTerminalScreenMeta = {
  heading: string;
  subtitle: string;
  bodyHtml: string;
};

// Pending-backend step metadata overlay keyed per case in sessionStorage (yields to server DTOs when present) (spec 23)
export type CaseStepMetadata = {
  introSubtitle?: string;
  situationTitle?: string;
  situationImage?: StoredImageMeta | null;
  questionTitles: Record<string, string>;
  questionInstructions: Record<string, string>;
  optionAssessments: Record<string, ClinicalRating>;
  optionImages: Record<string, StoredImageMeta>;
  terminalScreens: Record<string, StoredTerminalScreenMeta>;
};

// Action-focused 4-level clinical ratings exclusive to Beslismoment (spec 23)
export const CLINICAL_RATING_ORDER: ClinicalRating[] = [
  'OPTIMAL',
  'APPROPRIATE',
  'AWKWARD',
  'UNSAFE',
];

export const CLINICAL_RATING_META: Record<
  ClinicalRating,
  {
    label: string;
    icon: string;
    isCorrect: boolean;
    className: string;
    pillClassName: string;
  }
> = {
  OPTIMAL: {
    label: 'Optimale handeling',
    icon: '✓',
    isCorrect: true,
    className: 'cms-step-rating--optimal',
    pillClassName: 'cms-step-rating-pill--optimal',
  },
  APPROPRIATE: {
    label: 'Passende handeling',
    icon: '✓',
    isCorrect: true,
    className: 'cms-step-rating--appropriate',
    pillClassName: 'cms-step-rating-pill--appropriate',
  },
  AWKWARD: {
    label: 'Onhandige handeling',
    icon: '!',
    isCorrect: false,
    className: 'cms-step-rating--awkward',
    pillClassName: 'cms-step-rating-pill--awkward',
  },
  UNSAFE: {
    label: 'Onveilige handeling',
    icon: '⚠',
    isCorrect: false,
    className: 'cms-step-rating--unsafe',
    pillClassName: 'cms-step-rating-pill--unsafe',
  },
};

export type EditableOptionDraft = {
  id: string;
  text: string;
  isCorrect: boolean;
  rating: ClinicalRating;
  explanationHtml: string;
  imageUuid: string | null;
  imageUrl: string | null;
  imageFilename: string | null;
  endsCase: boolean;
  nextNodeId: string | null;
  linkedTargetTitle: string | null;
};

export type IntroStepDraft = {
  kind: 'INTRO';
  stepId: typeof INTRO_STEP_ID;
  subtitle: string;
  bodyHtml: string;
};

export type SituationStepDraft = {
  kind: 'SITUATION';
  stepId: typeof SITUATION_NODE_ID;
  heading: string;
  bodyHtml: string;
  imageUuid: string | null;
  imageUrl: string | null;
  imageFilename: string | null;
};

export type QuestionStepDraft = {
  kind: 'QUESTION';
  stepId: string;
  defaultTitle: string;
  stepTitle: string;
  questionText: string;
  instruction: string;
  useImages: boolean;
  optionSortType: ApiOptionSortType;
  options: EditableOptionDraft[];
  feedbackCorrectHtml: string;
  feedbackIncorrectHtml: string;
};

export type DecisionStepDraft = {
  kind: 'DECISION';
  stepId: string;
  defaultTitle: string;
  stepTitle: string;
  questionText: string;
  instruction: string;
  optionSortType: ApiOptionSortType;
  options: EditableOptionDraft[];
};

export type MultipleChoiceStepDraft = {
  kind: 'MULTIPLE_CHOICE';
  stepId: string;
  defaultTitle: string;
  stepTitle: string;
  questionText: string;
  instruction: string;
  optionSortType: ApiOptionSortType;
  options: EditableOptionDraft[];
  feedbackCorrectHtml: string;
  feedbackIncorrectHtml: string;
};

export type FinishStepDraft = {
  kind: 'FINISH';
  stepId: string;
  heading: string;
  subtitle: string;
  bodyHtml: string;
};

export type RetryStepDraft = {
  kind: 'RETRY';
  stepId: string;
  heading: string;
  subtitle: string;
  bodyHtml: string;
};

export type TerminalStepDraft = FinishStepDraft | RetryStepDraft;

export type StepEditorDraft =
  | IntroStepDraft
  | SituationStepDraft
  | QuestionStepDraft
  | DecisionStepDraft
  | MultipleChoiceStepDraft
  | FinishStepDraft
  | RetryStepDraft;

export type CaseSourceForStepDraft = {
  name?: string | null;
  description?: string | null;
  background_text?: string | null;
  intro_subtitle?: string | null;
  situation_title?: string | null;
  situation_image_uuid?: string | null;
  situation_image_url?: string | null;
};

// Create an empty metadata container for cases that have no stored client overlay yet
export function createEmptyCaseStepMetadata(): CaseStepMetadata {
  return {
    questionTitles: {},
    questionInstructions: {},
    optionAssessments: {},
    optionImages: {},
    terminalScreens: {},
  };
}

// Resolve a ClinicalRating from backend assessment, metadata overlay, or boolean is_correct fallback (spec 23)
export function resolveClinicalRating(
  assessment: ClinicalRating | null | undefined,
  overlayAssessment: ClinicalRating | undefined,
  isCorrect: boolean,
): ClinicalRating {
  if (assessment && assessment in CLINICAL_RATING_META) {
    return assessment;
  }
  if (overlayAssessment && overlayAssessment in CLINICAL_RATING_META) {
    return overlayAssessment;
  }
  return isCorrect ? 'OPTIMAL' : 'AWKWARD';
}

// Create a blank option draft with spec 23 smart defaults (first Beslismoment choice OPTIMAL, others AWKWARD)
export function createBlankOptionDraft(
  kind: 'QUESTION' | 'DECISION' | 'MULTIPLE_CHOICE',
  existingCount: number,
): EditableOptionDraft {
  const defaultRating: ClinicalRating =
    kind === 'DECISION' && existingCount === 0 ? 'OPTIMAL' : 'AWKWARD';
  const defaultIsCorrect =
    kind === 'DECISION'
      ? CLINICAL_RATING_META[defaultRating].isCorrect
      : existingCount === 0;

  return {
    id: createTempId('opt'),
    text: '',
    isCorrect: defaultIsCorrect,
    rating: defaultRating,
    explanationHtml: '',
    imageUuid: null,
    imageUrl: null,
    imageFilename: null,
    endsCase: false,
    nextNodeId: null,
    linkedTargetTitle: null,
  };
}

// Convert a graph EditorNode's options into editable drafts while preserving linked targets and image previews
function buildEditableOptions(
  node: EditorNode,
  graph: CaseEditorGraph,
  metadata: CaseStepMetadata,
  kind: 'QUESTION' | 'DECISION' | 'MULTIPLE_CHOICE',
): EditableOptionDraft[] {
  const nodeTitleMap = new Map(graph.nodes.map((item) => [item.id, item.title]));
  const mapped: EditableOptionDraft[] = node.options.map((opt) => {
    const rating = resolveClinicalRating(
      opt.assessment,
      metadata.optionAssessments[opt.id],
      opt.isCorrect,
    );
    const storedImg = opt.imageUuid ? metadata.optionImages[opt.imageUuid] : undefined;
    return {
      id: opt.id,
      text: opt.text,
      isCorrect: kind === 'DECISION' ? CLINICAL_RATING_META[rating].isCorrect : opt.isCorrect,
      rating,
      explanationHtml: normalizeInitialHtml(opt.explanation),
      imageUuid: opt.imageUuid ?? null,
      imageUrl: storedImg?.url ?? null,
      imageFilename: storedImg?.filename ?? null,
      endsCase: opt.endsCase,
      nextNodeId: opt.nextNodeId,
      linkedTargetTitle: opt.nextNodeId ? (nodeTitleMap.get(opt.nextNodeId) ?? null) : null,
    };
  });

  // Ensure new steps created from the flowchart start with at least 2 editable answer slots
  while (mapped.length < 2) {
    mapped.push(createBlankOptionDraft(kind, mapped.length));
  }

  return mapped;
}

// Extract general correct/incorrect feedback from backend fields or mirrored Option.explanation values (spec 23)
function extractGeneralFeedback(
  question: SourceQuestionRecord | undefined,
  options: SourceOptionRecord[],
): { correctHtml: string; incorrectHtml: string } {
  const firstCorrectOpt = options.find((opt) => opt.is_correct && opt.explanation?.trim());
  const firstIncorrectOpt = options.find((opt) => !opt.is_correct && opt.explanation?.trim());

  const rawCorrect = question?.feedback_correct ?? firstCorrectOpt?.explanation ?? '';
  const rawIncorrect = question?.feedback_incorrect ?? firstIncorrectOpt?.explanation ?? '';

  return {
    correctHtml: normalizeInitialHtml(rawCorrect),
    incorrectHtml: normalizeInitialHtml(rawIncorrect),
  };
}

// Build a StepEditorDraft for any of the 7 step kinds from loaded CMS case data (spec 23)
export function buildStepEditorDraft(params: {
  stepId: string;
  caseData: CaseSourceForStepDraft;
  graph: CaseEditorGraph;
  originalQuestions: SourceQuestionRecord[];
  originalOptions: SourceOptionRecord[];
  metadata: CaseStepMetadata;
}): StepEditorDraft | null {
  const { stepId, caseData, graph, originalQuestions, originalOptions, metadata } = params;

  if (stepId === INTRO_STEP_ID) {
    return {
      kind: 'INTRO',
      stepId: INTRO_STEP_ID,
      subtitle: caseData.intro_subtitle ?? metadata.introSubtitle ?? '',
      bodyHtml: normalizeInitialHtml(caseData.description),
    };
  }

  if (stepId === SITUATION_NODE_ID) {
    const serverImageUuid = caseData.situation_image_uuid ?? null;
    const imgMeta = serverImageUuid
      ? {
          uuid: serverImageUuid,
          url: caseData.situation_image_url ?? metadata.situationImage?.url ?? null,
          filename: metadata.situationImage?.filename ?? null,
        }
      : (metadata.situationImage ?? null);

    return {
      kind: 'SITUATION',
      stepId: SITUATION_NODE_ID,
      heading: caseData.situation_title ?? metadata.situationTitle ?? '',
      bodyHtml: normalizeInitialHtml(caseData.background_text),
      imageUuid: imgMeta?.uuid ?? null,
      imageUrl: imgMeta?.url ?? null,
      imageFilename: imgMeta?.filename ?? null,
    };
  }

  const node = graph.nodes.find((item) => item.id === stepId);
  if (!node) {
    return null;
  }

  if (node.kind === 'FINISH' || node.kind === 'RETRY') {
    const savedTerminal = metadata.terminalScreens[stepId];
    const defaultHeading =
      node.kind === 'FINISH' ? 'Je hebt deze casus doorlopen' : 'Deze route stopt hier';
    const defaultSubtitle =
      node.kind === 'FINISH'
        ? 'Neem je inzichten mee naar een gesprek met je begeleider.'
        : 'Je kunt de casus rustig opnieuw proberen vanaf het begin.';

    return {
      kind: node.kind,
      stepId,
      heading: savedTerminal?.heading ?? defaultHeading,
      subtitle: savedTerminal?.subtitle ?? defaultSubtitle,
      bodyHtml: normalizeInitialHtml(savedTerminal?.bodyHtml ?? ''),
    };
  }

  const sourceQuestion = originalQuestions.find((item) => item.uuid === node.id);
  const questionOptions = originalOptions.filter((item) => item.question_uuid === node.id);
  const resolvedTitle =
    sourceQuestion?.title?.trim() || metadata.questionTitles[node.id]?.trim() || node.title;
  const resolvedInstruction =
    sourceQuestion?.instruction ?? metadata.questionInstructions[node.id] ?? '';
  const questionText = sourceQuestion?.description ?? node.description ?? '';
  const optionSortType: ApiOptionSortType =
    sourceQuestion?.option_sort_type ?? node.optionSortType ?? 'INDEX';

  if (node.kind === 'DECISION') {
    return {
      kind: 'DECISION',
      stepId: node.id,
      defaultTitle: node.title,
      stepTitle: resolvedTitle,
      questionText,
      instruction: resolvedInstruction,
      optionSortType,
      options: buildEditableOptions(node, graph, metadata, 'DECISION'),
    };
  }

  const feedback = extractGeneralFeedback(sourceQuestion, questionOptions);

  if (node.kind === 'MULTIPLE_CHOICE') {
    return {
      kind: 'MULTIPLE_CHOICE',
      stepId: node.id,
      defaultTitle: node.title,
      stepTitle: resolvedTitle,
      questionText,
      instruction: resolvedInstruction,
      optionSortType,
      options: buildEditableOptions(node, graph, metadata, 'MULTIPLE_CHOICE'),
      feedbackCorrectHtml: feedback.correctHtml,
      feedbackIncorrectHtml: feedback.incorrectHtml,
    };
  }

  // Unified Vraag node supporting both TRUE_FALSE (text-only) and IMAGE (card grid) via one toggle (spec 23)
  const useImages = (sourceQuestion?.type ?? node.apiQuestionType) === 'IMAGE';
  return {
    kind: 'QUESTION',
    stepId: node.id,
    defaultTitle: node.title,
    stepTitle: resolvedTitle,
    questionText,
    instruction: resolvedInstruction,
    useImages,
    optionSortType,
    options: buildEditableOptions(node, graph, metadata, 'QUESTION'),
    feedbackCorrectHtml: feedback.correctHtml,
    feedbackIncorrectHtml: feedback.incorrectHtml,
  };
}

// Compare two StepEditorDraft objects cleanly to drive dirty state and Opslaan enablement
export function areStepDraftsEqual(
  left: StepEditorDraft | null,
  right: StepEditorDraft | null,
): boolean {
  if (!left || !right) {
    return true;
  }
  return JSON.stringify(left) === JSON.stringify(right);
}

// Return the literal Dutch eyebrow label shown in the sticky step bar for each step kind (spec 23)
export function getStepEditorEyebrow(kind: StepEditorDraft['kind']): string {
  switch (kind) {
    case 'INTRO':
      return 'Introductie';
    case 'SITUATION':
      return 'Situatie · Startstap';
    case 'QUESTION':
      return 'Vraag';
    case 'DECISION':
      return 'Beslismoment';
    case 'MULTIPLE_CHOICE':
      return 'Meerkeuzevraag';
    case 'FINISH':
      return 'Casus Afgerond';
    case 'RETRY':
      return 'Casus Beëindigd';
  }
}

// Return the primary heading shown in the sticky action bar for the active step draft
export function getStepEditorHeading(draft: StepEditorDraft, caseTitle: string): string {
  switch (draft.kind) {
    case 'INTRO':
      return caseTitle || 'Introductie';
    case 'SITUATION':
      return draft.heading.trim() || 'Situatie';
    case 'QUESTION':
    case 'DECISION':
    case 'MULTIPLE_CHOICE':
      return draft.stepTitle.trim() || draft.defaultTitle;
    case 'FINISH':
      return 'Casus Afgerond';
    case 'RETRY':
      return 'Casus Beëindigd';
  }
}
