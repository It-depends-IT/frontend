import { CaseEditorGraph } from './caseGraph';

export type StoredCaseEditorDraft = {
  savedAt: string;
  graph: CaseEditorGraph;
};

// Build a stable sessionStorage key scoped to one CMS case ID (spec 21)
function getDraftStorageKey(caseId: string): string {
  return `umcg_cms_case_editor_draft_${caseId}`;
}

// Mirror unsaved structure edits to sessionStorage so a page refresh never silently loses work (spec 21)
export function saveCaseEditorDraft(caseId: string, graph: CaseEditorGraph): void {
  if (!caseId) {
    return;
  }
  try {
    const payload: StoredCaseEditorDraft = {
      savedAt: new Date().toISOString(),
      graph,
    };
    window.sessionStorage.setItem(getDraftStorageKey(caseId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or restricted-browser errors so editing remains uninterrupted
  }
}

// Read any previously stored local draft for this case, returning null when absent or malformed (spec 21)
export function loadCaseEditorDraft(caseId: string): StoredCaseEditorDraft | null {
  if (!caseId) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(getDraftStorageKey(caseId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredCaseEditorDraft>;
    if (
      !parsed ||
      typeof parsed.savedAt !== 'string' ||
      !parsed.graph ||
      !Array.isArray(parsed.graph.nodes)
    ) {
      return null;
    }
    return parsed as StoredCaseEditorDraft;
  } catch {
    return null;
  }
}

// Clear the local sessionStorage draft after saving to the API or discarding changes (spec 21)
export function clearCaseEditorDraft(caseId: string): void {
  if (!caseId) {
    return;
  }
  try {
    window.sessionStorage.removeItem(getDraftStorageKey(caseId));
  } catch {
    // Ignore storage access errors in restricted environments
  }
}
