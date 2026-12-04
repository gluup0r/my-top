'use client';

import { useState } from 'react';
import { buildShareText, copyText } from '@/lib/share';
import { renderTopImage, shareImage } from '@/lib/shareImage';
import type { UserList } from '@/lib/types';
import { BottomSheet } from './BottomSheet';
import { CopyIcon } from './Icons';
import type { ToastData } from './Toast';
import { Spinner } from './ui';

export function ShareSheet({
  list,
  onClose,
  onToast,
}: {
  list: UserList;
  onClose: () => void;
  onToast: (t: Omit<ToastData, 'id'>) => void;
}) {
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    const ok = await copyText(buildShareText(list, list.items));
    onToast({ message: ok ? 'Список скопійовано — вставляйте в Telegram' : 'Не вдалося скопіювати' });
    onClose();
  };

  const image = async () => {
    setBusy(true);
    try {
      const blob = await renderTopImage(list);
      const result = await shareImage(blob, `my-top-${list.id}.png`);
      if (result === 'downloaded') onToast({ message: 'Картинку збережено в «Завантаження»' });
      if (result !== 'cancelled') onClose();
    } catch {
      onToast({ message: 'Не вдалося створити картинку' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet open onClose={onClose} title="Поділитися топом">
      <div className="space-y-2 px-4 pb-6">
        <button
          type="button"
          onClick={image}
          disabled={busy}
          className="tap flex h-16 w-full items-center gap-3 rounded-2xl bg-accent px-4 text-left font-bold text-black disabled:opacity-60"
        >
          <span className="text-2xl">🖼</span>
          <span className="flex-1">
            Картинкою для сторіс
            <span className="block text-xs font-medium opacity-70">Топ-10 з постерами, 1080×1920</span>
          </span>
          {busy && <Spinner className="h-5 w-5 border-black/20 border-t-black" />}
        </button>
        <button
          type="button"
          onClick={copy}
          className="tap flex h-16 w-full items-center gap-3 rounded-2xl bg-white/10 px-4 text-left font-semibold"
        >
          <CopyIcon /> Скопіювати текстом
          <span className="ml-auto text-xs font-normal text-white/40">для Telegram</span>
        </button>
      </div>
    </BottomSheet>
  );
}
