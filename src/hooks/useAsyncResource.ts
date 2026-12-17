import { useCallback, useEffect, useRef, useState } from 'react';

import { isForbiddenError, isNotFoundError } from '../services/moduleService';

export type AsyncResourceState<T> = {
  data: T;
  isLoading: boolean;
  error: unknown;
  retry: () => void;
};

export type DetailLoadState = 'loading' | 'ready' | 'not_found' | 'forbidden' | 'error';

type RequestState<T> = {
  data: T;
  error: unknown;
  settledFetcher: (() => Promise<T>) | null;
  settledRetryTick: number;
};

// Manage a race-safe async fetch with zero-flicker loading when enabled or fetcher changes
export function useAsyncResource<T>(
  fetcher: () => Promise<T>,
  initialData: T,
  enabled = true,
): AsyncResourceState<T> {
  const initialDataRef = useRef(initialData);
  const [retryTick, setRetryTick] = useState(0);
  const [state, setState] = useState<RequestState<T>>({
    data: initialData,
    error: null,
    settledFetcher: null,
    settledRetryTick: -1,
  });

  const retry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setState((prev) =>
        prev.settledFetcher === null
          ? prev
          : {
              data: initialDataRef.current,
              error: null,
              settledFetcher: null,
              settledRetryTick: -1,
            },
      );
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const result = await fetcher();
        if (!cancelled) {
          setState({
            data: result,
            error: null,
            settledFetcher: fetcher,
            settledRetryTick: retryTick,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            data: initialDataRef.current,
            error: err,
            settledFetcher: fetcher,
            settledRetryTick: retryTick,
          });
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, fetcher, retryTick]);

  // Derive loading synchronously so enabling or changing fetcher never flashes empty/stale data
  const isSettled =
    enabled && state.settledFetcher === fetcher && state.settledRetryTick === retryTick;

  return {
    data: isSettled ? state.data : initialData,
    isLoading: enabled && !isSettled,
    error: isSettled ? state.error : null,
    retry,
  };
}

// Map a detail screen resource into its 5 UI load states using flat early returns
export function deriveDetailLoadState<T>(
  id: string | undefined,
  resource: Pick<AsyncResourceState<T | null>, 'isLoading' | 'error' | 'data'>,
): DetailLoadState {
  if (!id) {
    return 'not_found';
  }
  if (resource.isLoading) {
    return 'loading';
  }
  if (resource.error) {
    if (isNotFoundError(resource.error)) {
      return 'not_found';
    }
    if (isForbiddenError(resource.error)) {
      return 'forbidden';
    }
    return 'error';
  }
  return resource.data ? 'ready' : 'error';
}

// Convert an unknown section fetch error into a literal Dutch 403 or fallback message
export function formatSectionError(
  err: unknown,
  forbiddenText: string,
  fallbackText: string,
): string | null {
  if (!err) {
    return null;
  }
  return isForbiddenError(err) ? forbiddenText : fallbackText;
}
