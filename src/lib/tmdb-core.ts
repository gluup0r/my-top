/**
 * Ізоморфний клієнт TMDB: працює і на сервері (Route Handlers), і в браузері / Android-застосунку.
 * Ключ сюди передається ззовні — модуль сам нічого не читає з env.
 */
import type {
  ApiErrorCode,
  CrewGroup,
  ImageItem,
  MediaType,
  PersonCredit,
  PersonDetails,
  PersonRef,
  ProviderItem,
  SeasonDetails,
  TitleFull,
  VideoItem,
  WatchProviders,
  SearchResponse,
  TitleDetails,
  TitleSummary,
  TmdbErrorResponse,
  TmdbMovieBase,
  TmdbMovieDetails,
  TmdbMovieSearchResult,
  TmdbPaged,
  TmdbTvBase,
  TmdbTvDetails,
  TmdbTvSearchResult,
} from './types';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const PRIMARY_LANGUAGE = 'uk-UA';
const FALLBACK_LANGUAGE = 'en-US';
const REQUEST_TIMEOUT_MS = 10_000;

export class TmdbError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: ApiErrorCode,
  ) {
    super(message);
    this.name = 'TmdbError';
  }
}

/* ------------------------------------------------------------------------ */
/* Авторизація                                                               */
/* ------------------------------------------------------------------------ */

export interface TmdbAuth {
  headers: Record<string, string>;
  params: Record<string, string>;
}

/** Будує авторизацію з v4-токена або v3-ключа. null — якщо нічого не передано. */
export function authFromCredentials(token?: string, apiKey?: string): TmdbAuth | null {
  const t = token?.trim();
  const k = apiKey?.trim();
  if (t) return { headers: { Authorization: `Bearer ${t}` }, params: {} };
  if (k) {
    // Довгий v4-токен (JWT), вставлений у змінну для ключа, — теж приймаємо
    if (k.startsWith('eyJ')) return { headers: { Authorization: `Bearer ${k}` }, params: {} };
    return { headers: {}, params: { api_key: k } };
  }
  return null;
}

export interface RequestOptions {
  /** Кеш Next.js на сервері (у браузері ігнорується) */
  revalidate?: number;
  /** Скасування запиту (наприклад, коли користувач друкує далі) */
  signal?: AbortSignal;
}

/* ------------------------------------------------------------------------ */
/* Базовий fetch                                                             */
/* ------------------------------------------------------------------------ */

type QueryParams = Record<string, string | number | boolean | undefined>;

function combineSignals(outer?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  if (!outer) return timeout;
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([outer, timeout]) : outer;
}

async function tmdbFetch<T>(
  auth: TmdbAuth,
  path: string,
  params: QueryParams,
  { revalidate, signal }: RequestOptions,
): Promise<T> {
  const url = new URL(`${TMDB_BASE_URL}${path}`);
  for (const [key, value] of Object.entries({ ...params, ...auth.params })) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', ...auth.headers },
      signal: combineSignals(signal),
      ...(revalidate ? { next: { revalidate } } : {}),
    });
  } catch (err) {
    // Скасування викликачем пробрасуємо як є — UI його просто ігнорує
    if (signal?.aborted) throw err;
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    throw new TmdbError(
      isTimeout ? 'TMDB не відповідає, спробуйте ще раз' : 'Не вдалося зʼєднатися з TMDB',
      isTimeout ? 504 : 502,
      'NETWORK',
    );
  }

  if (!res.ok) {
    let upstreamMessage = '';
    try {
      const body = (await res.json()) as Partial<TmdbErrorResponse>;
      upstreamMessage = body.status_message ?? '';
    } catch {
      /* тіло не JSON */
    }

    switch (res.status) {
      case 401:
        throw new TmdbError('TMDB відхилив ключ. Перевірте токен / API key', 500, 'CONFIG');
      case 404:
        throw new TmdbError('Тайтл не знайдено в TMDB', 404, 'NOT_FOUND');
      case 429:
        throw new TmdbError('Забагато запитів до TMDB. Зачекайте хвилинку', 429, 'RATE_LIMIT');
      default:
        throw new TmdbError(
          `TMDB повернув помилку ${res.status}${upstreamMessage ? `: ${upstreamMessage}` : ''}`,
          502,
          'UPSTREAM',
        );
    }
  }

  return (await res.json()) as T;
}

/** Паралельно uk-UA та en-US. Англійська — лише фолбек, її помилка не ламає запит. */
async function fetchWithFallback<T>(
  auth: TmdbAuth,
  path: string,
  params: QueryParams,
  opts: RequestOptions,
): Promise<[T, T | null]> {
  const [primary, fallback] = await Promise.all([
    tmdbFetch<T>(auth, path, { ...params, language: PRIMARY_LANGUAGE }, opts),
    tmdbFetch<T>(auth, path, { ...params, language: FALLBACK_LANGUAGE }, opts).catch(() => null),
  ]);
  return [primary, fallback];
}

/* ------------------------------------------------------------------------ */
/* Нормалізація                                                              */
/* ------------------------------------------------------------------------ */

const nonEmpty = (value?: string | null): string | null =>
  value && value.trim() ? value.trim() : null;

const toYear = (date?: string | null): string | null =>
  date && /^\d{4}/.test(date) ? date.slice(0, 4) : null;

const round1 = (n: number) => Math.round((n || 0) * 10) / 10;

/**
 * Коли українського перекладу немає, TMDB повертає оригінальну назву.
 * Для оригіналів не українською/англійською (японська, корейська…) краще показати англійську.
 */
function pickTitle(
  localized: string | undefined,
  fallback: string | undefined,
  original: string,
  originalLanguage: string,
): string {
  const uk = nonEmpty(localized);
  if (uk && (uk !== original || originalLanguage === 'uk' || originalLanguage === 'en')) return uk;
  return nonEmpty(fallback) ?? uk ?? original;
}

function normalizeMovie(uk: TmdbMovieBase, en?: TmdbMovieBase | null): TitleSummary {
  return {
    id: uk.id,
    mediaType: 'movie',
    title: pickTitle(uk.title, en?.title, uk.original_title, uk.original_language),
    originalTitle: uk.original_title,
    year: toYear(uk.release_date ?? en?.release_date),
    posterPath: uk.poster_path ?? en?.poster_path ?? null,
    backdropPath: uk.backdrop_path ?? en?.backdrop_path ?? null,
    voteAverage: round1(uk.vote_average),
    voteCount: uk.vote_count,
    overview: nonEmpty(uk.overview) ?? nonEmpty(en?.overview) ?? '',
    genreIds: uk.genre_ids ?? uk.genres?.map((g) => g.id) ?? [],
  };
}

function normalizeTv(uk: TmdbTvBase, en?: TmdbTvBase | null): TitleSummary {
  return {
    id: uk.id,
    mediaType: 'tv',
    title: pickTitle(uk.name, en?.name, uk.original_name, uk.original_language),
    originalTitle: uk.original_name,
    year: toYear(uk.first_air_date ?? en?.first_air_date),
    posterPath: uk.poster_path ?? en?.poster_path ?? null,
    backdropPath: uk.backdrop_path ?? en?.backdrop_path ?? null,
    voteAverage: round1(uk.vote_average),
    voteCount: uk.vote_count,
    overview: nonEmpty(uk.overview) ?? nonEmpty(en?.overview) ?? '',
    genreIds: uk.genre_ids ?? uk.genres?.map((g) => g.id) ?? [],
  };
}

function byId<T extends { id: number }>(list: T[] | undefined): Map<number, T> {
  return new Map((list ?? []).map((item) => [item.id, item]));
}

/* ------------------------------------------------------------------------ */
/* Публічні функції                                                          */
/* ------------------------------------------------------------------------ */

export async function searchTitlesWith(
  auth: TmdbAuth,
  type: MediaType,
  query: string,
  page = 1,
  opts: RequestOptions & { year?: string } = {},
): Promise<SearchResponse> {
  const params: QueryParams = { query, page, include_adult: false };
  if (opts.year) params[type === 'movie' ? 'year' : 'first_air_date_year'] = opts.year;

  if (type === 'movie') {
    const [uk, en] = await fetchWithFallback<TmdbPaged<TmdbMovieSearchResult>>(
      auth,
      '/search/movie',
      params,
      opts,
    );
    const enMap = byId(en?.results);
    return {
      results: uk.results.map((r) => normalizeMovie(r, enMap.get(r.id))),
      page: uk.page,
      totalPages: uk.total_pages,
      totalResults: uk.total_results,
    };
  }

  const [uk, en] = await fetchWithFallback<TmdbPaged<TmdbTvSearchResult>>(
    auth,
    '/search/tv',
    params,
    opts,
  );
  const enMap = byId(en?.results);
  return {
    results: uk.results.map((r) => normalizeTv(r, enMap.get(r.id))),
    page: uk.page,
    totalPages: uk.total_pages,
    totalResults: uk.total_results,
  };
}

export async function getTitleDetailsWith(
  auth: TmdbAuth,
  type: MediaType,
  id: number,
  opts: RequestOptions = {},
): Promise<TitleDetails> {
  if (type === 'movie') {
    const [uk, en] = await fetchWithFallback<TmdbMovieDetails>(auth, `/movie/${id}`, {}, opts);
    return {
      ...normalizeMovie(uk, en),
      tagline: nonEmpty(uk.tagline) ?? nonEmpty(en?.tagline) ?? null,
      genres: (uk.genres.length ? uk.genres : (en?.genres ?? [])).map((g) => g.name),
      status: uk.status || null,
      runtime: uk.runtime || null,
      seasons: null,
      episodes: null,
      episodeRuntime: null,
      lastAirDate: null,
      inProduction: null,
    };
  }

  const [uk, en] = await fetchWithFallback<TmdbTvDetails>(auth, `/tv/${id}`, {}, opts);
  return {
    ...normalizeTv(uk, en),
    tagline: nonEmpty(uk.tagline) ?? nonEmpty(en?.tagline) ?? null,
    genres: (uk.genres.length ? uk.genres : (en?.genres ?? [])).map((g) => g.name),
    status: uk.status || null,
    runtime: null,
    seasons: uk.number_of_seasons ?? null,
    episodes: uk.number_of_episodes ?? null,
    episodeRuntime: uk.episode_run_time?.[0] ?? null,
    lastAirDate: uk.last_air_date ?? null,
    inProduction: uk.in_production ?? null,
  };
}

/* ======================================================================== */
/* Повна сторінка тайтлу, сезон, персона, пошук за IMDb ID                   */
/* ======================================================================== */

interface RawPerson {
  id: number;
  name: string;
  profile_path: string | null;
}
interface RawCast extends RawPerson {
  character?: string;
  order?: number;
}
interface RawCrew extends RawPerson {
  job: string;
  department: string;
}
interface RawAggCast extends RawPerson {
  roles?: { character: string; episode_count: number }[];
  total_episode_count?: number;
}
interface RawAggCrew extends RawPerson {
  jobs?: { job: string; episode_count: number }[];
  total_episode_count?: number;
}
interface RawVideo {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string;
}
interface RawImage {
  file_path: string;
  width: number;
  height: number;
  iso_639_1: string | null;
  vote_average: number;
}
interface RawProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}
interface RawProviderRegion {
  link?: string;
  flatrate?: RawProvider[];
  free?: RawProvider[];
  ads?: RawProvider[];
  rent?: RawProvider[];
  buy?: RawProvider[];
}
interface RawAppend {
  credits?: { cast: RawCast[]; crew: RawCrew[] };
  aggregate_credits?: { cast: RawAggCast[]; crew: RawAggCrew[] };
  videos?: { results: RawVideo[] };
  images?: { backdrops: RawImage[] };
  'watch/providers'?: { results: Record<string, RawProviderRegion> };
  recommendations?: { results: (TmdbMovieBase & TmdbTvBase)[] };
  similar?: { results: (TmdbMovieBase & TmdbTvBase)[] };
  release_dates?: { results: { iso_3166_1: string; release_dates: { certification: string }[] }[] };
  content_ratings?: { results: { iso_3166_1: string; rating: string }[] };
  external_ids?: { imdb_id: string | null };
}
type RawMovieFull = TmdbMovieDetails & RawAppend;
type RawTvFull = TmdbTvDetails &
  RawAppend & {
    created_by?: RawPerson[];
    seasons?: {
      season_number: number;
      name: string;
      episode_count: number;
      air_date: string | null;
      poster_path: string | null;
      overview: string;
      vote_average: number;
    }[];
  };

const toRef = (p: RawPerson): PersonRef => ({ id: p.id, name: p.name, profilePath: p.profile_path });

function displayName(code: string, type: 'region' | 'language'): string {
  try {
    return new Intl.DisplayNames(['uk'], { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Ролі знімальної групи в порядку показу */
const CREW_ROLES: { role: string; jobs: string[]; limit: number }[] = [
  { role: 'Режисер', jobs: ['Director'], limit: 6 },
  { role: 'Сценарій', jobs: ['Screenplay', 'Writer', 'Teleplay', 'Story'], limit: 6 },
  { role: 'Першоджерело', jobs: ['Novel', 'Book', 'Comic Book', 'Characters', 'Original Story'], limit: 4 },
  { role: 'Продюсер', jobs: ['Producer'], limit: 6 },
  { role: 'Виконавчий продюсер', jobs: ['Executive Producer'], limit: 6 },
  { role: 'Композитор', jobs: ['Original Music Composer', 'Music'], limit: 3 },
  { role: 'Оператор', jobs: ['Director of Photography'], limit: 3 },
  { role: 'Монтаж', jobs: ['Editor'], limit: 3 },
];

function groupCrew(entries: { person: RawPerson; job: string; weight: number }[]): CrewGroup[] {
  const groups: CrewGroup[] = [];
  for (const { role, jobs, limit } of CREW_ROLES) {
    const matched = entries
      .filter((e) => jobs.includes(e.job))
      .sort((a, b) => b.weight - a.weight);
    const seen = new Set<number>();
    const people: PersonRef[] = [];
    for (const e of matched) {
      if (seen.has(e.person.id)) continue;
      seen.add(e.person.id);
      people.push(toRef(e.person));
      if (people.length >= limit) break;
    }
    if (people.length) groups.push({ role, people });
  }
  return groups;
}

const VIDEO_TYPE_ORDER = ['Trailer', 'Teaser', 'Clip', 'Featurette', 'Behind the Scenes'];

function pickVideos(raw: RawVideo[] | undefined): VideoItem[] {
  return (raw ?? [])
    .filter((v) => v.site === 'YouTube' && v.key)
    .sort((a, b) => {
      const ta = VIDEO_TYPE_ORDER.indexOf(a.type);
      const tb = VIDEO_TYPE_ORDER.indexOf(b.type);
      const typeDiff = (ta === -1 ? 99 : ta) - (tb === -1 ? 99 : tb);
      if (typeDiff) return typeDiff;
      const la = a.iso_639_1 === 'uk' ? 0 : 1;
      const lb = b.iso_639_1 === 'uk' ? 0 : 1;
      if (la !== lb) return la - lb;
      return Number(b.official ?? false) - Number(a.official ?? false);
    })
    .slice(0, 12)
    .map((v) => ({ key: v.key, name: v.name, type: v.type }));
}

function pickImages(raw: RawImage[] | undefined): ImageItem[] {
  return (raw ?? [])
    .slice()
    .sort((a, b) => {
      // Кадри без тексту — першими
      const na = a.iso_639_1 === null ? 0 : 1;
      const nb = b.iso_639_1 === null ? 0 : 1;
      return na - nb || b.vote_average - a.vote_average;
    })
    .slice(0, 30)
    .map((i) => ({ filePath: i.file_path, width: i.width, height: i.height }));
}

function pickProviders(raw: RawAppend['watch/providers']): WatchProviders | null {
  const region = raw?.results?.UA;
  if (!region) return null;
  const map = (list?: RawProvider[]): ProviderItem[] =>
    (list ?? [])
      .slice()
      .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
      .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }));
  const result: WatchProviders = {
    link: region.link ?? null,
    flatrate: map(region.flatrate),
    free: map([...(region.free ?? []), ...(region.ads ?? [])]),
    rent: map(region.rent),
    buy: map(region.buy),
  };
  const empty = !result.flatrate.length && !result.free.length && !result.rent.length && !result.buy.length;
  return empty ? null : result;
}

function pickCertification(raw: RawAppend): string | null {
  const byRegion = (code: string) =>
    raw.release_dates?.results
      .find((r) => r.iso_3166_1 === code)
      ?.release_dates.map((d) => d.certification)
      .find(Boolean) ??
    raw.content_ratings?.results.find((r) => r.iso_3166_1 === code)?.rating;
  return byRegion('UA') || byRegion('US') || null;
}

const APPEND_IMAGE_PARAMS: QueryParams = {
  include_image_language: 'null,uk,en',
  include_video_language: 'uk,en,null',
};

export async function getTitleFullWith(
  auth: TmdbAuth,
  type: MediaType,
  id: number,
  opts: RequestOptions = {},
): Promise<TitleFull> {
  if (type === 'movie') {
    const [uk, en] = await Promise.all([
      tmdbFetch<RawMovieFull>(
        auth,
        `/movie/${id}`,
        {
          language: PRIMARY_LANGUAGE,
          append_to_response: 'credits,videos,images,watch/providers,recommendations,similar,release_dates',
          ...APPEND_IMAGE_PARAMS,
        },
        opts,
      ),
      tmdbFetch<TmdbMovieDetails>(auth, `/movie/${id}`, { language: FALLBACK_LANGUAGE }, opts).catch(() => null),
    ]);
    const recs = uk.recommendations?.results.length ? uk.recommendations.results : (uk.similar?.results ?? []);
    return {
      ...normalizeMovie(uk, en),
      tagline: nonEmpty(uk.tagline) ?? nonEmpty(en?.tagline) ?? null,
      genres: uk.genres.map((g) => g.name),
      status: uk.status || null,
      runtime: uk.runtime || null,
      seasons: null,
      episodes: null,
      episodeRuntime: null,
      lastAirDate: null,
      inProduction: null,
      imdbId: uk.imdb_id || null,
      releaseDate: uk.release_date || null,
      countries: (uk.production_countries ?? []).map((c) => displayName(c.iso_3166_1, 'region')),
      originalLanguage: displayName(uk.original_language, 'language'),
      certification: pickCertification(uk),
      budget: uk.budget || null,
      revenue: uk.revenue || null,
      homepage: uk.homepage || null,
      createdBy: [],
      cast: (uk.credits?.cast ?? [])
        .slice(0, 30)
        .map((c) => ({ ...toRef(c), character: c.character ?? '' })),
      crew: groupCrew((uk.credits?.crew ?? []).map((c) => ({ person: c, job: c.job, weight: 0 }))),
      videos: pickVideos(uk.videos?.results),
      images: pickImages(uk.images?.backdrops),
      providers: pickProviders(uk['watch/providers']),
      recommendations: recs.slice(0, 18).map((r) => normalizeMovie(r)),
      seasonList: [],
    };
  }

  const [uk, en] = await Promise.all([
    tmdbFetch<RawTvFull>(
      auth,
      `/tv/${id}`,
      {
        language: PRIMARY_LANGUAGE,
        append_to_response:
          'aggregate_credits,videos,images,watch/providers,recommendations,similar,content_ratings,external_ids',
        ...APPEND_IMAGE_PARAMS,
      },
      opts,
    ),
    tmdbFetch<TmdbTvDetails>(auth, `/tv/${id}`, { language: FALLBACK_LANGUAGE }, opts).catch(() => null),
  ]);
  const recs = uk.recommendations?.results.length ? uk.recommendations.results : (uk.similar?.results ?? []);
  const crewEntries = (uk.aggregate_credits?.crew ?? []).flatMap((c) =>
    (c.jobs ?? []).map((j) => ({ person: c, job: j.job, weight: j.episode_count })),
  );
  const countryCodes = uk.origin_country?.length
    ? uk.origin_country
    : (uk.production_countries ?? []).map((c) => c.iso_3166_1);

  return {
    ...normalizeTv(uk, en),
    tagline: nonEmpty(uk.tagline) ?? nonEmpty(en?.tagline) ?? null,
    genres: uk.genres.map((g) => g.name),
    status: uk.status || null,
    runtime: null,
    seasons: uk.number_of_seasons ?? null,
    episodes: uk.number_of_episodes ?? null,
    episodeRuntime: uk.episode_run_time?.[0] ?? null,
    lastAirDate: uk.last_air_date ?? null,
    inProduction: uk.in_production ?? null,
    imdbId: uk.external_ids?.imdb_id || null,
    releaseDate: uk.first_air_date || null,
    countries: countryCodes.map((c) => displayName(c, 'region')),
    originalLanguage: displayName(uk.original_language, 'language'),
    certification: pickCertification(uk),
    budget: null,
    revenue: null,
    homepage: uk.homepage || null,
    createdBy: (uk.created_by ?? []).map(toRef),
    cast: (uk.aggregate_credits?.cast ?? [])
      .slice()
      .sort((a, b) => (b.total_episode_count ?? 0) - (a.total_episode_count ?? 0))
      .slice(0, 30)
      .map((c) => ({
        ...toRef(c),
        character: (c.roles ?? [])
          .map((r) => r.character)
          .filter(Boolean)
          .join(', '),
      })),
    crew: groupCrew(crewEntries),
    videos: pickVideos(uk.videos?.results),
    images: pickImages(uk.images?.backdrops),
    providers: pickProviders(uk['watch/providers']),
    recommendations: recs.slice(0, 18).map((r) => normalizeTv(r)),
    seasonList: (uk.seasons ?? [])
      .filter((s) => s.episode_count > 0)
      .sort((a, b) => (a.season_number || 999) - (b.season_number || 999))
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        episodeCount: s.episode_count,
        airDate: s.air_date,
        posterPath: s.poster_path,
        overview: s.overview,
        voteAverage: round1(s.vote_average),
      })),
  };
}

interface RawSeason {
  season_number: number;
  name: string;
  overview: string;
  air_date: string | null;
  poster_path: string | null;
  episodes: {
    episode_number: number;
    name: string;
    overview: string;
    air_date: string | null;
    runtime: number | null;
    vote_average: number;
    still_path: string | null;
  }[];
}

export async function getSeasonWith(
  auth: TmdbAuth,
  tvId: number,
  season: number,
  opts: RequestOptions = {},
): Promise<SeasonDetails> {
  const [uk, en] = await fetchWithFallback<RawSeason>(auth, `/tv/${tvId}/season/${season}`, {}, opts);
  const enEpisodes = new Map((en?.episodes ?? []).map((e) => [e.episode_number, e]));
  return {
    seasonNumber: uk.season_number,
    name: uk.name,
    overview: nonEmpty(uk.overview) ?? nonEmpty(en?.overview) ?? '',
    airDate: uk.air_date,
    posterPath: uk.poster_path,
    episodes: uk.episodes.map((e) => {
      const fallback = enEpisodes.get(e.episode_number);
      return {
        episodeNumber: e.episode_number,
        name: nonEmpty(e.name) ?? nonEmpty(fallback?.name) ?? `Серія ${e.episode_number}`,
        overview: nonEmpty(e.overview) ?? nonEmpty(fallback?.overview) ?? '',
        airDate: e.air_date,
        runtime: e.runtime,
        voteAverage: round1(e.vote_average),
        stillPath: e.still_path,
      };
    }),
  };
}

type RawCredit = TmdbMovieBase &
  TmdbTvBase & {
    media_type: string;
    character?: string;
    job?: string;
    popularity?: number;
  };

interface RawPersonFull {
  id: number;
  name: string;
  profile_path: string | null;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for_department: string | null;
  combined_credits?: { cast: RawCredit[]; crew: RawCredit[] };
  external_ids?: { imdb_id: string | null };
}

const DEPARTMENTS_UK: Record<string, string> = {
  Acting: 'Актор',
  Directing: 'Режисер',
  Writing: 'Сценарист',
  Production: 'Продюсер',
  Sound: 'Композитор / звук',
  Camera: 'Оператор',
  Editing: 'Монтаж',
  Art: 'Художник',
  Crew: 'Знімальна група',
  'Visual Effects': 'Візуальні ефекти',
  'Costume & Make-Up': 'Костюми та грим',
  Lighting: 'Освітлення',
};

const JOBS_UK: Record<string, string> = {
  Director: 'Режисер',
  Screenplay: 'Сценарій',
  Writer: 'Сценарій',
  Teleplay: 'Сценарій',
  Story: 'Історія',
  Novel: 'Роман',
  Producer: 'Продюсер',
  'Executive Producer': 'Виконавчий продюсер',
  'Original Music Composer': 'Композитор',
  'Director of Photography': 'Оператор',
  Editor: 'Монтаж',
  Creator: 'Автор шоу',
};

/** Ток-шоу та новини — не показуємо у фільмографії (там «грає себе») */
const SKIP_GENRES = new Set([10767, 10763]);

function normalizeCredits(raw: RawCredit[], kind: 'acting' | 'crew'): PersonCredit[] {
  const merged = new Map<string, PersonCredit>();
  for (const c of raw) {
    if (c.media_type !== 'movie' && c.media_type !== 'tv') continue;
    if ((c.genre_ids ?? []).some((g) => SKIP_GENRES.has(g))) continue;
    const base = c.media_type === 'movie' ? normalizeMovie(c) : normalizeTv(c);
    const role = kind === 'acting' ? (c.character ?? '').trim() : (JOBS_UK[c.job ?? ''] ?? c.job ?? '');
    const key = `${c.media_type}:${c.id}`;
    const existing = merged.get(key);
    if (existing) {
      if (role && !existing.role.split(', ').includes(role)) {
        existing.role = existing.role ? `${existing.role}, ${role}` : role;
      }
      continue;
    }
    merged.set(key, {
      ...base,
      role,
      popularity: c.popularity ?? 0,
      date: (c.media_type === 'movie' ? c.release_date : c.first_air_date) || null,
    });
  }
  return [...merged.values()].sort((a, b) => b.voteCount - a.voteCount);
}

export async function getPersonWith(auth: TmdbAuth, id: number, opts: RequestOptions = {}): Promise<PersonDetails> {
  const [uk, en] = await Promise.all([
    tmdbFetch<RawPersonFull>(
      auth,
      `/person/${id}`,
      { language: PRIMARY_LANGUAGE, append_to_response: 'combined_credits,external_ids' },
      opts,
    ),
    tmdbFetch<RawPersonFull>(auth, `/person/${id}`, { language: FALLBACK_LANGUAGE }, opts).catch(() => null),
  ]);
  return {
    id: uk.id,
    name: uk.name,
    profilePath: uk.profile_path,
    biography: nonEmpty(uk.biography) ?? nonEmpty(en?.biography) ?? '',
    birthday: uk.birthday,
    deathday: uk.deathday,
    placeOfBirth: uk.place_of_birth,
    department: uk.known_for_department
      ? (DEPARTMENTS_UK[uk.known_for_department] ?? uk.known_for_department)
      : null,
    imdbId: uk.external_ids?.imdb_id || null,
    acting: normalizeCredits(uk.combined_credits?.cast ?? [], 'acting'),
    crew: normalizeCredits(uk.combined_credits?.crew ?? [], 'crew'),
  };
}

/** Пошук тайтлу за IMDb ID (tt1234567) — для імпорту з IMDb */
export async function findByImdbIdWith(
  auth: TmdbAuth,
  imdbId: string,
  opts: RequestOptions = {},
): Promise<TitleSummary | null> {
  const res = await tmdbFetch<{ movie_results: TmdbMovieBase[]; tv_results: TmdbTvBase[] }>(
    auth,
    `/find/${imdbId}`,
    { external_source: 'imdb_id', language: PRIMARY_LANGUAGE },
    opts,
  );
  if (res.movie_results[0]) return normalizeMovie(res.movie_results[0]);
  if (res.tv_results[0]) return normalizeTv(res.tv_results[0]);
  return null;
}
