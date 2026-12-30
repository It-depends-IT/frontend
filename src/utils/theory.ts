import { AppLanguage, DEFAULT_LANGUAGE, translate } from '../i18n/translations';
import { CourseTheory } from '../services/coursesService';
import { richTextToPlainText } from './richText';

export const THEORIES_PER_PAGE = 6;

export type DisplayTheoryItem = {
  id: string;
  title: string;
  descriptionPreview: string;
  estimatedStudyTime: number | null;
  sortIndex: number;
};

export type TheoryNeighbors = {
  currentIndex: number;
  totalCount: number;
  previous: CourseTheory | null;
  next: CourseTheory | null;
};

function normalizeSortIndex(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
}

export function normalizeEstimatedStudyTime(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export function sortTheories(items: CourseTheory[]): CourseTheory[] {
  return [...items].sort(
    (left, right) => normalizeSortIndex(left.sort_index) - normalizeSortIndex(right.sort_index),
  );
}

export function toReadablePlainText(rawValue: string | null | undefined): string {
  const spaced =
    rawValue
      ?.replace(/<\/(p|h2|h3|li|ul|ol)>/gi, '</$1> ')
      .replace(/<br\s*\/?>/gi, ' ') ?? '';
  return richTextToPlainText(spaced);
}

export function toDisplayTheoryItem(
  item: CourseTheory,
  language: AppLanguage = DEFAULT_LANGUAGE,
): DisplayTheoryItem {
  return {
    id: item.uuid,
    title: item.name?.trim() || translate(language, 'theory.untitled'),
    descriptionPreview: toReadablePlainText(item.description),
    estimatedStudyTime: normalizeEstimatedStudyTime(item.estimated_study_time),
    sortIndex: normalizeSortIndex(item.sort_index),
  };
}

export function filterTheories(
  items: DisplayTheoryItem[],
  searchQuery: string,
): DisplayTheoryItem[] {
  const query = searchQuery.trim().toLowerCase();
  if (!query) {
    return items;
  }

  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(query) ||
      item.descriptionPreview.toLowerCase().includes(query),
  );
}

export function formatTheoryCountLabel(
  visibleCount: number,
  totalCount: number,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  return translate(
    language,
    totalCount === 1 ? 'theory.countSingular' : 'theory.countPlural',
    { visible: visibleCount, total: totalCount },
  );
}

export function getTheoryNeighbors(
  items: CourseTheory[],
  activeTheoryId: string,
): TheoryNeighbors {
  const currentIndex = items.findIndex((item) => item.uuid === activeTheoryId);
  if (currentIndex === -1) {
    return {
      currentIndex: -1,
      totalCount: items.length,
      previous: null,
      next: null,
    };
  }

  return {
    currentIndex,
    totalCount: items.length,
    previous: currentIndex > 0 ? items[currentIndex - 1] : null,
    next: currentIndex < items.length - 1 ? items[currentIndex + 1] : null,
  };
}
