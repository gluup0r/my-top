'use client';

import { useState } from 'react';
import { countLabel } from '@/lib/format';
import type { ListKind, UserList } from '@/lib/types';
import { useTopStore } from '@/store/useTopStore';
import { BottomSheet } from './BottomSheet';
import { TrashIcon } from './Icons';
import type { ToastData } from './Toast';
import { Segmented } from './ui';

const EMOJIS = ['⭐', '🏆', '🍥', '🎃', '👻', '💖', '🧸', '🚀', '🎄', '🔥', '🍿', '🎌', '🦸', '😂', '🕵️', '🎵'];

function countText(list: UserList) {
  if (list.kind === 'mixed') return `${list.items.length} тайтл.`;
  return countLabel(list.kind, list.items.length);
}

/** Створення, перейменування та видалення власних списків */
export function ListsManagerSheet({
  startWithCreate = false,
  onClose,
  onToast,
}: {
  startWithCreate?: boolean;
  onClose: () => void;
  onToast: (t: Omit<ToastData, 'id'>) => void;
}) {
  const lists = useTopStore((s) => s.lists);
  const createList = useTopStore((s) => s.createList);
  const updateList = useTopStore((s) => s.updateList);
  const deleteList = useTopStore((s) => s.deleteList);
  const restoreList = useTopStore((s) => s.restoreList);

  const [editing, setEditing] = useState<string | 'new' | null>(startWithCreate ? 'new' : null);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('⭐');
  const [kind, setKind] = useState<ListKind>('mixed');

  const startEdit = (list: UserList | null) => {
    setEditing(list ? list.id : 'new');
    setName(list?.name ?? '');
    setEmoji(list?.emoji ?? '⭐');
    setKind(list?.kind ?? 'mixed');
  };

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editing === 'new') {
      createList(trimmed, emoji, kind);
      onToast({ message: `Список «${trimmed}» створено` });
      onClose();
      return;
    }
    if (editing) updateList(editing, { name: trimmed, emoji });
    setEditing(null);
  };

  const remove = (list: UserList) => {
    if (list.items.length && !window.confirm(`Видалити список «${list.name}» разом із ${list.items.length} тайтлами?`)) {
      return;
    }
    const index = lists.findIndex((l) => l.id === list.id);
    const removed = deleteList(list.id);
    if (removed) {
      onToast({ message: `Список «${list.name}» видалено`, actionLabel: 'Скасувати', onAction: () => restoreList(removed, index) });
    }
  };

  return (
    <BottomSheet open onClose={onClose} title={editing === 'new' ? 'Новий список' : 'Мої списки'}>
      <div className="space-y-4 px-4 pb-6">
        {editing ? (
          <div className="space-y-4">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Назва, напр. «Топ аніме»"
              className="h-12 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-base text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`h-11 w-11 rounded-xl text-xl ${emoji === e ? 'bg-accent' : 'bg-white/5'}`}
                >
                  {e}
                </button>
              ))}
            </div>
            {editing === 'new' && (
              <div>
                <p className="mb-2 text-sm text-white/40">Що буде в списку</p>
                <Segmented
                  label="Тип списку"
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: 'mixed', label: 'Усе' },
                    { value: 'movie', label: '🎬 Фільми' },
                    { value: 'tv', label: '📺 Серіали' },
                  ]}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => (editing === 'new' && startWithCreate ? onClose() : setEditing(null))}
                className="tap h-12 rounded-2xl bg-white/10 font-semibold"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!name.trim()}
                className="tap h-12 rounded-2xl bg-accent font-bold text-black disabled:opacity-40"
              >
                {editing === 'new' ? 'Створити' : 'Зберегти'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <ul className="space-y-1.5">
              {lists.map((l) => (
                <li key={l.id} className="flex items-center gap-2 rounded-2xl bg-white/5 p-1.5 pl-3">
                  <span className="text-2xl">{l.emoji}</span>
                  <button type="button" onClick={() => startEdit(l)} className="min-w-0 flex-1 py-1.5 text-left">
                    <p className="truncate font-semibold">{l.name}</p>
                    <p className="text-xs text-white/40">
                      {countText(l)}
                      {l.builtin && ' · основний'}
                    </p>
                  </button>
                  {!l.builtin && (
                    <button
                      type="button"
                      onClick={() => remove(l)}
                      aria-label={`Видалити «${l.name}»`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-red-400 active:bg-red-500/15"
                    >
                      <TrashIcon width={18} height={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => startEdit(null)}
              className="tap h-12 w-full rounded-2xl bg-accent font-bold text-black"
            >
              + Новий список
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
