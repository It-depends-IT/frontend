import { render, screen, waitFor } from '@testing-library/react';
import { useCallback } from 'react';

import {
  deriveDetailLoadState,
  formatSectionError,
  useAsyncResource,
} from '../src/hooks/useAsyncResource';
import { ApiError } from '../src/services/apiClient';

const EMPTY_ITEMS: string[] = [];

function Harness({
  enabled,
  fetcher,
}: {
  enabled: boolean;
  fetcher: () => Promise<string[]>;
}) {
  const memoizedFetcher = useCallback(() => fetcher(), [fetcher]);
  const { data, isLoading, error } = useAsyncResource<string[]>(
    memoizedFetcher,
    EMPTY_ITEMS,
    enabled,
  );

  if (isLoading) {
    return <div data-testid="state">loading</div>;
  }
  if (error) {
    return <div data-testid="state">error</div>;
  }
  return <div data-testid="state">{data.length === 0 ? 'empty' : data.join(',')}</div>;
}

describe('useAsyncResource & detail load helpers', () => {
  it('immediately reports isLoading without flashing empty when enabled turns true', async () => {
    let resolveFetch: (items: string[]) => void = () => {};
    const fetcher = vi.fn(
      () =>
        new Promise<string[]>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const { rerender } = render(<Harness enabled={false} fetcher={fetcher} />);
    expect(screen.getByTestId('state')).toHaveTextContent('empty');
    expect(fetcher).not.toHaveBeenCalled();

    // Flipping enabled -> true must immediately render loading on the very first frame
    rerender(<Harness enabled={true} fetcher={fetcher} />);
    expect(screen.getByTestId('state')).toHaveTextContent('loading');
    expect(fetcher).toHaveBeenCalledTimes(1);

    resolveFetch(['Kraamzorg']);
    await waitFor(() => {
      expect(screen.getByTestId('state')).toHaveTextContent('Kraamzorg');
    });
  });

  it('derives detail load states and Dutch 403/fallback section errors cleanly', () => {
    expect(
      deriveDetailLoadState(undefined, { isLoading: false, error: null, data: null }),
    ).toBe('not_found');
    expect(
      deriveDetailLoadState('id-1', { isLoading: true, error: null, data: null }),
    ).toBe('loading');
    expect(
      deriveDetailLoadState('id-1', {
        isLoading: false,
        error: new ApiError(404, 'Not Found'),
        data: null,
      }),
    ).toBe('not_found');
    expect(
      deriveDetailLoadState('id-1', {
        isLoading: false,
        error: new ApiError(403, 'Forbidden'),
        data: null,
      }),
    ).toBe('forbidden');
    expect(
      deriveDetailLoadState('id-1', {
        isLoading: false,
        error: new ApiError(500, 'Boom'),
        data: null,
      }),
    ).toBe('error');
    expect(
      deriveDetailLoadState('id-1', { isLoading: false, error: null, data: { ok: true } }),
    ).toBe('ready');

    expect(formatSectionError(null, 'Geen rechten', 'Mislukt')).toBeNull();
    expect(formatSectionError(new ApiError(403, 'Forbidden'), 'Geen rechten', 'Mislukt')).toBe(
      'Geen rechten',
    );
    expect(formatSectionError(new ApiError(500, 'Boom'), 'Geen rechten', 'Mislukt')).toBe(
      'Mislukt',
    );
  });
});
