export type TurnstileRenderOptions = {
  sitekey: string;
  execution?: 'render' | 'execute';
  appearance?: 'always' | 'execute' | 'interaction-only';
  language?: string;
  size?: 'normal' | 'compact' | 'flexible';
  callback?: (token: string) => void;
  'error-callback'?: (errorCode?: string | number) => boolean | void;
  'expired-callback'?: () => void;
  'timeout-callback'?: () => void;
};

export type TurnstileApi = {
  ready?: (callback: () => void) => void;
  render: (container: HTMLElement | string, options: TurnstileRenderOptions) => string;
  execute: (widgetId?: string) => void;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __umcgTurnstileOnLoad?: () => void;
  }
}

export class TurnstileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TurnstileError';
  }
}

export const DEFAULT_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
export const TURNSTILE_ONLOAD_CALLBACK = '__umcgTurnstileOnLoad';
export const TURNSTILE_SCRIPT_SRC =
  `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${TURNSTILE_ONLOAD_CALLBACK}`;

const DEFAULT_TIMEOUT_MS = 30000;

let scriptLoadPromise: Promise<TurnstileApi> | null = null;

export function getTurnstileSiteKey(): string {
  const configured = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }
  return DEFAULT_TURNSTILE_SITE_KEY;
}

export function resetTurnstileScriptLoader(): void {
  scriptLoadPromise = null;
  if (typeof window !== 'undefined') {
    delete window.__umcgTurnstileOnLoad;
  }
}

export function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window !== 'undefined' && window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (typeof document === 'undefined') {
    return Promise.reject(
      new TurnstileError(
        'De beveiligingscontrole kan niet worden geladen. Ververs de pagina en probeer het opnieuw.',
      ),
    );
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<TurnstileApi>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      if (typeof window !== 'undefined') {
        delete window.__umcgTurnstileOnLoad;
      }
    };

    const succeed = (shouldCleanup: boolean) => {
      if (settled) {
        return;
      }
      if (window.turnstile) {
        settled = true;
        if (shouldCleanup) {
          cleanup();
        } else {
          window.__umcgTurnstileOnLoad = cleanup;
        }
        resolve(window.turnstile);
      }
    };

    const fail = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      scriptLoadPromise = null;
      reject(
        new TurnstileError(
          'De beveiligingscontrole kan niet worden geladen. Ververs de pagina en probeer het opnieuw.',
        ),
      );
    };

    window.__umcgTurnstileOnLoad = () => succeed(true);

    const handleLoad = () => {
      if (window.turnstile) {
        succeed(false);
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );

    if (existing) {
      existing.addEventListener('load', handleLoad, { once: true });
      existing.addEventListener('error', fail, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', fail, { once: true });
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export type TurnstileController = {
  requestToken: () => Promise<string>;
  dispose: () => void;
};

type PendingRequest = {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export function createTurnstileController(
  container: HTMLElement,
  options?: { siteKey?: string; timeoutMs?: number },
): TurnstileController {
  const siteKey = options?.siteKey?.trim() || getTurnstileSiteKey();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let widgetId: string | null = null;
  let pending: PendingRequest | null = null;
  let disposed = false;
  let queue: Promise<unknown> = Promise.resolve();

  function settleSuccess(token: string) {
    if (!pending) {
      return;
    }
    const current = pending;
    pending = null;
    clearTimeout(current.timer);
    current.resolve(token);
  }

  function settleError(message: string) {
    if (!pending) {
      return;
    }
    const current = pending;
    pending = null;
    clearTimeout(current.timer);
    current.reject(new TurnstileError(message));
  }

  function executeSingleRequest(): Promise<string> {
    if (disposed) {
      return Promise.reject(
        new TurnstileError('De beveiligingscontrole is niet meer actief. Probeer het opnieuw.'),
      );
    }

    return loadTurnstileScript().then(
      (turnstile) =>
        new Promise<string>((resolve, reject) => {
          if (disposed) {
            reject(
              new TurnstileError(
                'De beveiligingscontrole is niet meer actief. Probeer het opnieuw.',
              ),
            );
            return;
          }

          const timer = setTimeout(() => {
            settleError('De beveiligingscontrole duurde te lang. Probeer het opnieuw.');
          }, timeoutMs);

          pending = { resolve, reject, timer };

          try {
            if (widgetId === null) {
              widgetId = turnstile.render(container, {
                sitekey: siteKey,
                execution: 'execute',
                appearance: 'interaction-only',
                language: 'nl',
                size: 'flexible',
                callback: (token) => {
                  settleSuccess(token);
                },
                'error-callback': () => {
                  settleError(
                    'De beveiligingscontrole is mislukt. Ververs de pagina en probeer het opnieuw.',
                  );
                  return true;
                },
                'expired-callback': () => {
                  settleError('De beveiligingscontrole is verlopen. Probeer het opnieuw.');
                },
                'timeout-callback': () => {
                  settleError('De beveiligingscontrole duurde te lang. Probeer het opnieuw.');
                },
              });
            } else {
              turnstile.reset(widgetId);
            }
            turnstile.execute(widgetId);
          } catch {
            settleError(
              'De beveiligingscontrole is mislukt. Ververs de pagina en probeer het opnieuw.',
            );
          }
        }),
    );
  }

  function requestToken(): Promise<string> {
    const next = queue.then(() => executeSingleRequest());
    queue = next.catch(() => undefined);
    return next;
  }

  function dispose(): void {
    disposed = true;
    settleError('De beveiligingscontrole is geannuleerd.');
    if (widgetId !== null && typeof window !== 'undefined' && window.turnstile) {
      try {
        window.turnstile.remove(widgetId);
      } catch {
        widgetId = null;
      }
      widgetId = null;
    }
  }

  return { requestToken, dispose };
}
