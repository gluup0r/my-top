import type { MediaType } from './types';

/** Мінімальний CSV-парсер з підтримкою лапок, ком і переносів рядків усередині полів */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows.filter((r) => r.some((v) => v.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

export type ImportFormat = 'imdb' | 'letterboxd';

export interface ImportCandidate {
  name: string;
  year: string | null;
  /** 1.0–10.0 або null */
  rating: number | null;
  watchDate: string | null;
  imdbId: string | null;
  /** Відомо для IMDb, для Letterboxd завжди фільм */
  mediaType: MediaType;
}

export function detectFormat(rows: Record<string, string>[]): ImportFormat | null {
  const keys = Object.keys(rows[0] ?? {});
  if (keys.includes('Const') && keys.some((k) => k === 'Your Rating' || k === 'Title')) return 'imdb';
  if (keys.includes('Letterboxd URI') && keys.includes('Name')) return 'letterboxd';
  return null;
}

const toIsoDate = (value: string | undefined): string | null => {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};

const IMDB_TV_TYPES = new Set(['tvSeries', 'tvMiniSeries', 'TV Series', 'TV Mini Series']);
const IMDB_MOVIE_TYPES = new Set(['movie', 'tvMovie', 'video', 'short', 'Movie', 'TV Movie', 'Video', 'Short']);

export function toCandidates(rows: Record<string, string>[], format: ImportFormat): ImportCandidate[] {
  const result: ImportCandidate[] = [];
  for (const r of rows) {
    if (format === 'imdb') {
      const type = r['Title Type'] ?? 'movie';
      const isTv = IMDB_TV_TYPES.has(type);
      if (!isTv && !IMDB_MOVIE_TYPES.has(type)) continue; // епізоди тощо
      const rating = Number(r['Your Rating']);
      const imdbId = r.Const?.match(/^tt\d+$/) ? r.Const : null;
      if (!imdbId) continue;
      result.push({
        name: r.Title || r['Original Title'] || imdbId,
        year: r.Year?.match(/^\d{4}/)?.[0] ?? null,
        rating: rating >= 1 && rating <= 10 ? rating : null,
        watchDate: toIsoDate(r['Date Rated'] ?? r.Created),
        imdbId,
        mediaType: isTv ? 'tv' : 'movie',
      });
    } else {
      const stars = Number(r.Rating);
      if (!r.Name) continue;
      result.push({
        name: r.Name,
        year: r.Year?.match(/^\d{4}/)?.[0] ?? null,
        // Letterboxd: 0.5–5 зірок → 1–10
        rating: stars > 0 ? Math.min(10, Math.max(1, stars * 2)) : null,
        watchDate: toIsoDate(r['Watched Date'] ?? r.Date),
        imdbId: null,
        mediaType: 'movie',
      });
    }
  }
  // Letterboxd diary може містити повтори — лишаємо останній запис із більшою кількістю даних
  const seen = new Map<string, ImportCandidate>();
  for (const c of result) {
    const key = c.imdbId ?? `${c.name.toLowerCase()}|${c.year}`;
    const prev = seen.get(key);
    if (!prev || (prev.rating === null && c.rating !== null)) seen.set(key, c);
  }
  return [...seen.values()];
}
