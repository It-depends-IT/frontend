import { AppLanguage, DEFAULT_LANGUAGE, localizeErrorMessage, translate } from '../i18n/translations';
import { ApiError, apiRequest } from './apiClient';

export type CourseCaseType = 'CASE' | 'TEST';

export type CourseItemStatus = 'PUBLISHED' | 'CONCEPT' | 'ARCHIVED';

export type CaseProgressStatus = 'NOT_STARTED' | 'DOING' | 'COMPLETED' | 'EXTENDED' | 'FAILED';

export type QuestionType = 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE' | 'MULTIPLE_ANSWER';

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

export type CourseTheory = {
  uuid: string;
  module_uuid: string;
  name: string | null;
  description: string | null;
  estimated_study_time: number | null;
  sort_index: number;
  status: CourseItemStatus;
  created_at: string;
  updated_at: string;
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
  path?: string | null;
  url?: string | null;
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
  image?: CourseAsset | null;
  options: QuestionOption[];
};

export type SubmitQuestionResponse = {
  progress: UserCaseProgress;
  next_question?: CourseQuestion;
  correct?: boolean;
  explanation?: string;
};

export async function listModules(): Promise<CourseModule[]> {
  const response = await apiRequest<CourseModule[] | null>('/api/courses/modules', {
    method: 'GET',
  });
  return Array.isArray(response) ? response : [];
}

export async function getModule(moduleId: string): Promise<CourseModule> {
  return apiRequest<CourseModule>(`/api/courses/modules/${encodeURIComponent(moduleId)}`, {
    method: 'GET',
  });
}

export async function listModuleTheories(moduleId: string): Promise<CourseTheory[]> {
  const response = await apiRequest<CourseTheory[] | null>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/theory`,
    {
      method: 'GET',
    },
  );
  return Array.isArray(response) ? response : [];
}

export async function getModuleTheory(
  moduleId: string,
  theoryId: string,
): Promise<CourseTheory> {
  return apiRequest<CourseTheory>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/theory/${encodeURIComponent(theoryId)}`,
    {
      method: 'GET',
    },
  );
}

export async function listModuleCases(moduleId: string): Promise<CourseCase[]> {
  return apiRequest<CourseCase[]>(`/api/courses/modules/${encodeURIComponent(moduleId)}/cases`, {
    method: 'GET',
  });
}

export async function getModuleCase(
  moduleId: string,
  caseId: string,
): Promise<CourseCase> {
  return apiRequest<CourseCase>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}`,
    {
      method: 'GET',
    },
  );
}

export async function listCaseTerms(
  moduleId: string,
  caseId: string,
): Promise<CourseTerm[]> {
  return apiRequest<CourseTerm[]>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/terms`,
    {
      method: 'GET',
    },
  );
}

export async function startCase(
  moduleId: string,
  caseId: string,
): Promise<UserCaseProgress> {
  return apiRequest<UserCaseProgress>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/start`,
    {
      method: 'POST',
    },
  );
}

export async function resetCase(
  moduleId: string,
  caseId: string,
): Promise<UserCaseProgress> {
  return apiRequest<UserCaseProgress>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/reset`,
    {
      method: 'POST',
    },
  );
}

export async function getCurrentQuestion(
  moduleId: string,
  caseId: string,
): Promise<CourseQuestion> {
  return apiRequest<CourseQuestion>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/questions/current`,
    {
      method: 'GET',
    },
  );
}

export async function submitQuestionAnswer(
  moduleId: string,
  caseId: string,
  questionId: string,
  selection: string | string[],
): Promise<SubmitQuestionResponse> {
  const body = Array.isArray(selection)
    ? { option_uuids: selection }
    : { option_uuid: selection };
  return apiRequest<SubmitQuestionResponse>(
    `/api/courses/modules/${encodeURIComponent(moduleId)}/cases/${encodeURIComponent(caseId)}/questions/${encodeURIComponent(questionId)}/submit`,
    {
      method: 'POST',
      body,
    },
  );
}

export function mapCoursesError(
  err: unknown,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return localizeErrorMessage(err.message, language);
    }
    if (err.status === 401) {
      return translate(language, 'error.sessionExpired');
    }
    if (err.status === 403) {
      return translate(language, 'error.coursesForbidden');
    }
    if (err.status === 404) {
      return translate(language, 'error.coursesNotFound');
    }
    if (err.status === 409) {
      return translate(language, 'error.coursesConflict');
    }
    return err.detail || err.message || translate(language, 'error.unknown');
  }
  return translate(language, 'error.unknownRetry');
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
      if (key && key.startsWith('umcg_last_opened_case_')) {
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
