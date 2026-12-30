import { CourseModule } from '../src/services/coursesService';
import {
  MODULES_PER_PAGE,
  filterModules,
  formatModuleCountLabel,
  toDisplayModuleItem,
} from '../src/utils/modules';

function createModule(overrides: Partial<CourseModule> = {}): CourseModule {
  return {
    uuid: 'mod-1',
    department_uuid: 'dep-1',
    title: 'Inwerken kraamafdeling',
    description: '<p>Eerste alinea.</p><p>Tweede alinea.</p>',
    estimated_study_time: 30,
    certificate_enabled: true,
    ...overrides,
  };
}

describe('modules utils', () => {
  it('uses 6 modules per page', () => {
    expect(MODULES_PER_PAGE).toBe(6);
  });

  it('converts a course module into a display item with safe fallbacks', () => {
    expect(toDisplayModuleItem(createModule({ title: '  Kraamzorg  ' }), 0)).toEqual({
      id: 'mod-1',
      title: 'Kraamzorg',
      descriptionPreview: 'Eerste alinea. Tweede alinea.',
      estimatedStudyTime: 30,
      certificateEnabled: true,
    });

    expect(
      toDisplayModuleItem(
        createModule({
          uuid: 'mod-2',
          title: '   ',
          description: null,
          estimated_study_time: 0,
          certificate_enabled: false,
        }),
        1,
      ),
    ).toEqual({
      id: 'mod-2',
      title: 'Module 2',
      descriptionPreview: '',
      estimatedStudyTime: null,
      certificateEnabled: false,
    });

    expect(
      toDisplayModuleItem(
        createModule({
          title: null,
          estimated_study_time: -10,
        }),
        2,
      ),
    ).toMatchObject({
      title: 'Module 3',
      estimatedStudyTime: null,
    });
  });

  it('filters modules by title and plain-text description preview', () => {
    const items = [
      toDisplayModuleItem(
        createModule({
          uuid: 'mod-1',
          title: 'Inwerken kraamafdeling',
          description: '<p>Basiskennis voor <strong>nieuwe</strong> collega.</p>',
        }),
        0,
      ),
      toDisplayModuleItem(
        createModule({
          uuid: 'mod-2',
          title: 'Acute zorg',
          description: '<p>Snel handelen bij complicaties.</p>',
        }),
        1,
      ),
    ];

    expect(filterModules(items, '   ')).toHaveLength(2);
    expect(filterModules(items, 'ACUTE').map((item) => item.id)).toEqual(['mod-2']);
    expect(filterModules(items, 'nieuwe collega').map((item) => item.id)).toEqual(['mod-1']);
    expect(filterModules(items, 'onbekend')).toEqual([]);
  });

  it('formats singular and plural module counts in Dutch and English', () => {
    expect(formatModuleCountLabel(0, 0)).toBe('0 van 0 modules');
    expect(formatModuleCountLabel(1, 1)).toBe('1 van 1 module');
    expect(formatModuleCountLabel(6, 8)).toBe('6 van 8 modules');
    expect(formatModuleCountLabel(0, 0, 'en')).toBe('0 of 0 modules');
    expect(formatModuleCountLabel(1, 1, 'en')).toBe('1 of 1 module');
    expect(formatModuleCountLabel(6, 8, 'en')).toBe('6 of 8 modules');
  });
});
