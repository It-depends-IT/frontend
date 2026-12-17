import { CmsUserCaseProgressDto } from '../src/services/cmsUsersService';
import {
  formatDutchDate,
  formatRolePermissionsSummary,
  formatRoleTypeLabel,
} from '../src/utils/cmsFormatting';
import {
  filterCaseProgress,
  getCaseProgressLabel,
  mapUserCaseProgressToSummary,
  parseProgressFilterParam,
} from '../src/utils/cmsUsers';

describe('cmsFormatting & account progress utils', () => {
  it('formats ISO dates as dd-mm-yyyy and falls back to Datum onbekend', () => {
    expect(formatDutchDate('2026-04-09T10:15:00Z')).toBe('09-04-2026');
    expect(formatDutchDate(null)).toBe('Datum onbekend');
    expect(formatDutchDate('invalid-date')).toBe('Datum onbekend');
  });

  it('formats role types and custom permissions in literal Dutch', () => {
    expect(formatRoleTypeLabel('GENERAL_ADMIN')).toBe('Algemeen beheerder');
    expect(formatRoleTypeLabel('COMPANY_ADMIN')).toBe('Organisatiebeheerder');
    expect(formatRoleTypeLabel('CUSTOM')).toBe('Aangepaste rol');

    expect(formatRolePermissionsSummary({ type: 'GENERAL_ADMIN', permissions: null })).toEqual([
      'Volledige toegang tot alle organisaties',
    ]);
    expect(formatRolePermissionsSummary({ type: 'COMPANY_ADMIN', permissions: [] })).toEqual([
      'Volledige toegang tot deze organisatie',
    ]);
    expect(
      formatRolePermissionsSummary({
        type: 'CUSTOM',
        permissions: [
          { resource: 'MODULES', access: 'WRITE' },
          { resource: 'USERS', access: 'READ' },
        ],
      }),
    ).toEqual(['Modules (Bewerken)', 'Accounts (Alleen lezen)']);
  });

  it('strips current_question fields when mapping UserCaseProgress and filters all 5 statuses cleanly', () => {
    const rawEntries: CmsUserCaseProgressDto[] = [
      {
        user_uuid: 'u1',
        case_uuid: 'c1',
        status: 'DOING',
        started_at: '2026-03-01T08:00:00Z',
        completed_at: null,
        deadline: null,
        current_question_uuid: 'secret-question-uuid',
        current_question: { description: 'Geheim antwoord van verpleegkundige' },
        case: { uuid: 'c1', name: 'Actief bloedverlies na bevalling', category: 'INWERKEN' },
      },
      {
        user_uuid: 'u1',
        case_uuid: 'c2',
        status: 'EXTENDED',
        started_at: null,
        completed_at: null,
        deadline: '2026-05-01T08:00:00Z',
        case: { uuid: 'c2', name: 'Verlengde casus' },
      },
      {
        user_uuid: 'u1',
        case_uuid: 'c3',
        status: 'FAILED',
        started_at: null,
        completed_at: null,
        deadline: null,
        case: { uuid: 'c3', name: null },
      },
      {
        user_uuid: 'u1',
        case_uuid: 'c4',
        status: 'COMPLETED',
        started_at: '2026-02-01T08:00:00Z',
        completed_at: '2026-02-02T08:00:00Z',
        deadline: null,
        case: { uuid: 'c4', name: 'Observaties bij de pasgeborene' },
      },
      {
        user_uuid: 'u1',
        case_uuid: 'c5',
        status: 'NOT_STARTED',
        started_at: null,
        completed_at: null,
        deadline: null,
        case: { uuid: 'c5', name: 'Overdracht aan een collega' },
      },
    ];

    const mapped = rawEntries.map(mapUserCaseProgressToSummary);

    // Privacy check: current_question and current_question_uuid must not exist on mapped objects
    expect('current_question' in mapped[0]).toBe(false);
    expect('current_question_uuid' in mapped[0]).toBe(false);
    expect(mapped[0].categoryLabel).toBe('Inwerken');
    expect(mapped[2].caseTitle).toBe('Naamloze casus');

    expect(parseProgressFilterParam('gestart')).toBe('in_progress');
    expect(parseProgressFilterParam('niet-gestart')).toBe('not_started');
    expect(parseProgressFilterParam('afgerond')).toBe('completed');
    expect(parseProgressFilterParam(null)).toBe('all');

    expect(getCaseProgressLabel('EXTENDED')).toBe('Verlengd');
    expect(getCaseProgressLabel('FAILED')).toBe('Opnieuw proberen');

    // Gestart filter groups DOING, EXTENDED, and FAILED
    expect(filterCaseProgress(mapped, 'in_progress').map((i) => i.caseUuid)).toEqual([
      'c1',
      'c2',
      'c3',
    ]);
    expect(filterCaseProgress(mapped, 'completed').map((i) => i.caseUuid)).toEqual(['c4']);
    expect(filterCaseProgress(mapped, 'not_started').map((i) => i.caseUuid)).toEqual(['c5']);
  });
});
