import { ApiError } from '../src/services/apiClient';
import {
  clearCourseClientState,
  getCurrentQuestion,
  getModule,
  getModuleCase,
  listCaseTerms,
  listModuleCases,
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

  it('clears only course client state keys from localStorage on sign-out cleanup', () => {
    window.localStorage.setItem('umcg_last_opened_case_mod-1', 'case-1');
    window.localStorage.setItem('unrelated_preference', 'keep-me');

    clearCourseClientState();

    expect(window.localStorage.getItem('umcg_last_opened_case_mod-1')).toBeNull();
    expect(window.localStorage.getItem('unrelated_preference')).toBe('keep-me');
    window.localStorage.removeItem('unrelated_preference');
  });
});
