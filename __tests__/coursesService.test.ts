import { ApiError } from '../src/services/apiClient';
import {
  clearCourseClientState,
  getCurrentQuestion,
  getModule,
  getModuleCase,
  getModuleTheory,
  listCaseTerms,
  listModuleCases,
  listModuleTheories,
  listModules,
  mapCoursesError,
  resetCase,
  startCase,
  submitQuestionAnswer,
} from '../src/services/coursesService';

const fetchMock = vi.fn();

describe('coursesService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mockJsonResponse(body: unknown, status = 200) {
    fetchMock.mockResolvedValueOnce({
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(body),
    });
  }

  it('fetches modules, cases, terms, and starts/resets/submits questions with cookie credentials', async () => {
    mockJsonResponse([{ uuid: 'm1', title: 'Inwerken kraamafdeling' }]);
    const modules = await listModules();
    expect(modules).toHaveLength(1);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules$/),
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
      }),
    );

    mockJsonResponse({ uuid: 'm1', title: 'Inwerken kraamafdeling' });
    await getModule('m1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse([]);
    await listModuleCases('m1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse({ uuid: 'c1', name: 'Haemorrhagia postpartum' });
    await getModuleCase('m1', 'c1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse([]);
    await listCaseTerms('m1', 'c1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/terms$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse({ status: 'DOING' });
    await startCase('m1', 'c1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/start$/),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );

    mockJsonResponse({ status: 'DOING' });
    await resetCase('m1', 'c1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/reset$/),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );

    mockJsonResponse({ uuid: 'q1', options: [] });
    await getCurrentQuestion('m1', 'c1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/questions\/current$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse({ progress: { status: 'COMPLETED' }, correct: true });
    await submitQuestionAnswer('m1', 'c1', 'q1', 'opt-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/questions\/q1\/submit$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ option_uuid: 'opt-1' }),
      }),
    );

    mockJsonResponse({
      uuid: 'q-multi',
      case_uuid: 'c1',
      description: 'Kies alle juiste acties.',
      type: 'MULTIPLE_ANSWER',
      image: {
        uuid: 'img-q',
        filename: 'monitor.png',
        mimetype: 'image/png',
        url: 'https://cdn.example.nl/monitor.png',
      },
      options: [
        {
          uuid: 'opt-1',
          text: 'Actie 1',
          image: {
            uuid: 'img-o',
            filename: 'actie.png',
            mimetype: 'image/png',
            url: '/api/courses/assets/img-o',
          },
        },
      ],
    });
    const multiQuestion = await getCurrentQuestion('m1', 'c1');
    expect(multiQuestion.type).toBe('MULTIPLE_ANSWER');
    expect(multiQuestion.image?.url).toBe('https://cdn.example.nl/monitor.png');
    expect(multiQuestion.options[0].image?.url).toBe('/api/courses/assets/img-o');

    mockJsonResponse({ progress: { status: 'COMPLETED' }, correct: true });
    await submitQuestionAnswer('m1', 'c1', 'q-multi', ['opt-1', 'opt-2']);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/cases\/c1\/questions\/q-multi\/submit$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ option_uuids: ['opt-1', 'opt-2'] }),
      }),
    );
  });

  it('normalizes null modules and fetches module theories and theory detail with cookie credentials', async () => {
    mockJsonResponse(null);
    const emptyModules = await listModules();
    expect(emptyModules).toEqual([]);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse([
      {
        uuid: 't-1',
        module_uuid: 'm1',
        name: 'Vitale controles',
        description: '<p>Meet pols en bloeddruk.</p>',
        estimated_study_time: 10,
        sort_index: 0,
        status: 'PUBLISHED',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
    ]);
    const theories = await listModuleTheories('m1');
    expect(theories).toHaveLength(1);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/theory$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    mockJsonResponse(null);
    const emptyTheories = await listModuleTheories('m1');
    expect(emptyTheories).toEqual([]);

    mockJsonResponse({
      uuid: 't-1',
      module_uuid: 'm1',
      name: 'Vitale controles',
      description: '<p>Meet pols en bloeddruk.</p>',
      estimated_study_time: 10,
      sort_index: 0,
      status: 'PUBLISHED',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
    });
    const detail = await getModuleTheory('m1', 't-1');
    expect(detail.uuid).toBe('t-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/courses\/modules\/m1\/theory\/t-1$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('maps API errors to clear Dutch messages', () => {
    expect(mapCoursesError(new ApiError(401, 'Unauthorized'))).toContain('sessie is verlopen');
    expect(mapCoursesError(new ApiError(403, 'Forbidden'))).toContain('geen toegang');
    expect(mapCoursesError(new ApiError(404, 'Not found'))).toContain('niet worden gevonden');
    expect(mapCoursesError(new ApiError(409, 'Conflict'))).toContain('niet worden uitgevoerd');
    expect(mapCoursesError(new ApiError(0, 'Kan geen verbinding maken met de server.'))).toBe(
      'Kan geen verbinding maken met de server.',
    );
  });

  it('maps API errors to clear English messages when language is en', () => {
    expect(mapCoursesError(new ApiError(401, 'Unauthorized'), 'en')).toBe(
      'Your session has expired. Please sign in again.',
    );
    expect(mapCoursesError(new ApiError(403, 'Forbidden'), 'en')).toBe(
      'You do not have access to this module or case.',
    );
    expect(mapCoursesError(new ApiError(404, 'Not found'), 'en')).toBe(
      'This module or case could not be found.',
    );
    expect(mapCoursesError(new ApiError(409, 'Conflict'), 'en')).toBe(
      'This step cannot be completed right now. Refresh the page and try again.',
    );
    expect(mapCoursesError(new ApiError(0, 'Kan geen verbinding maken met de server.'), 'en')).toBe(
      'Cannot connect to the server.',
    );
    expect(mapCoursesError(new Error('boom'), 'en')).toBe(
      'An unknown error occurred. Please try again.',
    );
  });

  it('clears only course client state keys from localStorage on sign-out cleanup', () => {
    window.localStorage.setItem('umcg_last_opened_case_mod-1', 'case-1');
    window.localStorage.setItem('unrelated_preference', 'keep-me');

    clearCourseClientState();

    expect(window.localStorage.getItem('umcg_last_opened_case_mod-1')).toBeNull();
    expect(window.localStorage.getItem('unrelated_preference')).toBe('keep-me');
    window.localStorage.removeItem('unrelated_preference');
  });
});
