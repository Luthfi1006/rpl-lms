/**
 * hooks/useMediaQuery.ts
 *
 * Hook breakpoint berbasis `matchMedia` (Fase 6 — audit responsif 375/768/1440).
 * Dipakai untuk memilih tabel vs kartu di layar sempit tanpa menggandakan
 * markup di DOM (konten hanya dirender sekali, sesuai viewport).
 */

import { useEffect, useState } from 'react';

/** Breakpoint "compact": ponsel & tablet portrait (< 768px). */
export const COMPACT_QUERY = '(max-width: 767px)';

export function useMediaQuery(query: string): boolean {
  const getMatches = (): boolean => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(query).matches;
  };

  const [matches, setMatches] = useState<boolean>(getMatches);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mql = window.matchMedia(query);
    const handleChange = (event: MediaQueryListEvent) => setMatches(event.matches);

    setMatches(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
}

/** True bila viewport < 768px (tabel dirender sebagai kartu). */
export function useCompactView(): boolean {
  return useMediaQuery(COMPACT_QUERY);
}
