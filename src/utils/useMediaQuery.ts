import { useEffect, useState } from 'react';

const DESKTOP_MEDIA_QUERY = '(min-width: 900px)';

// Read a CSS media query safely, defaulting to desktop when matchMedia is unavailable (e.g. jsdom)
function getMatches(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia(query).matches;
}

// Subscribe to a CSS media query so only the active responsive layout mounts (spec 21)
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => getMatches(query));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQueryList = window.matchMedia(query);
    setMatches(mediaQueryList.matches);

    function handleChange(event: MediaQueryListEvent) {
      setMatches(event.matches);
    }

    mediaQueryList.addEventListener('change', handleChange);
    return () => {
      mediaQueryList.removeEventListener('change', handleChange);
    };
  }, [query]);

  return matches;
}

// Return true on desktop viewports (>= 900px) and false on mobile viewports (< 900px) (spec 21)
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_MEDIA_QUERY);
}
