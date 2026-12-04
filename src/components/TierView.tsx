'use client';

import { formatRating } from '@/lib/format';
import type { RankedEntry } from '@/lib/filters';
import type { RankedItem } from '@/lib/types';
import { itemKey } from '@/store/useTopStore';
import { Poster } from './Poster';

/** Тири будуються з оцінок: змінив оцінку — тайтл переїхав у інший тир */
export const TIERS = [
  { id: 'S', min: 9, label: 'S', hint: '9–10', className: 'bg-rose-500' },
  { id: 'A', min: 8, label: 'A', hint: '8–8.9', className: 'bg-orange-400' },
  { id: 'B', min: 7, label: 'B', hint: '7–7.9', className: 'bg-amber-300' },
  { id: 'C', min: 6, label: 'C', hint: '6–6.9', className: 'bg-lime-400' },
  { id: 'D', min: 0, label: 'D', hint: '< 6', className: 'bg-sky-400' },
] as const;

export function tierOf(rating: number | null): string {
  if (rating === null) return '?';
  return TIERS.find((t) => rating >= t.min)?.id ?? 'D';
}

export function TierView({ entries, onOpen }: { entries: RankedEntry[]; onOpen: (item: RankedItem) => void }) {
  const rows = [
    ...TIERS.map((t) => ({ ...t, entries: entries.filter((e) => tierOf(e.item.userRating) === t.id) })),
    {
      id: '?',
      label: '?',
      hint: 'без оцінки',
      className: 'bg-white/20',
      entries: entries.filter((e) => e.item.userRating === null),
    },
  ].filter((r) => r.id !== '?' || r.entries.length);

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <section key={row.id} className="flex overflow-hidden rounded-2xl border border-white/5 bg-surface-1">
          <div className={`flex w-14 shrink-0 flex-col items-center justify-center text-black ${row.className}`}>
            <span className="text-3xl font-black leading-none">{row.label}</span>
            <span className="mt-1 text-[10px] font-semibold opacity-70">{row.hint}</span>
          </div>
          <div className="grid min-h-[96px] flex-1 grid-cols-4 gap-1.5 p-1.5">
            {row.entries.map(({ item, rank }) => (
              <button
                key={itemKey(item)}
                type="button"
                onClick={() => onOpen(item)}
                className="relative text-left active:opacity-70"
                aria-label={`${item.title}, місце ${rank}`}
              >
                <Poster path={item.posterPath} size="w342" className="aspect-[2/3] w-full rounded-lg" />
                {item.userRating !== null && (
                  <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1 text-[11px] font-bold text-accent">
                    {formatRating(item.userRating)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
