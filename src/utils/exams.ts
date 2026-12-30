import { AppLanguage, DEFAULT_LANGUAGE, translate } from '../i18n/translations';
import { CaseProgressStatus, CourseCase } from '../services/coursesService';
import { normalizeEstimatedStudyTime, toReadablePlainText } from './theory';

export const EXAMS_PER_PAGE = 6;

export type ExamProgressFilter = 'all' | 'not_started' | 'in_progress' | 'completed';

export type DisplayExamItem = {
  id: string;
  title: string;
  descriptionPreview: string;
  estimatedStudyTime: number | null;
  sortIndex: number;
  status: CaseProgressStatus;
  startedAt: string | null;
};

export type ExamFilterCounts = {
  all: number;
  notStarted: number;
  inProgress: number;
  completed: number;
};

export type PracticeCasePrerequisite = {
  totalPracticeCount: number;
  completedPracticeCount: number;
  remainingPracticeCount: number;
  allPracticeCompleted: boolean;
  isUnlocked: boolean;
  isCmsBypass: boolean;
};

export function getPracticeCasePrerequisite(
  allModuleCases: CourseCase[],
  canPreviewAsCms: boolean,
): PracticeCasePrerequisite {
  const practiceCases = allModuleCases.filter((item) => item.type === 'CASE');
  const totalPracticeCount = practiceCases.length;
  const completedPracticeCount = practiceCases.filter(
    (item) => item.progress.status === 'COMPLETED',
  ).length;
  const remainingPracticeCount = totalPracticeCount - completedPracticeCount;
  const allPracticeCompleted =
    totalPracticeCount === 0 || completedPracticeCount === totalPracticeCount;
  const isUnlocked = allPracticeCompleted || canPreviewAsCms;
  const isCmsBypass = !allPracticeCompleted && canPreviewAsCms;

  return {
    totalPracticeCount,
    completedPracticeCount,
    remainingPracticeCount,
    allPracticeCompleted,
    isUnlocked,
    isCmsBypass,
  };
}

function normalizeSortIndex(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
}

export function sortExams(items: CourseCase[]): CourseCase[] {
  return [...items].sort(
    (left, right) => normalizeSortIndex(left.sort_index) - normalizeSortIndex(right.sort_index),
  );
}

export function toDisplayExamItem(
  item: CourseCase,
  language: AppLanguage = DEFAULT_LANGUAGE,
): DisplayExamItem {
  return {
    id: item.uuid,
    title: item.name?.trim() || translate(language, 'exam.untitled'),
    descriptionPreview: toReadablePlainText(item.description),
    estimatedStudyTime: normalizeEstimatedStudyTime(item.estimated_study_time),
    sortIndex: normalizeSortIndex(item.sort_index),
    status: item.progress.status,
    startedAt: item.progress.started_at,
  };
}

export function getExamProgressGroup(status: CaseProgressStatus): Exclude<ExamProgressFilter, 'all'> {
  if (status === 'COMPLETED') {
    return 'completed';
  }
  if (status === 'DOING' || status === 'EXTENDED' || status === 'FAILED') {
    return 'in_progress';
  }
  return 'not_started';
}

export function getExamFilterCounts(items: DisplayExamItem[]): ExamFilterCounts {
  let notStarted = 0;
  let inProgress = 0;
  let completed = 0;

  for (const item of items) {
    const group = getExamProgressGroup(item.status);
    if (group === 'completed') {
      completed += 1;
    } else if (group === 'in_progress') {
      inProgress += 1;
    } else {
      notStarted += 1;
    }
  }

  return {
    all: items.length,
    notStarted,
    inProgress,
    completed,
  };
}

export function filterExams(
  items: DisplayExamItem[],
  activeFilter: ExamProgressFilter,
  searchQuery: string,
): DisplayExamItem[] {
  const query = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (activeFilter !== 'all' && getExamProgressGroup(item.status) !== activeFilter) {
      return false;
    }

    if (!query) {
      return true;
    }

    return (
      item.title.toLowerCase().includes(query) ||
      item.descriptionPreview.toLowerCase().includes(query)
    );
  });
}

export function findActiveExamToResume(items: DisplayExamItem[]): DisplayExamItem | null {
  const activeExams = items.filter(
    (item) => item.status === 'DOING' || item.status === 'EXTENDED',
  );
  if (activeExams.length === 0) {
    return null;
  }

  return [...activeExams].sort((left, right) =>
    (right.startedAt ?? '').localeCompare(left.startedAt ?? ''),
  )[0];
}

export function formatExamCountLabel(
  visibleCount: number,
  totalCount: number,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  return translate(
    language,
    totalCount === 1 ? 'exam.countSingular' : 'exam.countPlural',
    { visible: visibleCount, total: totalCount },
  );
}

export function getExamStatusLabel(
  status: CaseProgressStatus,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return translate(language, 'exam.statusStarted');
    case 'COMPLETED':
      return translate(language, 'exam.statusPassed');
    case 'FAILED':
      return translate(language, 'exam.statusRetry');
    default:
      return translate(language, 'exam.statusNotStarted');
  }
}

export function getExamStatusClassName(status: CaseProgressStatus): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return 'overview-card-status overview-card-status--active';
    case 'COMPLETED':
      return 'overview-card-status overview-card-status--completed';
    case 'FAILED':
      return 'overview-card-status overview-card-status--failed';
    default:
      return 'overview-card-status';
  }
}

export function getExamActionLabel(
  status: CaseProgressStatus,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return translate(language, 'exam.actionResume');
    case 'FAILED':
      return translate(language, 'exam.actionRetry');
    case 'COMPLETED':
      return translate(language, 'exam.actionViewResult');
    default:
      return translate(language, 'exam.actionStart');
  }
}

export function isPrimaryExamAction(status: CaseProgressStatus): boolean {
  return status !== 'COMPLETED';
}
