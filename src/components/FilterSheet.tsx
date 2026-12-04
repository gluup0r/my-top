'use client';

import { useMemo, type ReactNode } from 'react';
import { EMPTY_FILTERS, type ListFilters } from '@/lib/filters';
import { genreName } from '@/lib/genres';
import type { RankedItem, UserList } from '@/lib/types';
import { BottomSheet } from './BottomSheet';

interface FilterSheetProps {
  list: UserList;
  filters: ListFilters;
  onChange: (f: ListFilters) => void;
  onClose: () => void;
  resultCount: number;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 rounded-full px-3 text-sm font-medium transition ${
        active ? 'bg-accent text-black' : 'bg-white/5 text-white/70 active:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}

function collectGenres(items: RankedItem[]) {
  const counts = new Map<number, number>();
  for (const i of items) for (const g of i.genreIds) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function FilterSheet({ list, filters, onChange, onClose, resultCount }: FilterSheetProps) {
  const genres = useMemo(() => collectGenres(list.items), [list.items]);
  const decades = useMemo(() => {
    const set = new Set<number>();
    for (const i of list.items) {
      const y = Number(i.year);
      if (y) set.add(Math.floor(y / 10) * 10);
    }
    return [...set].sort((a, b) => b - a);
  }, [list.items]);

  const set = (patch: Partial<ListFilters>) => onChange({ ...filters, ...patch });
  const toggleGenre = (id: number) =>
    set({ genreIds: filters.genreIds.includes(id) ? filters.genreIds.filter((g) => g !== id) : [...filters.genreIds, id] });

  return (
    <BottomSheet open onClose={onClose} title="Фільтри">
      <div className="space-y-6 px-4 pb-6">
        {list.kind === 'mixed' && (
          <Group title="Тип">
            <Chip active={filters.mediaType === null} onClick={() => set({ mediaType: null })}>Усі</Chip>
            <Chip active={filters.mediaType === 'movie'} onClick={() => set({ mediaType: 'movie' })}>🎬 Фільми</Chip>
            <Chip active={filters.mediaType === 'tv'} onClick={() => set({ mediaType: 'tv' })}>📺 Серіали</Chip>
          </Group>
        )}

        <Group title="Моя оцінка від">
          {[null, 6, 7, 8, 9, 9.5].map((v) => (
            <Chip key={String(v)} active={filters.minRating === v} onClick={() => set({ minRating: v })}>
              {v === null ? 'Будь-яка' : `★ ${v}+`}
            </Chip>
          ))}
        </Group>

        {genres.length > 0 ? (
          <Group title="Жанри">
            {genres.map(([id, count]) => (
              <Chip key={id} active={filters.genreIds.includes(id)} onClick={() => toggleGenre(id)}>
                {genreName(id)} <span className="opacity-50">{count}</span>
              </Chip>
            ))}
          </Group>
        ) : (
          <p className="text-sm text-white/40">
            Жанри зʼявляться після відкриття тайтлів або сторінки статистики (дані підтягуються з TMDB).
          </p>
        )}

        {decades.length > 0 && (
          <Group title="Роки">
            <Chip active={filters.decade === null} onClick={() => set({ decade: null })}>Усі</Chip>
            {decades.map((d) => (
              <Chip key={d} active={filters.decade === d} onClick={() => set({ decade: d })}>
                {d}-ті
              </Chip>
            ))}
          </Group>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...EMPTY_FILTERS, query: filters.query })}
            className="tap h-12 rounded-2xl bg-white/10 font-semibold"
          >
            Скинути
          </button>
          <button type="button" onClick={onClose} className="tap h-12 rounded-2xl bg-accent font-bold text-black">
            Показати {resultCount}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-sm font-semibold uppercase tracking-wide text-white/40">{title}</h3>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  );
}
