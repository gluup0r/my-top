import { NextResponse, type NextRequest } from 'next/server';
import {
  apiError,
  CORS_HEADERS,
  corsPreflight,
  findByImdbId,
  getPerson,
  getSeason,
  getTitleFull,
  tmdbErrorResponse,
} from '@/lib/tmdb';
import { isMediaType } from '@/lib/types';

/**
 * GET /api/tmdb/full?type=movie|tv&id=123      — повна сторінка тайтлу
 * GET /api/tmdb/season?id=1399&season=1        — серії сезону
 * GET /api/tmdb/person?id=287                  — актор / режисер
 * GET /api/tmdb/find?imdbId=tt0111161          — тайтл за IMDb ID
 * (search і details мають власні статичні роути)
 */

const ID_RE = /^\d{1,9}$/;
const CACHE = { ...CORS_HEADERS, 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' };

export function OPTIONS() {
  return corsPreflight();
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const sp = request.nextUrl.searchParams;
  const id = sp.get('id') ?? '';

  try {
    switch (resource) {
      case 'full': {
        const type = sp.get('type');
        if (!isMediaType(type) || !ID_RE.test(id)) return apiError('Некоректні type або id', 400, 'BAD_REQUEST');
        return NextResponse.json(await getTitleFull(type, Number(id)), { headers: CACHE });
      }
      case 'season': {
        const season = sp.get('season') ?? '';
        if (!ID_RE.test(id) || !/^\d{1,3}$/.test(season)) {
          return apiError('Некоректні id або season', 400, 'BAD_REQUEST');
        }
        return NextResponse.json(await getSeason(Number(id), Number(season)), { headers: CACHE });
      }
      case 'person': {
        if (!ID_RE.test(id)) return apiError('Некоректний id', 400, 'BAD_REQUEST');
        return NextResponse.json(await getPerson(Number(id)), { headers: CACHE });
      }
      case 'find': {
        const imdbId = sp.get('imdbId') ?? '';
        if (!/^tt\d{5,10}$/.test(imdbId)) return apiError('Некоректний IMDb ID', 400, 'BAD_REQUEST');
        return NextResponse.json({ result: await findByImdbId(imdbId) }, { headers: CACHE });
      }
      default:
        return apiError('Невідомий ресурс', 404, 'NOT_FOUND');
    }
  } catch (err) {
    return tmdbErrorResponse(err);
  }
}
