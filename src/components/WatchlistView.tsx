'use client';

import { formatVote } from '@/lib/format';
import type { WatchItem } from '@/lib/types';
import { itemKey } from '@/store/useTopStore';
import { CloseIcon, PlusIcon, StarIcon } from './Icons';
import { Poster } from './Poster';

interface WatchlistViewProps {
  items: WatchItem[];
  onOpen: (item: WatchItem) => void;
  onWatched: (item: WatchItem) => void;
  onRemove: (item: WatchItem) => void;
  onAdd: () => void;
}

/** «Хочу подивитись»: після перегляду — «✓ Переглянув» → оцінка → у топ */
export function WatchlistView({ items, onOpen, onWatched, onRemove, onAdd }: WatchlistViewProps) {
  if (!items.length) {
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/5 text-5xl">👀</div>
        <h2 className="mt-5 text-xl font-semibold">Поки нічого не заплановано</h2>
        <p className="mt-2 max-w-xs text-white/50">
          Додавайте сюди фільми й серіали кнопкою 👀 у пошуку або на сторінці тайтлу. Після перегляду — один дотик, і він
          у топі з оцінкою.
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="tap mt-7 flex h-12 items-center gap-2 rounded-2xl bg-accent px-6 font-semibold text-black"
        >
          <PlusIcon /> Знайти тайтл
        </button>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={itemKey(item)} className="flex items-center gap-2 rounded-2xl border border-white/5 bg-surface-1 p-1.5">
          <button
            type="button"
            onClick={() => onOpen(item)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-0.5 text-left active:bg-white/5"
          >
            <Poster path={item.posterPath} size="w342" className="h-[84px] w-14 rounded-lg" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold leading-snug">{item.title}</p>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-white/45">
                {item.mediaType === 'movie' ? '🎬' : '📺'} {item.year ?? '—'} ·
                <StarIcon width={12} height={12} className="text-accent" /> {formatVote(item.voteAverage)}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onWatched(item)}
            className="tap h-11 shrink-0 rounded-xl bg-accent px-3 text-sm font-bold text-black"
          >
            ✓ Переглянув
          </button>
          <button
            type="button"
            onClick={() => onRemove(item)}
            aria-label={`Прибрати «${item.title}»`}
            className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-white/40 active:bg-white/10"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </li>
      ))}
    </ul>
  );
}
