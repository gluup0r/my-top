import type { RankedItem } from './types';

export interface ListFilters {
  query: string;
  genreIds: number[];
  /** 1990 → 1990–1999 */
  decade: number | null;
  minRating: number | null;
  mediaType: 'movie' | 'tv' | null;
}

export const EMPTY_FILTERS: ListFilters = { query: '', genreIds: [], decade: null, minRating: null, mediaType: null };

export function activeFilterCount(f: ListFilters): number {
  return (
    (f.query.trim() ? 1 : 0) +
    (f.genreIds.length ? 1 : 0) +
    (f.decade !== null ? 1 : 0) +
    (f.minRating !== null ? 1 : 0) +
    (f.mediaType !== null ? 1 : 0)
  );
}

export interface RankedEntry {
  item: RankedItem;
  /** Справжнє місце в топі (не змінюється під час фільтрації) */
  rank: number;
}

export function applyFilters(items: RankedItem[], f: ListFilters): RankedEntry[] {
  const q = f.query.trim().toLowerCase();
  return items
    .map((item, i) => ({ item, rank: i + 1 }))
    .filter(({ item }) => {
      if (q && !item.title.toLowerCase().includes(q) && !item.originalTitle.toLowerCase().includes(q)) return false;
      if (f.genreIds.length && !f.genreIds.some((g) => item.genreIds.includes(g))) return false;
      if (f.mediaType && item.mediaType !== f.mediaType) return false;
      if (f.decade !== null) {
        const y = Number(item.year);
        if (!y || y < f.decade || y >= f.decade + 10) return false;
      }
      if (f.minRating !== null && (item.userRating === null || item.userRating < f.minRating)) return false;
      return true;
    });
}
