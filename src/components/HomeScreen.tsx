'use client';

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { activeFilterCount, applyFilters, EMPTY_FILTERS, type ListFilters } from '@/lib/filters';
import type { RankedItem, WatchItem } from '@/lib/types';
import { openStats, openTitle } from '@/store/useNav';
import { builtinListId, itemKey, sortedByRating, useTopStore, WATCHLIST_ID } from '@/store/useTopStore';
import { AddTitleSheet } from './AddTitleSheet';
import { BackupSheet } from './BackupSheet';
import { EmptyState } from './EmptyState';
import { FilterSheet } from './FilterSheet';
import { CloseIcon, MoreIcon, PlusIcon, SearchIcon, StarIcon } from './Icons';
import { ImportSheet } from './ImportSheet';
import { ListsManagerSheet } from './ListsManagerSheet';
import { MenuSheet, type MenuAction } from './MenuSheet';
import { SearchModal } from './SearchModal';
import { ShareSheet } from './ShareSheet';
import { TopListSkeleton } from './Skeletons';
import { SyncSheet } from './SyncSheet';
import { TabSwitcher } from './TabSwitcher';
import { TierView } from './TierView';
import type { ToastData } from './Toast';
import { TopList } from './TopList';
import { WatchlistView } from './WatchlistView';

type SheetName = 'menu' | 'search' | 'lists' | 'newList' | 'backup' | 'import' | 'sync' | 'filters' | 'share';

export function HomeScreen({ onToast }: { onToast: (t: Omit<ToastData, 'id'>) => void }) {
  const hasHydrated = useTopStore((s) => s.hasHydrated);
  const lists = useTopStore((s) => s.lists);
  const watchlist = useTopStore((s) => s.watchlist);
  const activeListId = useTopStore((s) => s.activeListId);
  const setActiveList = useTopStore((s) => s.setActiveList);
  const viewMode = useTopStore((s) => s.viewMode);
  const setViewMode = useTopStore((s) => s.setViewMode);

  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [watchedItem, setWatchedItem] = useState<WatchItem | null>(null);
  const [filters, setFilters] = useState<ListFilters>(EMPTY_FILTERS);
  const [searchOpen, setSearchOpen] = useState(false);

  const isWatchlist = activeListId === WATCHLIST_ID;
  const list = lists.find((l) => l.id === activeListId) ?? lists[0];
  const entries = useMemo(() => applyFilters(list.items, filters), [list.items, filters]);
  const filterCount = activeFilterCount(filters);
  const filtering = filterCount > 0;

  const closeSheet = useCallback(() => setSheet(null), []);
  const message = useCallback((text: string) => onToast({ message: text }), [onToast]);

  const switchList = (id: string) => {
    setActiveList(id);
    setFilters(EMPTY_FILTERS);
    setSearchOpen(false);
  };

  const handleMenu = (action: MenuAction) => {
    if (action === 'stats') {
      setSheet(null);
      openStats();
      return;
    }
    setSheet(action);
  };

  const handleOpen = useCallback(
    (item: RankedItem) => openTitle(item.mediaType, item.id, useTopStore.getState().activeListId),
    [],
  );

  const handleRemove = useCallback(
    (key: string) => {
      const { activeListId: id, removeItem, restoreItem } = useTopStore.getState();
      const removed = removeItem(id, key);
      if (!removed) return;
      onToast({
        message: `«${removed.item.title}» видалено`,
        actionLabel: 'Скасувати',
        onAction: () => restoreItem(id, removed.item, removed.index),
      });
    },
    [onToast],
  );

  const handleSortByRating = () => {
    const before = list.items;
    const after = sortedByRating(before);
    if (after.every((item, i) => item === before[i])) {
      message('Топ уже впорядкований за оцінкою');
      return;
    }
    useTopStore.getState().setItems(list.id, after);
    onToast({
      message: 'Відсортовано за оцінкою',
      actionLabel: 'Скасувати',
      onAction: () => useTopStore.getState().setItems(list.id, before),
    });
  };

  const removeWatch = (item: WatchItem) => {
    const { removeFromWatchlist, restoreWatchItem } = useTopStore.getState();
    const removed = removeFromWatchlist(itemKey(item));
    if (removed) {
      onToast({
        message: `«${item.title}» прибрано`,
        actionLabel: 'Скасувати',
        onAction: () => restoreWatchItem(removed.item, removed.index),
      });
    }
  };

  const searchType = isWatchlist ? 'movie' : list.kind === 'tv' ? 'tv' : 'movie';
  const showFab = hasHydrated && (isWatchlist ? watchlist.length > 0 : list.items.length > 0);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="sticky top-0 z-30 space-y-3 border-b border-white/5 bg-ink/90 px-4 pb-3 pt-safe backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between">
          <h1 className="text-xl font-extrabold tracking-tight">
            Мій <span className="text-accent">Топ</span>
          </h1>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={openStats}
              aria-label="Статистика"
              className="tap flex h-11 w-11 items-center justify-center rounded-full text-xl active:bg-white/10"
            >
              📊
            </button>
            <button
              type="button"
              onClick={() => setSheet('menu')}
              aria-label="Меню"
              className="tap flex h-11 w-11 items-center justify-center rounded-full text-white/70 active:bg-white/10"
            >
              <MoreIcon />
            </button>
          </div>
        </div>
        <TabSwitcher
          lists={lists}
          watchlistCount={watchlist.length}
          activeId={activeListId}
          onChange={switchList}
          onCreate={() => setSheet('newList')}
        />
      </header>

      <main className="flex-1 px-3 pb-36 pt-3">
        {!hasHydrated ? (
          <TopListSkeleton />
        ) : isWatchlist ? (
          <WatchlistView
            items={watchlist}
            onOpen={(w) => openTitle(w.mediaType, w.id)}
            onWatched={setWatchedItem}
            onRemove={removeWatch}
            onAdd={() => setSheet('search')}
          />
        ) : list.items.length === 0 ? (
          <EmptyState list={list} onAdd={() => setSheet('search')} />
        ) : (
          <>
            {/* Пошук по топу + фільтри + вигляд */}
            <div className="mb-2 flex gap-2">
              {searchOpen || filters.query ? (
                <label className="relative flex min-w-0 flex-1 items-center">
                  <SearchIcon className="pointer-events-none absolute left-3 text-white/40" width={18} height={18} />
                  <input
                    autoFocus
                    value={filters.query}
                    onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                    placeholder="Пошук у топі…"
                    className="h-11 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-10 text-base focus:border-accent/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setFilters({ ...filters, query: '' });
                      setSearchOpen(false);
                    }}
                    aria-label="Очистити пошук"
                    className="absolute right-1 flex h-9 w-9 items-center justify-center text-white/40"
                  >
                    <CloseIcon width={16} height={16} />
                  </button>
                </label>
              ) : (
                <>
                  <ToolButton onClick={handleSortByRating}>
                    <StarIcon width={15} height={15} className="text-accent" /> За оцінкою
                  </ToolButton>
                  <ToolButton onClick={() => setSheet('share')}>↗ Поділитися</ToolButton>
                  <IconTool label="Пошук у топі" onClick={() => setSearchOpen(true)}>
                    <SearchIcon width={18} height={18} />
                  </IconTool>
                </>
              )}
              <IconTool label="Фільтри" onClick={() => setSheet('filters')} badge={filterCount - (filters.query ? 1 : 0)}>
                <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
              </IconTool>
              <IconTool
                label={viewMode === 'list' ? 'Вигляд тир-лист' : 'Вигляд списком'}
                onClick={() => setViewMode(viewMode === 'list' ? 'tier' : 'list')}
              >
                <span className="text-sm font-black">{viewMode === 'list' ? 'S' : '☰'}</span>
              </IconTool>
            </div>

            {filtering && (
              <div className="mb-2 flex items-center justify-between px-1 text-sm text-white/50">
                <span>
                  Знайдено {entries.length} з {list.items.length}
                </span>
                <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="py-1 text-accent underline">
                  Скинути
                </button>
              </div>
            )}

            {viewMode === 'tier' ? (
              <TierView entries={entries} onOpen={handleOpen} />
            ) : (
              <TopList
                key={list.id}
                listId={list.id}
                entries={entries}
                reorderable={!filtering}
                onOpen={handleOpen}
                onRemove={handleRemove}
              />
            )}

            {viewMode === 'list' && !filtering && list.items.length > 1 && (
              <p className="mt-5 text-center text-xs text-white/25">Утримуйте ⠿ і перетягніть, щоб змінити місце</p>
            )}
            {viewMode === 'tier' && (
              <p className="mt-4 text-center text-xs text-white/25">Тир визначається вашою оцінкою</p>
            )}
          </>
        )}
      </main>

      {showFab && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-8">
          <button
            type="button"
            onClick={() => setSheet('search')}
            className="tap pointer-events-auto flex h-14 w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-black shadow-xl shadow-accent/20"
          >
            <PlusIcon /> {isWatchlist ? 'Додати в плани' : 'Додати фільм або серіал'}
          </button>
        </div>
      )}

      {sheet === 'search' && (
        <SearchModal
          initialType={searchType}
          preferredListId={isWatchlist ? undefined : list.id}
          onClose={closeSheet}
          onMessage={message}
        />
      )}
      {sheet === 'menu' && <MenuSheet onSelect={handleMenu} onClose={closeSheet} />}
      {(sheet === 'lists' || sheet === 'newList') && (
        <ListsManagerSheet startWithCreate={sheet === 'newList'} onClose={closeSheet} onToast={onToast} />
      )}
      {sheet === 'backup' && <BackupSheet onClose={closeSheet} onToast={onToast} />}
      {sheet === 'import' && <ImportSheet onClose={closeSheet} onToast={onToast} />}
      {sheet === 'sync' && <SyncSheet onClose={closeSheet} />}
      {sheet === 'filters' && !isWatchlist && (
        <FilterSheet list={list} filters={filters} onChange={setFilters} onClose={closeSheet} resultCount={entries.length} />
      )}
      {sheet === 'share' && !isWatchlist && <ShareSheet list={list} onClose={closeSheet} onToast={onToast} />}

      {watchedItem && (
        <AddTitleSheet
          title={{ ...watchedItem, backdropPath: null, voteCount: 0, overview: '' }}
          preferredListId={builtinListId(watchedItem.mediaType)}
          onClose={() => setWatchedItem(null)}
          onAdded={({ listName, position }) => message(`«${watchedItem.title}» → ${listName}, #${position}`)}
        />
      )}
    </div>
  );
}

function ToolButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/5 px-2 text-sm font-medium text-white/80"
    >
      {children}
    </button>
  );
}

function IconTool({
  label,
  onClick,
  badge = 0,
  children,
}: {
  label: string;
  onClick: () => void;
  badge?: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="tap relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-white/80"
    >
      {children}
      {badge > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-black">
          {badge}
        </span>
      )}
    </button>
  );
}
