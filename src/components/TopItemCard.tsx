'use client';

import { memo, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formatRating, formatVote } from '@/lib/format';
import type { RankedItem } from '@/lib/types';
import { itemKey } from '@/store/useTopStore';
import { ChevronDownIcon, ChevronUpIcon, GripIcon, StarIcon, TrashIcon } from './Icons';
import { Poster } from './Poster';

interface CardProps {
  item: RankedItem;
  rank: number;
  isFirst: boolean;
  isLast: boolean;
  /** false — під час фільтрації: без перетягування і стрілок */
  reorderable: boolean;
  onOpen: (item: RankedItem) => void;
  onMove: (key: string, direction: -1 | 1) => void;
  onRemove: (key: string) => void;
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) return 'bg-accent text-black';
  if (rank === 2) return 'bg-zinc-300 text-black';
  if (rank === 3) return 'bg-orange-400 text-black';
  return 'bg-black/75 text-white';
}

function ActionButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-10 w-10 items-center justify-center rounded-xl transition active:scale-90 disabled:opacity-20 ${
        danger ? 'text-red-400 active:bg-red-500/15' : 'text-white/70 active:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}

interface DragBindings {
  setNodeRef?: Ref<HTMLLIElement>;
  setActivatorNodeRef?: Ref<HTMLButtonElement>;
  handleProps?: HTMLAttributes<HTMLButtonElement>;
  style?: CSSProperties;
  isDragging?: boolean;
}

function CardView({ item, rank, isFirst, isLast, reorderable, onOpen, onMove, onRemove, drag }: CardProps & { drag?: DragBindings }) {
  const key = itemKey(item);
  const views = item.watchDates.length;

  return (
    <li
      ref={drag?.setNodeRef}
      style={drag?.style}
      className={`relative flex items-stretch gap-1 rounded-2xl border p-1.5 ${
        drag?.isDragging
          ? 'z-20 border-accent/60 bg-surface-2 shadow-2xl shadow-black/60'
          : 'border-white/5 bg-surface-1'
      }`}
    >
      {reorderable && (
        <button
          type="button"
          ref={drag?.setActivatorNodeRef}
          {...drag?.handleProps}
          aria-label={`Перетягнути «${item.title}», позиція ${rank}`}
          className="flex w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-white/30 active:cursor-grabbing active:bg-white/10"
        >
          <GripIcon />
        </button>
      )}

      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-xl p-0.5 text-left active:bg-white/5"
      >
        <div className="relative">
          <Poster path={item.posterPath} size="w342" className="h-[108px] w-[72px] rounded-lg" />
          <span
            className={`absolute left-1 top-1 rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums shadow ${rankBadgeClass(rank)}`}
          >
            #{rank}
          </span>
        </div>

        <div className="min-w-0 flex-1 py-1">
          <h3 className="line-clamp-2 font-semibold leading-snug">{item.title}</h3>
          <p className="mt-0.5 text-sm text-white/45">
            {item.mediaType === 'tv' ? '📺 ' : ''}
            {item.year ?? '—'} · TMDB {formatVote(item.voteAverage)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {item.userRating !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-base font-bold tabular-nums text-accent">
                <StarIcon width={15} height={15} /> {formatRating(item.userRating)}
                <span className="text-xs font-medium text-accent/60">/10</span>
              </span>
            ) : (
              <span className="text-xs text-white/30">Без оцінки</span>
            )}
            {views > 1 && <span className="text-xs text-white/40">👁 ×{views}</span>}
          </div>
          {item.note && <p className="mt-1 line-clamp-2 text-xs italic text-white/50">«{item.note}»</p>}
        </div>
      </button>

      <div className="flex shrink-0 flex-col justify-center gap-0.5">
        {reorderable && (
          <>
            <ActionButton label="Перемістити вище" disabled={isFirst} onClick={() => onMove(key, -1)}>
              <ChevronUpIcon />
            </ActionButton>
            <ActionButton label="Перемістити нижче" disabled={isLast} onClick={() => onMove(key, 1)}>
              <ChevronDownIcon />
            </ActionButton>
          </>
        )}
        <ActionButton label="Видалити зі списку" danger onClick={() => onRemove(key)}>
          <TrashIcon width={18} height={18} />
        </ActionButton>
      </div>
    </li>
  );
}

/** Картка з підтримкою drag-and-drop (лише всередині SortableContext) */
export const SortableTopItemCard = memo(function SortableTopItemCard(props: CardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: itemKey(props.item) });
  return (
    <CardView
      {...props}
      drag={{
        setNodeRef,
        setActivatorNodeRef,
        handleProps: { ...attributes, ...listeners } as HTMLAttributes<HTMLButtonElement>,
        style: { transform: CSS.Transform.toString(transform), transition },
        isDragging,
      }}
    />
  );
});

/** Картка без перетягування (режим фільтрації) */
export const TopItemCard = memo(function TopItemCard(props: CardProps) {
  return <CardView {...props} />;
});
