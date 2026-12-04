/* =========================================================================
   Типи сирих відповідей TMDB API (v3) — лише поля, які використовуємо
   ========================================================================= */

export interface TmdbPaged<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMovieBase {
  id: number;
  title: string;
  original_title: string;
  original_language: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  popularity?: number;
}

export interface TmdbMovieSearchResult extends TmdbMovieBase {
  genre_ids: number[];
}

export interface TmdbMovieDetails extends TmdbMovieBase {
  tagline: string | null;
  runtime: number | null;
  genres: TmdbGenre[];
  status: string;
  homepage: string | null;
  imdb_id: string | null;
  budget?: number;
  revenue?: number;
  production_countries?: { iso_3166_1: string; name: string }[];
}

export interface TmdbTvBase {
  id: number;
  name: string;
  original_name: string;
  original_language: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  popularity?: number;
}

export interface TmdbTvSearchResult extends TmdbTvBase {
  genre_ids: number[];
  origin_country: string[];
}

export interface TmdbTvDetails extends TmdbTvBase {
  tagline: string | null;
  last_air_date: string | null;
  number_of_seasons: number;
  number_of_episodes: number;
  episode_run_time: number[];
  genres: TmdbGenre[];
  status: string;
  in_production: boolean;
  homepage: string | null;
  origin_country?: string[];
  production_countries?: { iso_3166_1: string; name: string }[];
}

export interface TmdbErrorResponse {
  success: false;
  status_code: number;
  status_message: string;
}

/* =========================================================================
   Внутрішні моделі застосунку
   ========================================================================= */

export type MediaType = 'movie' | 'tv';

export const MEDIA_TYPES: readonly MediaType[] = ['movie', 'tv'] as const;

export function isMediaType(value: unknown): value is MediaType {
  return value === 'movie' || value === 'tv';
}

/** Нормалізований тайтл (однаковий для фільмів і серіалів) */
export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  voteCount: number;
  overview: string;
  genreIds: number[];
}

export interface TitleDetails extends TitleSummary {
  tagline: string | null;
  genres: string[];
  status: string | null;
  /** Тривалість фільму, хв */
  runtime: number | null;
  seasons: number | null;
  episodes: number | null;
  /** Типова тривалість серії, хв */
  episodeRuntime: number | null;
  lastAirDate: string | null;
  inProduction: boolean | null;
}

export interface PersonRef {
  id: number;
  name: string;
  profilePath: string | null;
}

export interface CastMember extends PersonRef {
  character: string;
}

export interface CrewGroup {
  role: string;
  people: PersonRef[];
}

export interface VideoItem {
  key: string;
  name: string;
  type: string;
}

export interface ImageItem {
  filePath: string;
  width: number;
  height: number;
}

export interface ProviderItem {
  id: number;
  name: string;
  logoPath: string | null;
}

export interface WatchProviders {
  /** Сторінка JustWatch/TMDB з посиланнями на сервіси */
  link: string | null;
  flatrate: ProviderItem[];
  free: ProviderItem[];
  rent: ProviderItem[];
  buy: ProviderItem[];
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
  posterPath: string | null;
  overview: string;
  voteAverage: number;
}

/** Повна сторінка тайтлу */
export interface TitleFull extends TitleDetails {
  imdbId: string | null;
  releaseDate: string | null;
  countries: string[];
  originalLanguage: string;
  certification: string | null;
  budget: number | null;
  revenue: number | null;
  homepage: string | null;
  createdBy: PersonRef[];
  cast: CastMember[];
  crew: CrewGroup[];
  videos: VideoItem[];
  images: ImageItem[];
  providers: WatchProviders | null;
  recommendations: TitleSummary[];
  /** Сезони серіалу (для фільмів порожньо) */
  seasonList: SeasonSummary[];
}

export interface EpisodeItem {
  episodeNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  runtime: number | null;
  voteAverage: number;
  stillPath: string | null;
}

export interface SeasonDetails {
  seasonNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  posterPath: string | null;
  episodes: EpisodeItem[];
}

export interface PersonCredit extends TitleSummary {
  /** Роль або посада: «Тоні Старк», «Режисер, Сценарист» */
  role: string;
  popularity: number;
  date: string | null;
}

export interface PersonDetails {
  id: number;
  name: string;
  profilePath: string | null;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  department: string | null;
  imdbId: string | null;
  acting: PersonCredit[];
  crew: PersonCredit[];
}

/* ------------------------------ Списки ------------------------------ */

/** Елемент персонального топу */
export interface RankedItem {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  year: string | null;
  posterPath: string | null;
  voteAverage: number;
  genreIds: number[];
  /** Загальна тривалість, хв (фільм — тривалість, серіал — усі серії); null — ще невідомо */
  runtime: number | null;
  /** Власна оцінка 1.0–10.0 або null */
  userRating: number | null;
  note: string;
  /** Дати переглядів YYYY-MM-DD (кількість = скільки разів дивився) */
  watchDates: string[];
  addedAt: number;
  /** Коли востаннє підтягнули тривалість/жанри з TMDB */
  detailsSyncedAt: number | null;
}

export type RankedItemPatch = Partial<Omit<RankedItem, 'id' | 'mediaType' | 'addedAt'>>;

/** movie — лише фільми, tv — лише серіали, mixed — що завгодно */
export type ListKind = MediaType | 'mixed';

export interface UserList {
  id: string;
  name: string;
  emoji: string;
  kind: ListKind;
  /** Вбудовані «Фільми» та «Серіали» не можна видалити */
  builtin: boolean;
  items: RankedItem[];
  createdAt: number;
}

/** Тайтл у списку «Хочу подивитись» */
export interface WatchItem {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  year: string | null;
  posterPath: string | null;
  voteAverage: number;
  genreIds: number[];
  addedAt: number;
}

/** Усі дані користувача — для бекапу та синхронізації */
export interface AppData {
  lists: UserList[];
  watchlist: WatchItem[];
}

export const NOTE_MAX_LENGTH = 280;

/* =========================================================================
   Контракти наших Route Handlers
   ========================================================================= */

export interface SearchResponse {
  results: TitleSummary[];
  page: number;
  totalPages: number;
  totalResults: number;
}

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'CONFIG'
  | 'RATE_LIMIT'
  | 'UPSTREAM'
  | 'NETWORK';

export interface ApiError {
  error: string;
  code: ApiErrorCode;
}

/** Формат файлу резервної копії (v2). v1 зі старими { lists: { movie, tv } } теж читається. */
export interface BackupFile {
  app: 'my-top-pwa';
  version: 2;
  exportedAt: string;
  data: AppData;
}
