import { CourseCase } from '../src/services/coursesService';
import {
  filterExams,
  findActiveExamToResume,
  formatExamCountLabel,
  getExamActionLabel,
  getExamFilterCounts,
  getExamStatusClassName,
  getExamStatusLabel,
  getPracticeCasePrerequisite,
  isPrimaryExamAction,
  sortExams,
  toDisplayExamItem,
} from '../src/utils/exams';

function makeExam(overrides: Partial<CourseCase>): CourseCase {
  return {
    uuid: 'exam-1',
    module_uuid: 'mod-1',
    name: 'Eindtoets kraamzorg',
    description: '<p>Toets over <strong>basiszorg</strong>.</p>',
    background_text: null,
    estimated_study_time: 15,
    sort_index: 0,
    type: 'TEST',
    start_question_uuid: 'q-1',
    progress: {
      user_uuid: 'u-1',
      case_uuid: 'exam-1',
      status: 'NOT_STARTED',
      current_question_uuid: null,
      started_at: null,
      completed_at: null,
      deadline: null,
    },
    ...overrides,
  };
}

describe('exams utils', () => {
  it('sorts exams by sort_index and maps fallback fields cleanly', () => {
    const sorted = sortExams([
      makeExam({ uuid: 'exam-b', sort_index: 2 }),
      makeExam({ uuid: 'exam-c', sort_index: Number.NaN }),
      makeExam({ uuid: 'exam-a', sort_index: 1 }),
    ]);

    expect(sorted.map((item) => item.uuid)).toEqual(['exam-a', 'exam-b', 'exam-c']);

    const display = toDisplayExamItem(
      makeExam({
        uuid: 'exam-empty',
        name: '   ',
        description: '<p>Eerste zin.</p><p>Tweede zin.</p>',
        estimated_study_time: 0,
      }),
    );

    expect(display.title).toBe('Naamloze eindtoets');
    expect(display.descriptionPreview).toBe('Eerste zin. Tweede zin.');
    expect(display.estimatedStudyTime).toBeNull();
  });

  it('computes progress filter counts and filters by status and search text', () => {
    const items = [
      makeExam({ uuid: 'e-1', name: 'Basiszorg' }),
      makeExam({
        uuid: 'e-2',
        name: 'Acute zorg',
        description: '<p>Bloedingen herkennen</p>',
        progress: { ...makeExam({}).progress, status: 'DOING', started_at: '2026-12-05T10:00:00Z' },
      }),
      makeExam({
        uuid: 'e-3',
        name: 'Neonatologie',
        progress: { ...makeExam({}).progress, status: 'FAILED', started_at: '2026-12-05T11:00:00Z' },
      }),
      makeExam({
        uuid: 'e-4',
        name: 'Vitale controles',
        progress: { ...makeExam({}).progress, status: 'COMPLETED' },
      }),
    ].map((item) => toDisplayExamItem(item));

    expect(getExamFilterCounts(items)).toEqual({
      all: 4,
      notStarted: 1,
      inProgress: 2,
      completed: 1,
    });

    expect(filterExams(items, 'not_started', '').map((item) => item.id)).toEqual(['e-1']);
    expect(filterExams(items, 'in_progress', '').map((item) => item.id)).toEqual(['e-2', 'e-3']);
    expect(filterExams(items, 'completed', '').map((item) => item.id)).toEqual(['e-4']);
    expect(filterExams(items, 'all', 'bloedingen').map((item) => item.id)).toEqual(['e-2']);
  });

  it('selects only DOING or EXTENDED exams for the resume banner, newest first', () => {
    const failedOnly = [
      toDisplayExamItem(
        makeExam({
          uuid: 'e-failed',
          progress: { ...makeExam({}).progress, status: 'FAILED', started_at: '2026-12-05T12:00:00Z' },
        }),
      ),
    ];
    expect(findActiveExamToResume(failedOnly)).toBeNull();

    const active = [
      toDisplayExamItem(
        makeExam({
          uuid: 'e-older',
          progress: { ...makeExam({}).progress, status: 'DOING', started_at: '2026-12-05T09:00:00Z' },
        }),
      ),
      toDisplayExamItem(
        makeExam({
          uuid: 'e-newer',
          progress: { ...makeExam({}).progress, status: 'EXTENDED', started_at: '2026-12-05T14:00:00Z' },
        }),
      ),
    ];
    expect(findActiveExamToResume(active)?.id).toBe('e-newer');
  });

  it('formats count labels, calm status copy, and action button labels', () => {
    expect(formatExamCountLabel(1, 1)).toBe('1 van 1 eindtoets');
    expect(formatExamCountLabel(2, 5)).toBe('2 van 5 eindtoetsen');

    expect(getExamStatusLabel('NOT_STARTED')).toBe('Nog niet gestart');
    expect(getExamStatusLabel('DOING')).toBe('Gestart');
    expect(getExamStatusLabel('EXTENDED')).toBe('Gestart');
    expect(getExamStatusLabel('FAILED')).toBe('Opnieuw proberen');
    expect(getExamStatusLabel('COMPLETED')).toBe('Behaald');

    expect(getExamStatusClassName('FAILED')).toContain('overview-card-status--failed');
    expect(getExamStatusClassName('COMPLETED')).toContain('overview-card-status--completed');
    expect(getExamStatusClassName('DOING')).toContain('overview-card-status--active');

    expect(getExamActionLabel('NOT_STARTED')).toBe('Start eindtoets');
    expect(getExamActionLabel('DOING')).toBe('Hervatten');
    expect(getExamActionLabel('FAILED')).toBe('Opnieuw maken');
    expect(getExamActionLabel('COMPLETED')).toBe('Bekijk resultaat');

    expect(isPrimaryExamAction('NOT_STARTED')).toBe(true);
    expect(isPrimaryExamAction('DOING')).toBe(true);
    expect(isPrimaryExamAction('FAILED')).toBe(true);
    expect(isPrimaryExamAction('COMPLETED')).toBe(false);

    expect(toDisplayExamItem(makeExam({ name: '' }), 'en').title).toBe('Untitled final exam');
    expect(formatExamCountLabel(1, 1, 'en')).toBe('1 of 1 final exam');
    expect(formatExamCountLabel(2, 5, 'en')).toBe('2 of 5 final exams');
    expect(getExamStatusLabel('NOT_STARTED', 'en')).toBe('Not started');
    expect(getExamStatusLabel('DOING', 'en')).toBe('In progress');
    expect(getExamStatusLabel('COMPLETED', 'en')).toBe('Passed');
    expect(getExamStatusLabel('FAILED', 'en')).toBe('Not passed yet');
    expect(getExamActionLabel('NOT_STARTED', 'en')).toBe('Start final exam');
    expect(getExamActionLabel('DOING', 'en')).toBe('Resume');
    expect(getExamActionLabel('FAILED', 'en')).toBe('Try again');
    expect(getExamActionLabel('COMPLETED', 'en')).toBe('View result');
  });

  it('computes practice case prerequisites for empty modules, partial progress, completion, and CMS preview', () => {
    expect(getPracticeCasePrerequisite([], false)).toEqual({
      totalPracticeCount: 0,
      completedPracticeCount: 0,
      remainingPracticeCount: 0,
      allPracticeCompleted: true,
      isUnlocked: true,
      isCmsBypass: false,
    });

    expect(getPracticeCasePrerequisite([makeExam({ uuid: 'exam-only' })], true)).toEqual({
      totalPracticeCount: 0,
      completedPracticeCount: 0,
      remainingPracticeCount: 0,
      allPracticeCompleted: true,
      isUnlocked: true,
      isCmsBypass: false,
    });

    const mixedItems: CourseCase[] = [
      makeExam({
        uuid: 'case-done',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'COMPLETED' },
      }),
      makeExam({
        uuid: 'case-doing',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'DOING' },
      }),
      makeExam({
        uuid: 'case-extended',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'EXTENDED' },
      }),
      makeExam({
        uuid: 'case-failed',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'FAILED' },
      }),
      makeExam({
        uuid: 'case-new',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'NOT_STARTED' },
      }),
      makeExam({ uuid: 'exam-1', type: 'TEST' }),
    ];

    expect(getPracticeCasePrerequisite(mixedItems, false)).toEqual({
      totalPracticeCount: 5,
      completedPracticeCount: 1,
      remainingPracticeCount: 4,
      allPracticeCompleted: false,
      isUnlocked: false,
      isCmsBypass: false,
    });

    expect(getPracticeCasePrerequisite(mixedItems, true)).toEqual({
      totalPracticeCount: 5,
      completedPracticeCount: 1,
      remainingPracticeCount: 4,
      allPracticeCompleted: false,
      isUnlocked: true,
      isCmsBypass: true,
    });

    const completedItems: CourseCase[] = [
      makeExam({
        uuid: 'case-1',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'COMPLETED' },
      }),
      makeExam({
        uuid: 'case-2',
        type: 'CASE',
        progress: { ...makeExam({}).progress, status: 'COMPLETED' },
      }),
      makeExam({ uuid: 'exam-1', type: 'TEST' }),
    ];

    expect(getPracticeCasePrerequisite(completedItems, false)).toEqual({
      totalPracticeCount: 2,
      completedPracticeCount: 2,
      remainingPracticeCount: 0,
      allPracticeCompleted: true,
      isUnlocked: true,
      isCmsBypass: false,
    });

    expect(getPracticeCasePrerequisite(completedItems, true)).toEqual({
      totalPracticeCount: 2,
      completedPracticeCount: 2,
      remainingPracticeCount: 0,
      allPracticeCompleted: true,
      isUnlocked: true,
      isCmsBypass: false,
    });
  });
});
