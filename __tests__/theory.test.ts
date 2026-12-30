import { CourseTheory } from '../src/services/coursesService';
import {
  filterTheories,
  formatTheoryCountLabel,
  getTheoryNeighbors,
  normalizeEstimatedStudyTime,
  sortTheories,
  toDisplayTheoryItem,
} from '../src/utils/theory';

function makeTheory(overrides: Partial<CourseTheory>): CourseTheory {
  return {
    uuid: 't-1',
    module_uuid: 'mod-1',
    name: 'Basiscontroles',
    description: '<p>Meet <strong>temperatuur</strong> en pols.</p>',
    estimated_study_time: 10,
    sort_index: 0,
    status: 'PUBLISHED',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

describe('theory utils', () => {
  it('sorts theories by sort_index without mutating the source array', () => {
    const items = [
      makeTheory({ uuid: 't-3', sort_index: 2 }),
      makeTheory({ uuid: 't-1', sort_index: 0 }),
      makeTheory({ uuid: 't-2', sort_index: 1 }),
    ];

    const sorted = sortTheories(items);

    expect(sorted.map((item) => item.uuid)).toEqual(['t-1', 't-2', 't-3']);
    expect(items.map((item) => item.uuid)).toEqual(['t-3', 't-1', 't-2']);
  });

  it('converts theories to display items with plain text and fallbacks', () => {
    const display = toDisplayTheoryItem(
      makeTheory({
        uuid: 't-empty',
        name: '   ',
        description: '<h2>Uitleg</h2><p>Let goed op <strong>bloedverlies</strong>.</p>',
        estimated_study_time: 0,
      }),
    );

    expect(display.title).toBe('Naamloze theorie');
    expect(display.descriptionPreview).toBe('Uitleg Let goed op bloedverlies.');
    expect(display.estimatedStudyTime).toBeNull();
    expect(normalizeEstimatedStudyTime(15)).toBe(15);
    expect(normalizeEstimatedStudyTime(-5)).toBeNull();
  });

  it('filters by title and plain-text description and formats Dutch counts', () => {
    const items = [
      toDisplayTheoryItem(
        makeTheory({ uuid: 't-1', name: 'Vitale controles', description: '<p>Meet de pols.</p>' }),
      ),
      toDisplayTheoryItem(
        makeTheory({
          uuid: 't-2',
          name: 'Voeding',
          description: '<p>Aanleggen van de pasgeborene.</p>',
        }),
      ),
    ];

    expect(filterTheories(items, '  ').map((item) => item.id)).toEqual(['t-1', 't-2']);
    expect(filterTheories(items, 'vitale').map((item) => item.id)).toEqual(['t-1']);
    expect(filterTheories(items, 'pasgeborene').map((item) => item.id)).toEqual(['t-2']);
    expect(filterTheories(items, 'onbekend')).toEqual([]);

    expect(formatTheoryCountLabel(1, 1)).toBe('1 van 1 onderwerp');
    expect(formatTheoryCountLabel(6, 7)).toBe('6 van 7 onderwerpen');
    expect(formatTheoryCountLabel(0, 0)).toBe('0 van 0 onderwerpen');
    expect(formatTheoryCountLabel(1, 1, 'en')).toBe('1 of 1 topic');
    expect(formatTheoryCountLabel(6, 7, 'en')).toBe('6 of 7 topics');
    expect(formatTheoryCountLabel(0, 0, 'en')).toBe('0 of 0 topics');
    expect(toDisplayTheoryItem(makeTheory({ name: '   ' }), 'en').title).toBe('Untitled theory');
  });

  it('resolves previous and next neighbors safely', () => {
    const items = [
      makeTheory({ uuid: 't-1', sort_index: 0 }),
      makeTheory({ uuid: 't-2', sort_index: 1 }),
      makeTheory({ uuid: 't-3', sort_index: 2 }),
    ];

    expect(getTheoryNeighbors(items, 't-1')).toEqual({
      currentIndex: 0,
      totalCount: 3,
      previous: null,
      next: items[1],
    });
    expect(getTheoryNeighbors(items, 't-2')).toEqual({
      currentIndex: 1,
      totalCount: 3,
      previous: items[0],
      next: items[2],
    });
    expect(getTheoryNeighbors(items, 't-3')).toEqual({
      currentIndex: 2,
      totalCount: 3,
      previous: items[1],
      next: null,
    });
    expect(getTheoryNeighbors(items, 'missing')).toEqual({
      currentIndex: -1,
      totalCount: 3,
      previous: null,
      next: null,
    });
  });
});
