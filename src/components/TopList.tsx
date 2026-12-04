'use client';

import { useCallback, useMemo } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { RankedEntry } from '@/lib/filters';
import { hapticTap } from '@/lib/native';
import type { RankedItem } from '@/lib/types';
import { itemKey, useTopStore } from '@/store/useTopStore';
import { SortableTopItemCard, TopItemCard } from './TopItemCard';

interface TopListProps {
  listId: string;
  entries: RankedEntry[];
  /** false під час фільтрації — порядок змінювати не можна */
  reorderable: boolean;
  onOpen: (item: RankedItem) => void;
  onRemove: (key: string) => void;
}

export function TopList({ listId, entries, reorderable, onOpen, onRemove }: TopListProps) {
  const moveItem = useTopStore((s) => s.moveItem);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = useMemo(() => entries.map((e) => itemKey(e.item)), [entries]);

  const indexOf = useCallback(
    (key: string) => useTopStore.getState().lists.find((l) => l.id === listId)?.items.findIndex((i) => itemKey(i) === key) ?? -1,
    [listId],
  );

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id) return;
      moveItem(listId, indexOf(String(active.id)), indexOf(String(over.id)));
    },
    [moveItem, listId, indexOf],
  );

  const handleMove = useCallback(
    (key: string, direction: -1 | 1) => {
      const from = indexOf(key);
      moveItem(listId, from, from + direction);
    },
    [moveItem, listId, indexOf],
  );

  const total = entries.length;

  if (!reorderable) {
    return (
      <ol className="flex flex-col gap-2">
        {entries.map(({ item, rank }) => (
          <TopItemCard
            key={itemKey(item)}
            item={item}
            rank={rank}
            isFirst
            isLast
            reorderable={false}
            onOpen={onOpen}
            onMove={handleMove}
            onRemove={onRemove}
          />
        ))}
      </ol>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragStart={() => hapticTap()}
      onDragEnd={handleDragEnd}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Щоб підхопити елемент, натисніть пробіл або Enter. Стрілками змініть позицію, пробілом — відпустіть, Escape — скасувати.',
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col gap-2">
          {entries.map(({ item, rank }, index) => (
            <SortableTopItemCard
              key={ids[index]}
              item={item}
              rank={rank}
              isFirst={index === 0}
              isLast={index === total - 1}
              reorderable
              onOpen={onOpen}
              onMove={handleMove}
              onRemove={onRemove}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
