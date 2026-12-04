import { NextResponse, type NextRequest } from 'next/server';
import { apiError, CORS_HEADERS, corsPreflight, searchTitles, tmdbErrorResponse } from '@/lib/tmdb';
import { isMediaType, type SearchResponse } from '@/lib/types';

const MAX_QUERY_LENGTH = 100;

export function OPTIONS() {
  return corsPreflight();
}

/**
 * GET /api/tmdb/search?type=movie|tv&query=...&page=1
 * Проксі до /search/movie або /search/tv — ключ TMDB лишається на сервері.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const type = sp.get('type');
  const query = (sp.get('query') ?? '').trim();
  const page = Number(sp.get('page') ?? '1');
  const year = sp.get('year') ?? undefined;

  if (!isMediaType(type)) {
    return apiError('Параметр type має бути movie або tv', 400, 'BAD_REQUEST');
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return apiError('Запит задовгий', 400, 'BAD_REQUEST');
  }
  if (!Number.isInteger(page) || page < 1 || page > 500) {
    return apiError('Некоректний номер сторінки', 400, 'BAD_REQUEST');
  }
  if (!query) {
    return NextResponse.json<SearchResponse>(
      { results: [], page: 1, totalPages: 0, totalResults: 0 },
      { headers: CORS_HEADERS },
    );
  }

  try {
    const data = await searchTitles(type, query, page, year && /^\d{4}$/.test(year) ? year : undefined);
    return NextResponse.json<SearchResponse>(data, {
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
      },
    });
  } catch (err) {
    return tmdbErrorResponse(err);
  }
}
