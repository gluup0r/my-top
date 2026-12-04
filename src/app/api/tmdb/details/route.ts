import { NextResponse, type NextRequest } from 'next/server';
import { apiError, CORS_HEADERS, corsPreflight, getTitleDetails, tmdbErrorResponse } from '@/lib/tmdb';
import { isMediaType, type TitleDetails } from '@/lib/types';

export function OPTIONS() {
  return corsPreflight();
}

/**
 * GET /api/tmdb/details?type=movie|tv&id=123
 * Проксі до /movie/{id} або /tv/{id}.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const type = sp.get('type');
  const rawId = sp.get('id') ?? '';

  if (!isMediaType(type)) {
    return apiError('Параметр type має бути movie або tv', 400, 'BAD_REQUEST');
  }
  if (!/^\d{1,9}$/.test(rawId)) {
    return apiError('Некоректний id', 400, 'BAD_REQUEST');
  }

  try {
    const data = await getTitleDetails(type, Number(rawId));
    return NextResponse.json<TitleDetails>(data, {
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    return tmdbErrorResponse(err);
  }
}
