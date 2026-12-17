import {
  createTurnstileController,
  DEFAULT_TURNSTILE_SITE_KEY,
  getTurnstileSiteKey,
  loadTurnstileScript,
  resetTurnstileScriptLoader,
  TURNSTILE_SCRIPT_SRC,
  TurnstileApi,
  TurnstileError,
  TurnstileRenderOptions,
} from '../src/services/turnstile';

describe('turnstile', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetTurnstileScriptLoader();
    delete window.turnstile;
    document.head.querySelectorAll(`script[src="${TURNSTILE_SCRIPT_SRC}"]`).forEach((el) => {
      el.remove();
    });
  });

  it('reads VITE_TURNSTILE_SITE_KEY and falls back to the Cloudflare test key', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '  0x4AAA-custom-key  ');
    expect(getTurnstileSiteKey()).toBe('0x4AAA-custom-key');

    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    expect(getTurnstileSiteKey()).toBe(DEFAULT_TURNSTILE_SITE_KEY);
  });

  it('loads the Turnstile script tag and resolves when the onload callback fires', async () => {
    const fakeApi: TurnstileApi = {
      render: vi.fn(() => 'widget-1'),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const loadPromise = loadTurnstileScript();
    const script = document.head.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );
    expect(script).not.toBeNull();

    window.turnstile = fakeApi;
    window.__umcgTurnstileOnLoad?.();

    await expect(loadPromise).resolves.toBe(fakeApi);
    expect(window.__umcgTurnstileOnLoad).toBeUndefined();
  });

  it('keeps onload callback available after script load until Cloudflare invokes it', async () => {
    const fakeApi: TurnstileApi = {
      render: vi.fn(() => 'widget-1'),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const loadPromise = loadTurnstileScript();
    const script = document.head.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );
    expect(script).not.toBeNull();

    window.turnstile = fakeApi;
    script?.dispatchEvent(new Event('load'));

    await expect(loadPromise).resolves.toBe(fakeApi);
    expect(typeof window.__umcgTurnstileOnLoad).toBe('function');

    window.__umcgTurnstileOnLoad?.();
    expect(window.__umcgTurnstileOnLoad).toBeUndefined();
  });

  it('renders on first token request, resets on subsequent requests, and cleans up on dispose', async () => {
    let activeOptions: TurnstileRenderOptions | undefined;
    let callCount = 0;

    const fakeApi: TurnstileApi = {
      ready: (cb) => cb(),
      render: vi.fn((_container, opts) => {
        activeOptions = opts;
        return 'widget-1';
      }),
      execute: vi.fn(() => {
        callCount += 1;
        activeOptions?.callback?.(`token-${callCount}`);
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    window.turnstile = fakeApi;

    const container = document.createElement('div');
    const controller = createTurnstileController(container, { siteKey: 'test-site-key' });

    const firstToken = await controller.requestToken();
    const secondToken = await controller.requestToken();

    expect(firstToken).toBe('token-1');
    expect(secondToken).toBe('token-2');
    expect(fakeApi.render).toHaveBeenCalledTimes(1);
    expect(fakeApi.render).toHaveBeenCalledWith(
      container,
      expect.objectContaining({
        sitekey: 'test-site-key',
        execution: 'execute',
        appearance: 'interaction-only',
        language: 'nl',
      }),
    );
    expect(fakeApi.reset).toHaveBeenCalledTimes(1);
    expect(fakeApi.reset).toHaveBeenCalledWith('widget-1');
    expect(fakeApi.execute).toHaveBeenCalledTimes(2);

    controller.dispose();
    expect(fakeApi.remove).toHaveBeenCalledWith('widget-1');
  });

  it('rejects with TurnstileError when error-callback fires or challenge times out', async () => {
    let activeOptions: TurnstileRenderOptions | undefined;

    window.turnstile = {
      ready: (cb) => cb(),
      render: vi.fn((_container, opts) => {
        activeOptions = opts;
        return 'widget-err';
      }),
      execute: vi.fn(() => {
        activeOptions?.['error-callback']?.('600010');
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const controller = createTurnstileController(document.createElement('div'));
    await expect(controller.requestToken()).rejects.toBeInstanceOf(TurnstileError);

    vi.useFakeTimers();
    window.turnstile = {
      ready: (cb) => cb(),
      render: vi.fn(() => 'widget-timeout'),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    };

    const timeoutController = createTurnstileController(document.createElement('div'), {
      timeoutMs: 1000,
    });
    const pending = timeoutController.requestToken();
    const assertion = expect(pending).rejects.toThrow(
      'De beveiligingscontrole duurde te lang. Probeer het opnieuw.',
    );
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });
});
