'use client';

import { useState } from 'react';
import { formatShortDate, plural } from '@/lib/format';
import { NOTE_MAX_LENGTH, type RankedItem, type UserList } from '@/lib/types';
import { itemKey, today, useTopStore } from '@/store/useTopStore';
import { SquareButton } from '../AddTitleSheet';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, TrashIcon } from '../Icons';
import { RatingInput } from '../RatingInput';

/** Моя оцінка, місце, перегляди й нотатка для тайтлу в конкретному списку */
export function MyEntry({
  lists,
  initialListId,
  mediaType,
  id,
  onRemoved,
}: {
  lists: UserList[];
  initialListId?: string;
  mediaType: RankedItem['mediaType'];
  id: number;
  onRemoved: (list: UserList, item: RankedItem, index: number) => void;
}) {
  const key = itemKey({ mediaType, id });
  const [activeId, setActiveId] = useState(
    lists.find((l) => l.id === initialListId)?.id ?? lists[0]?.id,
  );
  const list = lists.find((l) => l.id === activeId) ?? lists[0];
  const updateItem = useTopStore((s) => s.updateItem);
  const moveItem = useTopStore((s) => s.moveItem);
  const removeItem = useTopStore((s) => s.removeItem);

  if (!list) return null;
  const index = list.items.findIndex((i) => itemKey(i) === key);
  const item = list.items[index];
  if (!item) return null;

  const patch = (p: Partial<RankedItem>) => updateItem(list.id, key, p);

  return (
    <section className="space-y-5 rounded-3xl border border-white/10 bg-surface-1 p-4">
      {lists.length > 1 && (
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
          {lists.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveId(l.id)}
              className={`h-9 shrink-0 rounded-full px-3 text-sm font-semibold ${
                l.id === list.id ? 'bg-white text-black' : 'bg-white/5 text-white/60'
              }`}
            >
              {l.emoji} {l.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        <SquareButton label="Вище" disabled={index === 0} onClick={() => moveItem(list.id, index, index - 1)}>
          <ChevronUpIcon />
        </SquareButton>
        <div className="min-w-0 flex-1 text-center">
          <div className="text-3xl font-extrabold tabular-nums">
            #{index + 1}
            <span className="text-base font-medium text-white/30"> з {list.items.length}</span>
          </div>
          <p className="truncate text-xs text-white/40">
            {list.emoji} {list.name}
          </p>
        </div>
        <SquareButton
          label="Нижче"
          disabled={index === list.items.length - 1}
          onClick={() => moveItem(list.id, index, index + 1)}
        >
          <ChevronDownIcon />
        </SquareButton>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">Моя оцінка</h3>
        <RatingInput value={item.userRating} onChange={(userRating) => patch({ userRating })} />
      </div>

      <WatchDates dates={item.watchDates} onChange={(watchDates) => patch({ watchDates })} />

      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-white/40">Нотатка</h3>
        <textarea
          value={item.note}
          maxLength={NOTE_MAX_LENGTH}
          rows={3}
          placeholder="Чим запамʼятався, з ким дивилися…"
          onChange={(e) => patch({ note: e.target.value })}
          className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 p-3 text-base text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
        />
      </div>

      <button
        type="button"
        onClick={() => {
          const removed = removeItem(list.id, key);
          if (removed) onRemoved(list, removed.item, removed.index);
        }}
        className="tap flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-red-500/30 text-sm font-medium text-red-400"
      >
        <TrashIcon width={18} height={18} /> Прибрати зі списку «{list.name}»
      </button>
    </section>
  );
}

export function WatchDates({ dates, onChange }: { dates: string[]; onChange: (dates: string[]) => void }) {
  const [custom, setCustom] = useState(today());
  const sorted = [...dates].sort().reverse();
  const add = (date: string) => onChange([...dates, date]);
  const remove = (date: string) => {
    const i = dates.indexOf(date);
    if (i !== -1) onChange([...dates.slice(0, i), ...dates.slice(i + 1)]);
  };

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/40">Перегляди</h3>
        <span className="text-sm text-white/50">
          {dates.length
            ? `${dates.length} ${plural(dates.length, ['раз', 'рази', 'разів'])}`
            : 'ще не записано'}
        </span>
      </div>
      {sorted.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {sorted.map((d, i) => (
            <li key={`${d}-${i}`} className="flex items-center gap-1 rounded-full bg-white/5 py-1 pl-3 pr-1 text-sm">
              👁 {formatShortDate(d)}
              <button
                type="button"
                onClick={() => remove(d)}
                aria-label={`Видалити перегляд ${formatShortDate(d)}`}
                className="flex h-7 w-7 items-center justify-center rounded-full text-white/40 active:bg-white/10"
              >
                <CloseIcon width={14} height={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => add(today())}
          className="tap h-11 flex-1 rounded-xl bg-white/10 text-sm font-semibold"
        >
          + Переглянув сьогодні
        </button>
        <input
          type="date"
          value={custom}
          max={today()}
          onChange={(e) => setCustom(e.target.value)}
          aria-label="Інша дата"
          className="h-11 rounded-xl bg-white/5 px-2 text-sm text-white [color-scheme:dark]"
        />
        <button
          type="button"
          onClick={() => custom && add(custom)}
          aria-label="Додати перегляд з обраною датою"
          className="tap h-11 w-11 rounded-xl bg-white/10 text-lg font-bold"
        >
          +
        </button>
      </div>
    </div>
  );
}
