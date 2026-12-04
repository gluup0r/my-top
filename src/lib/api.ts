import { IS_MOBILE_BUILD } from './platform';
import {
  authFromCredentials,
  findByImdbIdWith,
  getPersonWith,
  getSeasonWith,
  getTitleDetailsWith,
  getTitleFullWith,
  searchTitlesWith,
  TmdbError,
  type TmdbAuth,
} from './tmdb-core';
import type {
  ApiError,
  MediaType,
  PersonDetails,
  SearchResponse,
  SeasonDetails,
  TitleDetails,
  TitleFull,
  TitleSummary,
} from './types';

/**
 * Три режими роботи:
 * 1. Веб (Vercel / npm run dev): запити на власні роути /api/tmdb/* — ключ на сервері.
 * 2. Android + NEXT_PUBLIC_API_BASE_URL: запити на задеплоєний сайт (ключ теж на сервері).
 * 3. Android без сервера: застосунок ходить у TMDB напряму, ключ вшитий у збірку.
 */
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');
const USE_DIRECT_TMDB = IS_MOBILE_BUILD && !API_BASE;

/** Помилка, яку показуємо користувачу */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly offline = false,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { signal });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new ApiClientError(
      isOffline() ? 'Немає підключення до інтернету' : 'Не вдалося зʼєднатися із сервером',
      0,
      isOffline(),
    );
  }

  const body = (await res.json().catch(() => null)) as (T & Partial<ApiError>) | null;
  if (!res.ok || body === null) {
    throw new ApiClientError(body?.error ?? `Помилка сервера (${res.status})`, res.status);
  }
  return body;
}

function directAuth(): TmdbAuth {
  const auth = authFromCredentials(
    process.env.NEXT_PUBLIC_TMDB_READ_ACCESS_TOKEN,
    process.env.NEXT_PUBLIC_TMDB_API_KEY,
  );
  if (!auth) {
    throw new ApiClientError(
      'У збірці немає ключа TMDB. Задайте NEXT_PUBLIC_TMDB_READ_ACCESS_TOKEN і зберіть APK ще раз',
      500,
    );
  }
  return auth;
}

async function direct<T>(run: (auth: TmdbAuth) => Promise<T>): Promise<T> {
  try {
    return await run(directAuth());
  } catch (err) {
    if (isAbortError(err) || err instanceof ApiClientError) throw err;
    if (err instanceof TmdbError) {
      if (err.code === 'NETWORK' && isOffline()) {
        throw new ApiClientError('Немає підключення до інтернету', 0, true);
      }
      throw new ApiClientError(err.message, err.status);
    }
    throw new ApiClientError('Невідома помилка', 0);
  }
}

/** Або свій API-роут, або прямий виклик TMDB — залежно від збірки */
function call<T>(
  route: string,
  params: Record<string, string>,
  signal: AbortSignal | undefined,
  run: (auth: TmdbAuth) => Promise<T>,
): Promise<T> {
  if (USE_DIRECT_TMDB) return direct(run);
  return getJson<T>(`/api/tmdb/${route}?${new URLSearchParams(params)}`, signal);
}

/* ------------------------------ публічне API ------------------------------ */

export function searchTitles(type: MediaType, query: string, signal?: AbortSignal, year?: string) {
  const params: Record<string, string> = { type, query };
  if (year) params.year = year;
  return call<SearchResponse>('search', params, signal, (auth) =>
    searchTitlesWith(auth, type, query, 1, { signal, year }),
  );
}

export function fetchTitleDetails(type: MediaType, id: number, signal?: AbortSignal) {
  return call<TitleDetails>('details', { type, id: String(id) }, signal, (auth) =>
    getTitleDetailsWith(auth, type, id, { signal }),
  );
}

export function fetchTitleFull(type: MediaType, id: number, signal?: AbortSignal) {
  return call<TitleFull>('full', { type, id: String(id) }, signal, (auth) =>
    getTitleFullWith(auth, type, id, { signal }),
  );
}

export function fetchSeason(tvId: number, season: number, signal?: AbortSignal) {
  return call<SeasonDetails>('season', { id: String(tvId), season: String(season) }, signal, (auth) =>
    getSeasonWith(auth, tvId, season, { signal }),
  );
}

export function fetchPerson(id: number, signal?: AbortSignal) {
  return call<PersonDetails>('person', { id: String(id) }, signal, (auth) => getPersonWith(auth, id, { signal }));
}

export async function findByImdbId(imdbId: string, signal?: AbortSignal): Promise<TitleSummary | null> {
  if (USE_DIRECT_TMDB) return direct((auth) => findByImdbIdWith(auth, imdbId, { signal }));
  const res = await getJson<{ result: TitleSummary | null }>(
    `/api/tmdb/find?${new URLSearchParams({ imdbId })}`,
    signal,
  );
  return res.result;
}
