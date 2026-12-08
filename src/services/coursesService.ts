import { ApiError, apiRequest } from './apiClient';

export type CourseCaseType = 'CASE' | 'TEST';

export type CaseProgressStatus = 'NOT_STARTED' | 'DOING' | 'COMPLETED' | 'EXTENDED' | 'FAILED';

export type QuestionType = 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE';

export type CourseModule = {
  uuid: string;
  department_uuid: string;
  title: string | null;
  description: string | null;
  estimated_study_time: number | null;
  certificate_enabled: boolean;
};

export type UserCaseProgress = {
  user_uuid: string;
  case_uuid: string;
  status: CaseProgressStatus;
  current_question_uuid: string | null;
  started_at: string | null;
  completed_at: string | null;
  deadline: string | null;
};

export type CourseCase = {
  uuid: string;
  module_uuid: string;
  name: string | null;
  description: string | null;
  background_text: string | null;
  estimated_study_time: number | null;
  sort_index: number;
  type: CourseCaseType;
  start_question_uuid: string | null;
  progress: UserCaseProgress;
};

export type CourseTerm = {
  uuid: string;
  case_uuid: string;
  term: string | null;
  description: string | null;
};

export type CourseAsset = {
  uuid: string;
  filename: string | null;
  mimetype: string | null;
  path: string | null;
};

export type QuestionOption = {
  uuid: string;
  text: string | null;
  image?: CourseAsset | null;
};

export type CourseQuestion = {
  uuid: string;
  case_uuid: string;
  description: string | null;
  type: QuestionType;
  options: QuestionOption[];
};

export type SubmitQuestionResponse = {
  progress: UserCaseProgress;
  next_question?: CourseQuestion;
  correct?: boolean;
  explanation?: string;
};

export async function listModules(token: string): Promise<CourseModule[]> {
  return apiRequest<CourseModule[]>('/api/courses/modules', {
    method: 'GET',
    token,
  });
}

export async function getModule(token: string, moduleId: string): Promise<CourseModule> {
  return apiRequest<CourseModule>(`/api/courses/modules/${encodeURIComponent(moduleId)}`, {
    method: 'GET',
    token,
  });
}

export async function listModuleCases(token: string, moduleId: string): Promise<CourseCase[]> {
  return apiRequest<CourseCase[]>(`/api/courses/modules/${encodeURIComponent(moduleId)}/cases`, {
    method: 'GET',
    token,
  });
}

export async function getModuleCase(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<CourseCase> {
  return apiRequest<CourseCase>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}`,
    {
      method: 'GET',
      token,
    },
  );
}

export async function listCaseTerms(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<CourseTerm[]> {
  return apiRequest<CourseTerm[]>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/terms`,
    {
      method: 'GET',
      token,
    },
  );
}

export async function startCase(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<UserCaseProgress> {
  return apiRequest<UserCaseProgress>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/start`,
    {
      method: 'POST',
      token,
    },
  );
}

export async function getCurrentQuestion(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<CourseQuestion> {
  return apiRequest<CourseQuestion>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/questions/current`,
    {
      method: 'GET',
      token,
    },
  );
}

export async function submitQuestionAnswer(
  token: string,
  moduleId: string,
  caseId: string,
  questionId: string,
  optionUuid: string,
): Promise<SubmitQuestionResponse> {
  return apiRequest<SubmitQuestionResponse>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/questions/${encodeURIComponent(questionId)}/submit`,
    {
      method: 'POST',
      token,
      body: { option_uuid: optionUuid },
    },
  );
}

export function mapCoursesError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return err.message;
    }
    if (err.status === 401) {
      return 'Je sessie is verlopen. Log opnieuw in.';
    }
    if (err.status === 403) {
      return 'Je hebt geen toegang tot deze module of casus.';
    }
    if (err.status === 404) {
      return 'Deze module of casus kon niet worden gevonden.';
    }
    if (err.status === 409) {
      return 'Deze stap kan op dit moment niet worden uitgevoerd. Ververs de pagina en probeer opnieuw.';
    }
    return err.detail || err.message || 'Er is een onbekende fout opgetreden.';
  }
  return 'Er is een onbekende fout opgetreden. Probeer het opnieuw.';
}

export function getLastOpenedCaseStorageKey(moduleId: string): string {
  return `umcg_last_opened_case_${moduleId}`;
}

export function readLastOpenedCaseId(moduleId: string): string | null {
  try {
    return window.localStorage.getItem(getLastOpenedCaseStorageKey(moduleId));
  } catch {
    return null;
  }
}

export function saveLastOpenedCaseId(moduleId: string, caseId: string): void {
  try {
    window.localStorage.setItem(getLastOpenedCaseStorageKey(moduleId), caseId);
  } catch {
    return;
  }
}

export function clearCourseClientState(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith('umcg_last_opened_case_') || key.startsWith('umcg_case_replay_'))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    return;
  }
}
