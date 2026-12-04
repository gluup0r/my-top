'use client';

import { useMemo } from 'react';
import { formatRating, formatVote } from '@/lib/format';
import type { TitleSummary } from '@/lib/types';
import { itemKey, useTopStore } from '@/store/useTopStore';
import { PlusIcon, StarIcon } from '../Icons';
import { Poster } from '../Poster';

/** Моя оцінка тайтлу (перша знайдена в списках) — для бейджів у стрічках */
export function useMyRating(title: { mediaType: TitleSummary['mediaType']; id: number }) {
  const lists = useTopStore((s) => s.lists);
  const key = itemKey(title);
  return useMemo(() => {
    for (const l of lists) {
      const item = l.items.find((i) => itemKey(i) === key);
      if (item) return { rating: item.userRating };
    }
    return null;
  }, [lists, key]);
}

/** Вертикальна картка-постер для горизонтальних стрічок */
export function TitleCard({
  title,
  subtitle,
  onOpen,
  onAdd,
}: {
  title: TitleSummary;
  subtitle?: string;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const mine = useMyRating(title);
  return (
    <div className="relative w-[112px] shrink-0 snap-start">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <Poster path={title.posterPath} size="w342" className="h-[168px] w-[112px] rounded-xl" />
        <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-tight">{title.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-white/45">
          {subtitle ?? title.year ?? '—'}
          {!subtitle && title.voteAverage > 0 && (
            <>
              {' '}
              · <StarIcon width={10} height={10} className="text-accent" /> {formatVote(title.voteAverage)}
            </>
          )}
        </p>
      </button>
      {mine ? (
        <span className="absolute right-1.5 top-1.5 rounded-lg bg-accent px-1.5 py-0.5 text-xs font-bold text-black shadow">
          {mine.rating !== null ? `★ ${formatRating(mine.rating)}` : '✓'}
        </span>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Додати «${title.title}» в топ`}
          className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-accent shadow backdrop-blur active:scale-90"
        >
          <PlusIcon width={18} height={18} />
        </button>
      )}
    </div>
  );
}
