import { AppLanguage, DEFAULT_LANGUAGE, translate } from '../i18n/translations';
import { CourseModule } from '../services/coursesService';
import { normalizeEstimatedStudyTime, toReadablePlainText } from './theory';

export const MODULES_PER_PAGE = 6;

export type DisplayModuleItem = {
  id: string;
  title: string;
  descriptionPreview: string;
  estimatedStudyTime: number | null;
  certificateEnabled: boolean;
};

export function toDisplayModuleItem(
  item: CourseModule,
  index: number,
  language: AppLanguage = DEFAULT_LANGUAGE,
): DisplayModuleItem {
  return {
    id: item.uuid,
    title: item.title?.trim() || translate(language, 'modules.fallbackTitle', { number: index + 1 }),
    descriptionPreview: toReadablePlainText(item.description),
    estimatedStudyTime: normalizeEstimatedStudyTime(item.estimated_study_time),
    certificateEnabled: Boolean(item.certificate_enabled),
  };
}

export function filterModules(
  items: DisplayModuleItem[],
  searchQuery: string,
): DisplayModuleItem[] {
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

export function formatModuleCountLabel(
  visibleCount: number,
  totalCount: number,
  language: AppLanguage = DEFAULT_LANGUAGE,
): string {
  return translate(
    language,
    totalCount === 1 ? 'modules.countSingular' : 'modules.countPlural',
    { visible: visibleCount, total: totalCount },
  );
}
