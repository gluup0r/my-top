import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  AppData,
  ListKind,
  MediaType,
  RankedItem,
  RankedItemPatch,
  TitleSummary,
  UserList,
  WatchItem,
} from '@/lib/types';

export const STORAGE_KEY = 'my-top-storage';
export const MOVIE_LIST_ID = 'movie';
export const TV_LIST_ID = 'tv';
export const WATCHLIST_ID = 'watchlist';

export type ViewMode = 'list' | 'tier';

/** Унікальний ключ тайтлу (ID фільмів і серіалів у TMDB можуть збігатися) */
export const itemKey = (x: { mediaType: MediaType; id: number }) => `${x.mediaType}:${x.id}`;

export const listAccepts = (list: Pick<UserList, 'kind'>, type: MediaType) =>
  list.kind === 'mixed' || list.kind === type;

export const builtinListId = (type: MediaType) => (type === 'movie' ? MOVIE_LIST_ID : TV_LIST_ID);

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Перед першим елементом із меншою оцінкою або без оцінки; без оцінки — в кінець */
export function insertIndexForRating(items: RankedItem[], rating: number | null): number {
  if (rating === null) return items.length;
  const index = items.findIndex((item) => item.userRating === null || item.userRating < rating);
  return index === -1 ? items.length : index;
}

export function sortedByRating(items: RankedItem[]): RankedItem[] {
  return [...items].sort((a, b) => (b.userRating ?? -1) - (a.userRating ?? -1));
}

export function makeRankedItem(
  t: Pick<TitleSummary, 'id' | 'mediaType' | 'title' | 'originalTitle' | 'year' | 'posterPath' | 'voteAverage' | 'genreIds'>,
  rating: number | null = null,
  note = '',
  watchDate: string | null = null,
): RankedItem {
  return {
    id: t.id,
    mediaType: t.mediaType,
    title: t.title,
    originalTitle: t.originalTitle,
    year: t.year,
    posterPath: t.posterPath,
    voteAverage: t.voteAverage,
    genreIds: t.genreIds ?? [],
    runtime: null,
    userRating: rating,
    note,
    watchDates: watchDate ? [watchDate] : [],
    addedAt: Date.now(),
    detailsSyncedAt: null,
  };
}

export function defaultLists(): UserList[] {
  return [
    { id: MOVIE_LIST_ID, name: 'Фільми', emoji: '🎬', kind: 'movie', builtin: true, items: [], createdAt: 0 },
    { id: TV_LIST_ID, name: 'Серіали', emoji: '📺', kind: 'tv', builtin: true, items: [], createdAt: 0 },
  ];
}

/** Гарантує наявність вбудованих списків (на випадок пошкоджених/імпортованих даних) */
export function ensureBuiltins(lists: UserList[]): UserList[] {
  const result = [...lists];
  for (const builtin of defaultLists().reverse()) {
    if (!result.some((l) => l.id === builtin.id)) result.unshift(builtin);
  }
  return result;
}

/** Доповнює старі елементи новими полями */
export function upgradeItem(raw: Partial<RankedItem> & Pick<RankedItem, 'id' | 'mediaType' | 'title'>): RankedItem {
  return {
    id: raw.id,
    mediaType: raw.mediaType,
    title: raw.title,
    originalTitle: raw.originalTitle ?? raw.title,
    year: raw.year ?? null,
    posterPath: raw.posterPath ?? null,
    voteAverage: raw.voteAverage ?? 0,
    genreIds: Array.isArray(raw.genreIds) ? raw.genreIds : [],
    runtime: typeof raw.runtime === 'number' ? raw.runtime : null,
    userRating: typeof raw.userRating === 'number' ? raw.userRating : null,
    note: raw.note ?? '',
    watchDates: Array.isArray(raw.watchDates) ? raw.watchDates : [],
    addedAt: raw.addedAt ?? Date.now(),
    detailsSyncedAt: typeof raw.detailsSyncedAt === 'number' ? raw.detailsSyncedAt : null,
  };
}

export interface AddOptions {
  rating?: number | null;
  note?: string;
  /** Місце 1, 2, 3…; без нього — за оцінкою */
  position?: number;
  watchDate?: string | null;
}

export interface BulkEntry {
  title: TitleSummary;
  rating: number | null;
  watchDate: string | null;
}

interface SyncMeta {
  lastSyncedAt: string | null;
  dirty: boolean;
}

interface TopState extends AppData {
  activeListId: string;
  viewMode: ViewMode;
  syncMeta: SyncMeta;
  hasHydrated: boolean;

  setActiveList: (id: string) => void;
  setViewMode: (mode: ViewMode) => void;

  addItem: (listId: string, title: TitleSummary, options?: AddOptions) => number | null;
  addMany: (entriesByList: Record<string, BulkEntry[]>) => { added: number; skipped: number };
  removeItem: (listId: string, key: string) => { item: RankedItem; index: number } | null;
  restoreItem: (listId: string, item: RankedItem, index: number) => void;
  moveItem: (listId: string, from: number, to: number) => void;
  updateItem: (listId: string, key: string, patch: RankedItemPatch) => void;
  /** Оновлює метадані тайтлу в усіх списках і в «Хочу подивитись» */
  updateTitleMeta: (mediaType: MediaType, id: number, patch: RankedItemPatch) => void;
  sortByRating: (listId: string) => void;
  setItems: (listId: string, items: RankedItem[]) => void;

  createList: (name: string, emoji: string, kind: ListKind) => string;
  updateList: (id: string, patch: Partial<Pick<UserList, 'name' | 'emoji'>>) => void;
  deleteList: (id: string) => UserList | null;
  restoreList: (list: UserList, index: number) => void;

  addToWatchlist: (title: TitleSummary) => void;
  removeFromWatchlist: (key: string) => { item: WatchItem; index: number } | null;
  restoreWatchItem: (item: WatchItem, index: number) => void;

  replaceData: (data: AppData) => void;
  setSyncMeta: (patch: Partial<SyncMeta>) => void;
}

type PersistedState = Pick<TopState, 'lists' | 'watchlist' | 'activeListId' | 'viewMode' | 'syncMeta'>;

const mapList = (lists: UserList[], id: string, fn: (l: UserList) => UserList) =>
  lists.map((l) => (l.id === id ? fn(l) : l));

export const useTopStore = create<TopState>()(
  persist(
    (set, get) => ({
      lists: defaultLists(),
      watchlist: [],
      activeListId: MOVIE_LIST_ID,
      viewMode: 'list',
      syncMeta: { lastSyncedAt: null, dirty: false },
      hasHydrated: false,

      setActiveList: (activeListId) => set({ activeListId }),
      setViewMode: (viewMode) => set({ viewMode }),

      addItem: (listId, title, options = {}) => {
        const list = get().lists.find((l) => l.id === listId);
        if (!list || !listAccepts(list, title.mediaType)) return null;
        const key = itemKey(title);
        if (list.items.some((i) => itemKey(i) === key)) return null;

        const rating = options.rating ?? null;
        const index =
          options.position !== undefined
            ? Math.min(Math.max(options.position - 1, 0), list.items.length)
            : insertIndexForRating(list.items, rating);
        const items = [...list.items];
        items.splice(index, 0, makeRankedItem(title, rating, options.note ?? '', options.watchDate ?? null));

        set((s) => ({
          lists: mapList(s.lists, listId, (l) => ({ ...l, items })),
          // Подивився — прибираємо з «Хочу подивитись»
          watchlist: s.watchlist.filter((w) => itemKey(w) !== key),
        }));
        return index + 1;
      },

      addMany: (entriesByList) => {
        let added = 0;
        let skipped = 0;
        const addedKeys = new Set<string>();
        const lists = get().lists.map((list) => {
          const entries = entriesByList[list.id];
          if (!entries?.length) return list;
          const items = [...list.items];
          const existing = new Set(items.map(itemKey));
          for (const e of entries) {
            const key = itemKey(e.title);
            if (existing.has(key) || !listAccepts(list, e.title.mediaType)) {
              skipped++;
              continue;
            }
            existing.add(key);
            addedKeys.add(key);
            items.splice(insertIndexForRating(items, e.rating), 0, makeRankedItem(e.title, e.rating, '', e.watchDate));
            added++;
          }
          return { ...list, items };
        });
        set((s) => ({ lists, watchlist: s.watchlist.filter((w) => !addedKeys.has(itemKey(w))) }));
        return { added, skipped };
      },

      removeItem: (listId, key) => {
        const list = get().lists.find((l) => l.id === listId);
        const index = list?.items.findIndex((i) => itemKey(i) === key) ?? -1;
        if (!list || index === -1) return null;
        const item = list.items[index];
        set((s) => ({
          lists: mapList(s.lists, listId, (l) => ({ ...l, items: l.items.filter((i) => itemKey(i) !== key) })),
        }));
        return { item, index };
      },

      restoreItem: (listId, item, index) =>
        set((s) => ({
          lists: mapList(s.lists, listId, (l) => {
            if (l.items.some((i) => itemKey(i) === itemKey(item))) return l;
            const items = [...l.items];
            items.splice(Math.min(index, items.length), 0, item);
            return { ...l, items };
          }),
        })),

      moveItem: (listId, from, to) =>
        set((s) => ({
          lists: mapList(s.lists, listId, (l) => {
            if (from === to || from < 0 || to < 0 || from >= l.items.length || to >= l.items.length) return l;
            const items = [...l.items];
            const [moved] = items.splice(from, 1);
            items.splice(to, 0, moved);
            return { ...l, items };
          }),
        })),

      updateItem: (listId, key, patch) =>
        set((s) => ({
          lists: mapList(s.lists, listId, (l) => ({
            ...l,
            items: l.items.map((i) => (itemKey(i) === key ? { ...i, ...patch } : i)),
          })),
        })),

      updateTitleMeta: (mediaType, id, patch) => {
        const key = itemKey({ mediaType, id });
        const { lists, watchlist } = get();
        if (!lists.some((l) => l.items.some((i) => itemKey(i) === key)) && !watchlist.some((w) => itemKey(w) === key)) {
          return;
        }
        set((s) => ({
          lists: s.lists.map((l) =>
            l.items.some((i) => itemKey(i) === key)
              ? { ...l, items: l.items.map((i) => (itemKey(i) === key ? { ...i, ...patch } : i)) }
              : l,
          ),
          watchlist: s.watchlist.map((w) =>
            itemKey(w) === key
              ? {
                  ...w,
                  title: patch.title ?? w.title,
                  posterPath: patch.posterPath !== undefined ? patch.posterPath : w.posterPath,
                  voteAverage: patch.voteAverage ?? w.voteAverage,
                  genreIds: patch.genreIds ?? w.genreIds,
                }
              : w,
          ),
        }));
      },

      sortByRating: (listId) =>
        set((s) => ({ lists: mapList(s.lists, listId, (l) => ({ ...l, items: sortedByRating(l.items) })) })),

      setItems: (listId, items) => set((s) => ({ lists: mapList(s.lists, listId, (l) => ({ ...l, items })) })),

      createList: (name, emoji, kind) => {
        const id = `list-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({
          lists: [...s.lists, { id, name, emoji, kind, builtin: false, items: [], createdAt: Date.now() }],
          activeListId: id,
        }));
        return id;
      },

      updateList: (id, patch) => set((s) => ({ lists: mapList(s.lists, id, (l) => ({ ...l, ...patch })) })),

      deleteList: (id) => {
        const list = get().lists.find((l) => l.id === id);
        if (!list || list.builtin) return null;
        set((s) => ({
          lists: s.lists.filter((l) => l.id !== id),
          activeListId: s.activeListId === id ? MOVIE_LIST_ID : s.activeListId,
        }));
        return list;
      },

      restoreList: (list, index) =>
        set((s) => {
          if (s.lists.some((l) => l.id === list.id)) return s;
          const lists = [...s.lists];
          lists.splice(Math.min(index, lists.length), 0, list);
          return { lists };
        }),

      addToWatchlist: (t) =>
        set((s) => {
          if (s.watchlist.some((w) => itemKey(w) === itemKey(t))) return s;
          const item: WatchItem = {
            id: t.id,
            mediaType: t.mediaType,
            title: t.title,
            originalTitle: t.originalTitle,
            year: t.year,
            posterPath: t.posterPath,
            voteAverage: t.voteAverage,
            genreIds: t.genreIds ?? [],
            addedAt: Date.now(),
          };
          return { watchlist: [item, ...s.watchlist] };
        }),

      removeFromWatchlist: (key) => {
        const index = get().watchlist.findIndex((w) => itemKey(w) === key);
        if (index === -1) return null;
        const item = get().watchlist[index];
        set((s) => ({ watchlist: s.watchlist.filter((w) => itemKey(w) !== key) }));
        return { item, index };
      },

      restoreWatchItem: (item, index) =>
        set((s) => {
          if (s.watchlist.some((w) => itemKey(w) === itemKey(item))) return s;
          const watchlist = [...s.watchlist];
          watchlist.splice(Math.min(index, watchlist.length), 0, item);
          return { watchlist };
        }),

      replaceData: (data) =>
        set((s) => {
          const lists = ensureBuiltins(data.lists);
          return {
            lists,
            watchlist: data.watchlist,
            activeListId:
              s.activeListId === WATCHLIST_ID || lists.some((l) => l.id === s.activeListId)
                ? s.activeListId
                : MOVIE_LIST_ID,
          };
        }),

      setSyncMeta: (patch) => set((s) => ({ syncMeta: { ...s.syncMeta, ...patch } })),
    }),
    {
      name: STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): PersistedState => ({
        lists: s.lists,
        watchlist: s.watchlist,
        activeListId: s.activeListId,
        viewMode: s.viewMode,
        syncMeta: s.syncMeta,
      }),
      // v1: { lists: { movie: RankedItem[], tv: RankedItem[] }, activeTab } → v2
      migrate: (persisted, version) => {
        if (version >= 2) return persisted as PersistedState;
        const old = (persisted ?? {}) as {
          lists?: { movie?: RankedItem[]; tv?: RankedItem[] };
          activeTab?: MediaType;
        };
        const lists = defaultLists();
        lists[0].items = (old.lists?.movie ?? []).map(upgradeItem);
        lists[1].items = (old.lists?.tv ?? []).map(upgradeItem);
        return {
          lists,
          watchlist: [],
          activeListId: old.activeTab === 'tv' ? TV_LIST_ID : MOVIE_LIST_ID,
          viewMode: 'list',
          syncMeta: { lastSyncedAt: null, dirty: false },
        } satisfies PersistedState;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedState>;
        const lists = ensureBuiltins(
          Array.isArray(p.lists)
            ? p.lists.map((l) => ({ ...l, items: (l.items ?? []).map(upgradeItem) }))
            : defaultLists(),
        );
        const activeListId =
          p.activeListId === WATCHLIST_ID || lists.some((l) => l.id === p.activeListId)
            ? (p.activeListId as string)
            : MOVIE_LIST_ID;
        return {
          ...current,
          lists,
          watchlist: Array.isArray(p.watchlist) ? p.watchlist : [],
          activeListId,
          viewMode: p.viewMode === 'tier' ? 'tier' : 'list',
          syncMeta: p.syncMeta ?? current.syncMeta,
        };
      },
      onRehydrateStorage: () => () => {
        useTopStore.setState({ hasHydrated: true });
      },
    },
  ),
);

export function getAppData(): AppData {
  const { lists, watchlist } = useTopStore.getState();
  return { lists, watchlist };
}
