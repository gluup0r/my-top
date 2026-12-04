'use client';

import { useRef, type ChangeEvent } from 'react';
import { exportBackup, parseBackup } from '@/lib/backup';
import { IS_MOBILE_BUILD } from '@/lib/platform';
import type { AppData } from '@/lib/types';
import { getAppData, useTopStore } from '@/store/useTopStore';
import { BottomSheet } from './BottomSheet';
import { DownloadIcon, UploadIcon } from './Icons';
import type { ToastData } from './Toast';

const totalTitles = (d: AppData) => d.lists.reduce((sum, l) => sum + l.items.length, 0);

export function BackupSheet({ onClose, onToast }: { onClose: () => void; onToast: (t: Omit<ToastData, 'id'>) => void }) {
  const lists = useTopStore((s) => s.lists);
  const watchlistCount = useTopStore((s) => s.watchlist.length);
  const replaceData = useTopStore((s) => s.replaceData);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      const result = await exportBackup(getAppData());
      if (result === 'downloaded') onToast({ message: 'Резервну копію збережено в «Завантаження»' });
      if (result === 'shared') onToast({ message: 'Резервну копію збережено' });
    } catch {
      onToast({ message: 'Не вдалося створити файл резервної копії' });
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = parseBackup(await file.text());
      const confirmed = window.confirm(
        `Відновити ${imported.lists.length} списків (${totalTitles(imported)} тайтлів) і ${imported.watchlist.length} у «Хочу подивитись»?\n\nПоточні дані буде замінено.`,
      );
      if (!confirmed) return;
      replaceData(imported);
      onToast({ message: 'Дані відновлено з резервної копії' });
      onClose();
    } catch (err) {
      onToast({ message: err instanceof Error ? err.message : 'Не вдалося прочитати файл' });
    }
  };

  return (
    <BottomSheet open onClose={onClose} title="Резервна копія">
      <div className="space-y-4 px-4 pb-8">
        <p className="text-sm leading-relaxed text-white/50">
          Дані зберігаються на цьому пристрої. Зробіть резервну копію, щоб не втратити їх після видалення застосунку або
          при переході на інший телефон (або увімкніть синхронізацію в меню).
        </p>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat value={lists.length} label="списків" />
          <Stat value={totalTitles({ lists, watchlist: [] })} label="тайтлів" />
          <Stat value={watchlistCount} label="👀 у планах" />
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-semibold text-black"
        >
          <DownloadIcon /> Експортувати в JSON
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white/10 font-semibold"
        >
          <UploadIcon /> Відновити з JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          // Файловий менеджер Android часто не знає MIME для .json — у застосунку не фільтруємо
          accept={IS_MOBILE_BUILD ? undefined : 'application/json,.json'}
          className="hidden"
          onChange={handleFile}
        />
      </div>
    </BottomSheet>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-white/40">{label}</div>
    </div>
  );
}
