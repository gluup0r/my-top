'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { formatRating, formatVote } from '@/lib/format';
import { NOTE_MAX_LENGTH, type RankedItem, type TitleSummary } from '@/lib/types';
import { builtinListId, insertIndexForRating, itemKey, listAccepts, today, useTopStore } from '@/store/useTopStore';
import { BottomSheet } from './BottomSheet';
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, StarIcon } from './Icons';
import { Poster } from './Poster';
import { RatingInput } from './RatingInput';

interface AddTitleSheetProps {
  title: TitleSummary;
  /** Список за замовчуванням (наприклад, відкрита вкладка) */
  preferredListId?: string;
  onClose: () => void;
  onAdded?: (info: { listName: string; position: number }) => void;
}

/**
 * Додавання тайтлу: список → оцінка (IMDb-формат 1.0–10.0) → місце (за оцінкою, можна змінити)
 * → дата перегляду → нотатка.
 */
export function AddTitleSheet({ title, preferredListId, onClose, onAdded }: AddTitleSheetProps) {
  const allLists = useTopStore((s) => s.lists);
  const addItem = useTopStore((s) => s.addItem);
  const key = itemKey(title);

  // Списки, куди цей тайтл можна додати (підходить тип і його там ще немає)
  const lists = useMemo(
    () => allLists.filter((l) => listAccepts(l, title.mediaType) && !l.items.some((i) => itemKey(i) === key)),
    [allLists, title.mediaType, key],
  );

  const initialListId =
    lists.find((l) => l.id === preferredListId)?.id ??
    lists.find((l) => l.id === builtinListId(title.mediaType))?.id ??
    lists[0]?.id;

  const [listId, setListId] = useState(initialListId);
  const [rating, setRating] = useState<number | null>(8);
  const [note, setNote] = useState('');
  const [watched, setWatched] = useState(false);
  const [watchDate, setWatchDate] = useState(today());
  const [manualPosition, setManualPosition] = useState<number | null>(null);

  const list = lists.find((l) => l.id === listId);
  const items = list?.items ?? [];
  const maxPosition = items.length + 1;
  const autoPosition = insertIndexForRating(items, rating) + 1;
  const position = Math.min(manualPosition ?? autoPosition, maxPosition);
  const changePosition = (delta: number) => setManualPosition(Math.min(maxPosition, Math.max(1, position + delta)));

  const confirm = () => {
    if (!list) return;
    const result = addItem(list.id, title, {
      rating,
      note: note.trim(),
      position,
      watchDate: watched ? watchDate : null,
    });
    if (result !== null) onAdded?.({ listName: `${list.emoji} ${list.name}`, position: result });
    onClose();
  };

  return (
    <BottomSheet open onClose={onClose} title="Додати в топ">
      <div className="space-y-6 px-4 pb-6">
        <section className="flex gap-3">
          <Poster path={title.posterPath} size="w342" className="h-[96px] w-16 rounded-lg" />
          <div className="min-w-0 flex-1 py-0.5">
            <p className="line-clamp-2 text-lg font-semibold leading-snug">{title.title}</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-white/50">
              {title.mediaType === 'movie' ? '🎬 Фільм' : '📺 Серіал'} · {title.year ?? '—'} ·
              <StarIcon width={13} height={13} className="text-accent" />
              {formatVote(title.voteAverage)}
            </p>
          </div>
        </section>

        {!list ? (
          <p className="rounded-2xl bg-white/5 p-4 text-center text-white/60">
            Цей тайтл уже є в усіх відповідних списках.
          </p>
        ) : (
          <>
            {lists.length > 1 && (
              <Field label="Список">
                <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
                  {lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setListId(l.id);
                        setManualPosition(null);
                      }}
                      className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                        l.id === listId ? 'bg-white text-black' : 'bg-white/5 text-white/70'
                      }`}
                    >
                      {l.emoji} {l.name}
                    </button>
                  ))}
                </div>
              </Field>
            )}

            <Field label="Моя оцінка">
              <RatingInput value={rating} onChange={setRating} />
            </Field>

            {items.length > 0 && (
              <Field
                label="Місце в топі"
                right={
                  manualPosition !== null ? (
                    <button
                      type="button"
                      onClick={() => setManualPosition(null)}
                      className="px-2 py-1 text-sm text-accent underline"
                    >
                      За оцінкою (#{autoPosition})
                    </button>
                  ) : (
                    <span className="text-xs text-white/35">за оцінкою</span>
                  )
                }
              >
                <div className="flex items-center gap-3">
                  <SquareButton label="Вище" disabled={position <= 1} onClick={() => changePosition(-1)}>
                    <ChevronUpIcon />
                  </SquareButton>
                  <div className="min-w-0 flex-1 rounded-2xl bg-white/5 px-3 py-2 text-center">
                    <div className="text-3xl font-extrabold tabular-nums">
                      #{position}
                      <span className="text-base font-medium text-white/30"> з {maxPosition}</span>
                    </div>
                    <Neighbor prefix="після" item={items[position - 2]} />
                    <Neighbor prefix="перед" item={items[position - 1]} />
                  </div>
                  <SquareButton label="Нижче" disabled={position >= maxPosition} onClick={() => changePosition(1)}>
                    <ChevronDownIcon />
                  </SquareButton>
                </div>
              </Field>
            )}

            <Field label="Перегляд">
              <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-white/5 px-4 py-2">
                <input
                  type="checkbox"
                  checked={watched}
                  onChange={(e) => setWatched(e.target.checked)}
                  className="h-5 w-5 accent-[#fbbf24]"
                />
                <span className="flex-1 text-sm">Записати дату перегляду</span>
                {watched && (
                  <input
                    type="date"
                    value={watchDate}
                    max={today()}
                    onChange={(e) => setWatchDate(e.target.value || today())}
                    className="rounded-lg bg-white/10 px-2 py-1 text-sm text-white [color-scheme:dark]"
                  />
                )}
              </label>
            </Field>

            <Field label="Нотатка (необовʼязково)">
              <textarea
                value={note}
                maxLength={NOTE_MAX_LENGTH}
                rows={2}
                placeholder="Чим запамʼятався…"
                onChange={(e) => setNote(e.target.value)}
                className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 p-3 text-base text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
              />
            </Field>

            <button
              type="button"
              onClick={confirm}
              className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-bold text-black shadow-xl shadow-accent/20"
            >
              <PlusIcon /> Додати на місце #{position}
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

function Field({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/40">{label}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Neighbor({ prefix, item }: { prefix: string; item: RankedItem | undefined }) {
  if (!item) return null;
  return (
    <p className="truncate text-xs text-white/40">
      {prefix} «{item.title}»{item.userRating !== null && ` · ★ ${formatRating(item.userRating)}`}
    </p>
  );
}

export function SquareButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 transition active:scale-90 active:bg-white/20 disabled:opacity-25"
    >
      {children}
    </button>
  );
}
