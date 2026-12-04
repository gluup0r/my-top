'use client';

import { useEffect, useRef } from 'react';
import type { UserList } from '@/lib/types';
import { WATCHLIST_ID } from '@/store/useTopStore';
import { PlusIcon } from './Icons';

interface TabSwitcherProps {
  lists: UserList[];
  watchlistCount: number;
  activeId: string;
  onChange: (id: string) => void;
  onCreate: () => void;
}

/** Вкладки-«чипси» зі списками: Фільми, Серіали, власні списки, «Хочу подивитись» */
export function TabSwitcher({ lists, watchlistCount, activeId, onChange, onCreate }: TabSwitcherProps) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeId]);

  const tabs = [
    ...lists.map((l) => ({ id: l.id, label: l.name, emoji: l.emoji, count: l.items.length })),
    { id: WATCHLIST_ID, label: 'Хочу подивитись', emoji: '👀', count: watchlistCount },
  ];

  return (
    <div role="tablist" aria-label="Списки" className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4">
      {tabs.map((t) => {
        const selected = t.id === activeId;
        return (
          <button
            key={t.id}
            ref={selected ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.id)}
            className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition ${
              selected ? 'bg-accent text-black shadow-lg shadow-accent/20' : 'bg-white/5 text-white/70 active:bg-white/10'
            }`}
          >
            <span aria-hidden="true">{t.emoji}</span>
            {t.label}
            <span className={`min-w-5 rounded-full px-1.5 text-xs tabular-nums ${selected ? 'bg-black/15' : 'bg-white/10'}`}>
              {t.count}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onCreate}
        aria-label="Створити список"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-white/20 text-white/60"
      >
        <PlusIcon width={18} height={18} />
      </button>
    </div>
  );
}
