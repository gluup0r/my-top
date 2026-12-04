'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { isAbortError, searchTitles } from '@/lib/api';
import { formatRating, formatVote, MEDIA_LABELS } from '@/lib/format';
import { hapticTap } from '@/lib/native';
import { MEDIA_TYPES, type MediaType, type TitleSummary } from '@/lib/types';
import { builtinListId, itemKey, listAccepts, useTopStore } from '@/store/useTopStore';
import { AddTitleSheet } from './AddTitleSheet';
import { BottomSheet } from './BottomSheet';
import { PlusIcon, RetryIcon, SearchIcon, StarIcon } from './Icons';
import { Poster } from './Poster';
import { SearchResultsSkeleton } from './Skeletons';

const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; query: string; results: TitleSummary[] }
  | { status: 'error'; message: string };

interface SearchModalProps {
  initialType: MediaType;
  /** Відкрита вкладка — туди додаємо за замовчуванням */
  preferredListId?: string;
  onClose: () => void;
  onMessage: (message: string) => void;
}

/** Пошук із перемикачем «Фільм / Серіал». Тап по результату — оцінка й додавання; 👀 — у «Хочу подивитись». */
export function SearchModal({ initialType, preferredListId, onClose, onMessage }: SearchModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mediaType, setMediaType] = useState<MediaType>(initialType);
  const [query, setQuery] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const [pending, setPending] = useState<TitleSummary | null>(null);

  const labels = MEDIA_LABELS[mediaType];
  const trimmed = query.trim();
  const debounced = useDebounce(trimmed, DEBOUNCE_MS);

  const lists = useTopStore((s) => s.lists);
  const watchlist = useTopStore((s) => s.watchlist);
  const addToWatchlist = useTopStore((s) => s.addToWatchlist);
  const removeFromWatchlist = useTopStore((s) => s.removeFromWatchlist);

  // Список, у якому показуємо «#3» біля результатів
  const targetList = useMemo(() => {
    const preferred = lists.find((l) => l.id === preferredListId);
    if (preferred && listAccepts(preferred, mediaType)) return preferred;
    return lists.find((l) => l.id === builtinListId(mediaType));
  }, [lists, preferredListId, mediaType]);

  const inTop = useMemo(
    () => new Map((targetList?.items ?? []).map((item, i) => [itemKey(item), { rank: i + 1, rating: item.userRating }])),
    [targetList],
  );
  const watchKeys = useMemo(() => new Set(watchlist.map(itemKey)), [watchlist]);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (debounced.length < MIN_QUERY_LENGTH) {
      setState({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading' });
    searchTitles(mediaType, debounced, controller.signal)
      .then((res) => setState({ status: 'success', query: debounced, results: res.results }))
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        setState({ status: 'error', message: err instanceof Error ? err.message : 'Помилка пошуку' });
      });
    return () => controller.abort();
  }, [debounced, mediaType, retryKey]);

  const isTyping = trimmed.length >= MIN_QUERY_LENGTH && trimmed !== debounced;
  const isBusy = isTyping || state.status === 'loading';

  const toggleWatch = (title: TitleSummary) => {
    hapticTap();
    if (watchKeys.has(itemKey(title))) {
      removeFromWatchlist(itemKey(title));
      onMessage(`«${title.title}» прибрано з «Хочу подивитись»`);
    } else {
      addToWatchlist(title);
      onMessage(`«${title.title}» → 👀 Хочу подивитись`);
    }
  };

  const header = (
    <label className="relative flex min-w-0 flex-1 items-center">
      <span className="sr-only">Пошук</span>
      <SearchIcon className="pointer-events-none absolute left-3.5 text-white/40" />
      <input
        ref={inputRef}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={labels.searchPlaceholder}
        className="h-12 w-full rounded-2xl border border-white/10 bg-white/5 pl-11 pr-10 text-base text-white placeholder:text-white/35 focus:border-accent/60 focus:outline-none"
      />
      {isBusy && (
        <span
          className="absolute right-3.5 h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-accent"
          aria-hidden="true"
        />
      )}
    </label>
  );

  return (
    <>
      <BottomSheet open onClose={onClose} size="tall" header={header}>
        <div className="sticky top-0 z-10 bg-surface-1 px-4 pb-3">
          <div role="radiogroup" aria-label="Що шукаємо" className="grid grid-cols-2 gap-1 rounded-2xl bg-white/5 p-1">
            {MEDIA_TYPES.map((type) => {
              const selected = type === mediaType;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setMediaType(type);
                    inputRef.current?.focus();
                  }}
                  className={`h-10 rounded-xl text-sm font-semibold transition ${
                    selected ? 'bg-white text-black' : 'text-white/60 active:bg-white/10'
                  }`}
                >
                  {type === 'movie' ? '🎬 Фільм' : '📺 Серіал'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pb-6">
          {state.status === 'idle' && !isTyping && (
            <Hint
              emoji="🔎"
              title={labels.add}
              text={
                trimmed.length === 1
                  ? 'Введіть ще хоча б один символ'
                  : 'Почніть вводити назву. Тап по результату — оцінка й додавання, 👀 — «Хочу подивитись»'
              }
            />
          )}

          {isBusy && state.status !== 'success' && <SearchResultsSkeleton />}

          {state.status === 'error' && !isTyping && (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <div className="text-4xl">⚠️</div>
              <p className="mt-3 font-medium">{state.message}</p>
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="tap mt-5 flex h-11 items-center gap-2 rounded-xl bg-white/10 px-5 font-medium"
              >
                <RetryIcon width={18} height={18} /> Спробувати ще раз
              </button>
            </div>
          )}

          {state.status === 'success' && state.results.length === 0 && !isTyping && (
            <Hint emoji="🤷" title="Нічого не знайдено" text={`За запитом «${state.query}» тайтлів немає`} />
          )}

          {state.status === 'success' && state.results.length > 0 && (
            <ul className={`flex flex-col gap-0.5 px-2 transition-opacity ${isBusy ? 'opacity-50' : ''}`}>
              {state.results.map((title) => (
                <SearchResultRow
                  key={title.id}
                  title={title}
                  inTop={inTop.get(itemKey(title))}
                  inWatchlist={watchKeys.has(itemKey(title))}
                  onAdd={setPending}
                  onToggleWatch={toggleWatch}
                />
              ))}
            </ul>
          )}
        </div>
      </BottomSheet>

      {pending && (
        <AddTitleSheet
          title={pending}
          preferredListId={targetList?.id}
          onClose={() => setPending(null)}
          onAdded={({ listName, position }) => {
            hapticTap();
            onMessage(`«${pending.title}» → ${listName}, #${position}`);
          }}
        />
      )}
    </>
  );
}

function SearchResultRow({
  title,
  inTop,
  inWatchlist,
  onAdd,
  onToggleWatch,
}: {
  title: TitleSummary;
  inTop: { rank: number; rating: number | null } | undefined;
  inWatchlist: boolean;
  onAdd: (title: TitleSummary) => void;
  onToggleWatch: (title: TitleSummary) => void;
}) {
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onAdd(title)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 text-left active:bg-white/5"
      >
        <Poster path={title.posterPath} size="w342" className="h-[84px] w-14 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-medium leading-snug">{title.title}</p>
          {title.originalTitle !== title.title && <p className="truncate text-xs text-white/35">{title.originalTitle}</p>}
          <p className="mt-0.5 flex items-center gap-1 text-sm text-white/50">
            {title.year ?? '—'} ·
            <StarIcon width={13} height={13} className="text-accent" />
            {formatVote(title.voteAverage)}
          </p>
        </div>
        {inTop ? (
          <span className="shrink-0 rounded-full bg-accent/15 px-3 py-2 text-sm font-semibold text-accent">
            #{inTop.rank}
            {inTop.rating !== null && ` · ${formatRating(inTop.rating)}`}
          </span>
        ) : (
          <span className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-sm font-semibold text-black">
            <PlusIcon width={16} height={16} /> В топ
          </span>
        )}
      </button>
      {!inTop && (
        <button
          type="button"
          onClick={() => onToggleWatch(title)}
          aria-pressed={inWatchlist}
          aria-label={inWatchlist ? 'Прибрати з «Хочу подивитись»' : 'Додати в «Хочу подивитись»'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg transition active:scale-90 ${
            inWatchlist ? 'bg-white' : 'bg-white/10'
          }`}
        >
          👀
        </button>
      )}
    </li>
  );
}

function Hint({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="text-4xl">{emoji}</div>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-white/45">{text}</p>
    </div>
  );
}
