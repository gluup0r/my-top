import 'server-only';
import { NextResponse } from 'next/server';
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
import type { ApiError, ApiErrorCode, MediaType } from './types';

/** Серверна обгортка: ключ читається з env і ніколи не потрапляє в браузер */

const REVALIDATE_SEARCH = 60 * 10; // 10 хв
const REVALIDATE_DETAILS = 60 * 60 * 24; // 1 доба

function getServerAuth(): TmdbAuth {
  const auth = authFromCredentials(process.env.TMDB_READ_ACCESS_TOKEN, process.env.TMDB_API_KEY);
  if (!auth) {
    throw new TmdbError(
      'Сервер не налаштовано: додайте TMDB_API_KEY або TMDB_READ_ACCESS_TOKEN у .env.local',
      500,
      'CONFIG',
    );
  }
  return auth;
}

export function searchTitles(type: MediaType, query: string, page = 1, year?: string) {
  return searchTitlesWith(getServerAuth(), type, query, page, { revalidate: REVALIDATE_SEARCH, year });
}

export function getTitleFull(type: MediaType, id: number) {
  return getTitleFullWith(getServerAuth(), type, id, { revalidate: REVALIDATE_DETAILS });
}

export function getSeason(tvId: number, season: number) {
  return getSeasonWith(getServerAuth(), tvId, season, { revalidate: REVALIDATE_DETAILS });
}

export function getPerson(id: number) {
  return getPersonWith(getServerAuth(), id, { revalidate: REVALIDATE_DETAILS });
}

export function findByImdbId(imdbId: string) {
  return findByImdbIdWith(getServerAuth(), imdbId, { revalidate: REVALIDATE_DETAILS });
}

export function getTitleDetails(type: MediaType, id: number) {
  return getTitleDetailsWith(getServerAuth(), type, id, { revalidate: REVALIDATE_DETAILS });
}

/* ------------------------------------------------------------------------ */
/* Відповіді + CORS (щоб Android-застосунок міг ходити на задеплоєний API)   */
/* ------------------------------------------------------------------------ */

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

export function corsPreflight() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function apiError(message: string, status: number, code: ApiErrorCode) {
  return NextResponse.json<ApiError>({ error: message, code }, { status, headers: CORS_HEADERS });
}

export function tmdbErrorResponse(err: unknown) {
  if (err instanceof TmdbError) {
    if (err.code === 'CONFIG') console.error('[tmdb]', err.message);
    return apiError(err.message, err.status, err.code);
  }
  console.error('[tmdb] unexpected error', err);
  return apiError('Внутрішня помилка сервера', 500, 'UPSTREAM');
}
