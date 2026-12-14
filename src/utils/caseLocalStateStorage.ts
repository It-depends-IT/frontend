export type CmsCaseLocalState = {
  status?: 'draft' | 'published';
  version?: number;
  category?: 'INWERKEN' | 'VERDIEPING' | null;
};

// TEMPORARY FALLBACK: client-side status/version/category overlay until backend Case DTO persists
// status, version, and category. Server values always take precedence; remove once backend supports them.
const CASE_LOCAL_STATE_STORAGE_KEY = 'umcg_cms_case_local_state';

// Read all recorded local CMS case overrides, rejecting corrupt JSON or non-object payloads such as arrays
export function readAllCmsCaseLocalState(): Record<string, CmsCaseLocalState> {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(CASE_LOCAL_STATE_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, CmsCaseLocalState>;
  } catch {
    return {};
  }
}

// Get recorded local CMS state for a case UUID (always overridden by explicit server fields when present)
export function getCmsCaseLocalState(caseId?: string | null): CmsCaseLocalState | null {
  if (!caseId) {
    return null;
  }
  const all = readAllCmsCaseLocalState();
  return all[caseId] ?? null;
}

// Record local CMS status/version/category for a case UUID so Concept & v2 copies never flip to Published on reload
export function setCmsCaseLocalState(caseId: string, patch: CmsCaseLocalState): void {
  if (!caseId || typeof window === 'undefined') {
    return;
  }
  try {
    const all = readAllCmsCaseLocalState();
    all[caseId] = { ...all[caseId], ...patch };
    window.localStorage.setItem(CASE_LOCAL_STATE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore restricted storage or quota errors so CMS flows stay uninterrupted
  }
}

// Remove stale local CMS overlay state when a case is archived so localStorage does not grow indefinitely
export function removeCmsCaseLocalState(caseId?: string | null): void {
  if (!caseId || typeof window === 'undefined') {
    return;
  }
  try {
    const all = readAllCmsCaseLocalState();
    if (!(caseId in all)) {
      return;
    }
    delete all[caseId];
    window.localStorage.setItem(CASE_LOCAL_STATE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore restricted storage errors so archive flows stay uninterrupted
  }
}
