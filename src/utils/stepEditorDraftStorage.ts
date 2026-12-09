import {
  CaseStepMetadata,
  createEmptyCaseStepMetadata,
  StepEditorDraft,
} from './stepEditorState';

export type StoredStepEditorDraft = {
  savedAt: string;
  draft: StepEditorDraft;
};

// Build a sessionStorage key scoped to one case and one step ID for unsaved draft recovery (spec 23)
function getStepDraftKey(caseId: string, stepId: string): string {
  return `umcg_cms_step_editor_draft_${caseId}_${stepId}`;
}

// Build a sessionStorage key scoped to one case for pending-backend step metadata overlay (spec 23)
function getCaseStepMetaKey(caseId: string): string {
  return `umcg_cms_step_meta_${caseId}`;
}

// Save an unsaved step draft to sessionStorage so refreshing never silently loses written text (spec 23)
export function saveStepDraft(caseId: string, stepId: string, draft: StepEditorDraft): void {
  if (!caseId || !stepId) {
    return;
  }
  try {
    const payload: StoredStepEditorDraft = {
      savedAt: new Date().toISOString(),
      draft,
    };
    window.sessionStorage.setItem(getStepDraftKey(caseId, stepId), JSON.stringify(payload));
  } catch {
    // Ignore restricted storage or quota errors so editing remains uninterrupted
  }
}

// Load a previously stored unsaved step draft, returning null when absent or malformed (spec 23)
export function loadStepDraft(caseId: string, stepId: string): StoredStepEditorDraft | null {
  if (!caseId || !stepId) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(getStepDraftKey(caseId, stepId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredStepEditorDraft>;
    if (!parsed || typeof parsed.savedAt !== 'string' || !parsed.draft || !parsed.draft.kind) {
      return null;
    }
    return parsed as StoredStepEditorDraft;
  } catch {
    return null;
  }
}

// Clear an unsaved step draft from sessionStorage after saving to the API or discarding edits (spec 23)
export function clearStepDraft(caseId: string, stepId: string): void {
  if (!caseId || !stepId) {
    return;
  }
  try {
    window.sessionStorage.removeItem(getStepDraftKey(caseId, stepId));
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

// Read client-side step metadata overlay (used until backend OpenAPI persists optional fields) (spec 23)
export function loadCaseStepMetadata(caseId: string): CaseStepMetadata {
  if (!caseId) {
    return createEmptyCaseStepMetadata();
  }
  try {
    const raw = window.sessionStorage.getItem(getCaseStepMetaKey(caseId));
    if (!raw) {
      return createEmptyCaseStepMetadata();
    }
    const parsed = JSON.parse(raw) as Partial<CaseStepMetadata>;
    return {
      introSubtitle: typeof parsed.introSubtitle === 'string' ? parsed.introSubtitle : undefined,
      situationTitle: typeof parsed.situationTitle === 'string' ? parsed.situationTitle : undefined,
      situationImage: parsed.situationImage ?? undefined,
      questionTitles:
        parsed.questionTitles && typeof parsed.questionTitles === 'object'
          ? parsed.questionTitles
          : {},
      questionInstructions:
        parsed.questionInstructions && typeof parsed.questionInstructions === 'object'
          ? parsed.questionInstructions
          : {},
      optionAssessments:
        parsed.optionAssessments && typeof parsed.optionAssessments === 'object'
          ? parsed.optionAssessments
          : {},
      optionImages:
        parsed.optionImages && typeof parsed.optionImages === 'object' ? parsed.optionImages : {},
      terminalScreens:
        parsed.terminalScreens && typeof parsed.terminalScreens === 'object'
          ? parsed.terminalScreens
          : {},
    };
  } catch {
    return createEmptyCaseStepMetadata();
  }
}

// Persist client-side step metadata overlay for a case (yields to server DTOs when present) (spec 23)
export function saveCaseStepMetadata(caseId: string, metadata: CaseStepMetadata): void {
  if (!caseId) {
    return;
  }
  try {
    window.sessionStorage.setItem(getCaseStepMetaKey(caseId), JSON.stringify(metadata));
  } catch {
    // Ignore storage access errors in restricted environments
  }
}
