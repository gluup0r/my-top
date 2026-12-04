import { ensureBuiltins, upgradeItem } from '@/store/useTopStore';
import { nativeShareFile } from './native';
import { isNativeApp } from './platform';
import {
  isMediaType,
  NOTE_MAX_LENGTH,
  type AppData,
  type BackupFile,
  type ListKind,
  type MediaType,
  type RankedItem,
  type UserList,
  type WatchItem,
} from './types';

export function createBackup(data: AppData): BackupFile {
  return { app: 'my-top-pwa', version: 2, exportedAt: new Date().toISOString(), data };
}

export type ExportResult = 'downloaded' | 'shared' | 'cancelled';

/** Браузер — звичайне завантаження; Android-застосунок — системне меню «Поділитися» */
export async function saveTextFile(fileName: string, content: string, mime: string): Promise<ExportResult> {
  if (isNativeApp()) {
    return (await nativeShareFile(fileName, content)) ? 'shared' : 'cancelled';
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export function exportBackup(data: AppData): Promise<ExportResult> {
  const fileName = `my-top-backup-${new Date().toISOString().slice(0, 10)}.json`;
  return saveTextFile(fileName, JSON.stringify(createBackup(data), null, 2), 'application/json');
}

/* ------------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function sanitizeItem(raw: unknown, forcedType?: MediaType): RankedItem | null {
  if (!isRecord(raw)) return null;
  const id = Number(raw.id);
  const title = str(raw.title);
  const mediaType = forcedType ?? (isMediaType(raw.mediaType) ? raw.mediaType : null);
  if (!Number.isInteger(id) || id <= 0 || !title || !mediaType) return null;
  const rating = Number(raw.userRating);
  return upgradeItem({
    id,
    mediaType,
    title,
    originalTitle: str(raw.originalTitle) ?? title,
    year: str(raw.year),
    posterPath: str(raw.posterPath),
    voteAverage: num(raw.voteAverage) ?? 0,
    genreIds: Array.isArray(raw.genreIds) ? raw.genreIds.filter((g): g is number => typeof g === 'number') : [],
    runtime: num(raw.runtime),
    userRating:
      raw.userRating !== null && Number.isFinite(rating) && rating >= 1 && rating <= 10
        ? Math.round(rating * 10) / 10
        : null,
    note: (str(raw.note) ?? '').slice(0, NOTE_MAX_LENGTH),
    watchDates: Array.isArray(raw.watchDates)
      ? raw.watchDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      : [],
    addedAt: num(raw.addedAt) ?? Date.now(),
    detailsSyncedAt: num(raw.detailsSyncedAt),
  });
}

function sanitizeItems(value: unknown, forcedType?: MediaType): RankedItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: RankedItem[] = [];
  for (const raw of value) {
    const item = sanitizeItem(raw, forcedType);
    if (!item) continue;
    const key = `${item.mediaType}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function sanitizeWatchlist(value: unknown): WatchItem[] {
  return sanitizeItems(value).map((i) => ({
    id: i.id,
    mediaType: i.mediaType,
    title: i.title,
    originalTitle: i.originalTitle,
    year: i.year,
    posterPath: i.posterPath,
    voteAverage: i.voteAverage,
    genreIds: i.genreIds,
    addedAt: i.addedAt,
  }));
}

const KINDS: ListKind[] = ['movie', 'tv', 'mixed'];

function sanitizeLists(value: unknown): UserList[] {
  if (!Array.isArray(value)) return [];
  const lists: UserList[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    const id = str(raw.id);
    const name = str(raw.name);
    const kind = KINDS.includes(raw.kind as ListKind) ? (raw.kind as ListKind) : 'mixed';
    if (!id || !name || lists.some((l) => l.id === id)) continue;
    const builtin = id === 'movie' || id === 'tv';
    lists.push({
      id,
      name,
      emoji: str(raw.emoji) ?? '⭐',
      kind: builtin ? (id as MediaType) : kind,
      builtin,
      items: sanitizeItems(raw.items).filter((i) => kind === 'mixed' || i.mediaType === kind),
      createdAt: num(raw.createdAt) ?? Date.now(),
    });
  }
  return lists;
}

/** Розбирає файл резервної копії (v1 або v2). Кидає Error з людським повідомленням. */
export function parseBackup(raw: string): AppData {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Файл не є коректним JSON');
  }
  if (!isRecord(data)) throw new Error('Це не файл резервної копії «Мій Топ»');

  // v2
  if (isRecord(data.data) && Array.isArray(data.data.lists)) {
    return { lists: ensureBuiltins(sanitizeLists(data.data.lists)), watchlist: sanitizeWatchlist(data.data.watchlist) };
  }

  // v1
  if (isRecord(data.lists) && (Array.isArray(data.lists.movie) || Array.isArray(data.lists.tv))) {
    const lists = ensureBuiltins([]);
    lists[0] = { ...lists[0], items: sanitizeItems(data.lists.movie, 'movie') };
    lists[1] = { ...lists[1], items: sanitizeItems(data.lists.tv, 'tv') };
    return { lists, watchlist: [] };
  }

  throw new Error('Це не файл резервної копії «Мій Топ»');
}

export function sanitizeAppData(value: unknown): AppData | null {
  if (!isRecord(value) || !Array.isArray(value.lists)) return null;
  return { lists: ensureBuiltins(sanitizeLists(value.lists)), watchlist: sanitizeWatchlist(value.watchlist) };
}
