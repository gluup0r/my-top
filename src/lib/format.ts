import type { MediaType } from './types';

export type PosterSize = 'w92' | 'w185' | 'w342' | 'w500' | 'w780';

export function posterUrl(path: string | null | undefined, size: PosterSize = 'w342'): string | null {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

/** Українська множина: plural(5, ['фільм', 'фільми', 'фільмів']) → 'фільмів' */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} хв`;
  return m ? `${h} год ${m} хв` : `${h} год`;
}

export function formatVote(vote: number): string {
  return vote > 0 ? vote.toFixed(1) : '—';
}

const STATUS_UK: Record<string, string> = {
  Released: 'Вийшов',
  'Post Production': 'Постпродакшн',
  'In Production': 'У виробництві',
  Planned: 'Заплановано',
  Rumored: 'Анонсовано',
  Canceled: 'Скасовано',
  'Returning Series': 'Триває',
  Ended: 'Завершено',
  Pilot: 'Пілот',
};

export function translateStatus(status: string | null): string | null {
  if (!status) return null;
  return STATUS_UK[status] ?? status;
}

export const RATING_MIN = 1;
export const RATING_MAX = 10;

/** Округлює до 0.1 і обмежує діапазоном 1.0–10.0 */
export function clampRating(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, rounded));
}

/** 9.9 → «9.9», 10 → «10» */
export function formatRating(value: number): string {
  return value === 10 ? '10' : value.toFixed(1);
}

export function ratingLabel(value: number): string {
  if (value < 3) return 'Жахливо';
  if (value < 5) return 'Слабко';
  if (value < 6.5) return 'Нормально';
  if (value < 8) return 'Добре';
  if (value < 9) return 'Дуже добре';
  if (value < 9.7) return 'Чудово';
  return 'Шедевр';
}

interface MediaLabels {
  emoji: string;
  tab: string;
  shareTitle: string;
  forms: readonly [string, string, string];
  add: string;
  addFirst: string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyText: string;
}

export const MEDIA_LABELS: Record<MediaType, MediaLabels> = {
  movie: {
    emoji: '🎬',
    tab: 'Топ фільмів',
    shareTitle: 'Мій топ фільмів',
    forms: ['фільм', 'фільми', 'фільмів'],
    add: 'Додати фільм',
    addFirst: 'Додати перший фільм',
    searchPlaceholder: 'Назва фільму…',
    emptyTitle: 'Топ фільмів порожній',
    emptyText: 'Знайдіть улюблені фільми в базі TMDB і розставте їх за місцями.',
  },
  tv: {
    emoji: '📺',
    tab: 'Топ серіалів',
    shareTitle: 'Мій топ серіалів',
    forms: ['серіал', 'серіали', 'серіалів'],
    add: 'Додати серіал',
    addFirst: 'Додати перший серіал',
    searchPlaceholder: 'Назва серіалу…',
    emptyTitle: 'Топ серіалів порожній',
    emptyText: 'Знайдіть улюблені серіали в базі TMDB і розставте їх за місцями.',
  },
};

export function countLabel(type: MediaType, n: number): string {
  return `${n} ${plural(n, MEDIA_LABELS[type].forms)}`;
}

/** «2014-11-05» → «5 листопада 2014» */
export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

/** «2025-03-12» → «12.03.2025» */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

/** 165000000 → «$165 млн» */
export function formatMoney(value: number | null): string | null {
  if (!value) return null;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(value >= 1e10 ? 0 : 1).replace('.', ',')} млрд`;
  if (value >= 1e6) return `$${Math.round(value / 1e6)} млн`;
  return `$${Math.round(value / 1e3)} тис.`;
}

export function yearsBetween(fromIso: string, toIso?: string | null): number | null {
  const from = new Date(fromIso);
  const to = toIso ? new Date(toIso) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  let years = to.getFullYear() - from.getFullYear();
  const m = to.getMonth() - from.getMonth();
  if (m < 0 || (m === 0 && to.getDate() < from.getDate())) years--;
  return years;
}

export function profileUrl(path: string | null | undefined, size: 'w185' | 'h632' = 'w185'): string | null {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

export function backdropUrl(path: string | null | undefined, size: 'w300' | 'w780' | 'w1280' = 'w780'): string | null {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}
