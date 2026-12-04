'use client';

import { BottomSheet } from './BottomSheet';

export type MenuAction = 'stats' | 'lists' | 'backup' | 'import' | 'sync';

const ITEMS: { action: MenuAction; emoji: string; title: string; text: string }[] = [
  { action: 'stats', emoji: '📊', title: 'Статистика', text: 'Середня оцінка, жанри, години переглядів' },
  { action: 'lists', emoji: '🗂', title: 'Мої списки', text: 'Створити, перейменувати, видалити' },
  { action: 'import', emoji: '📥', title: 'Імпорт з IMDb / Letterboxd', text: 'Завантажити CSV зі своїми оцінками' },
  { action: 'sync', emoji: '☁️', title: 'Синхронізація', text: 'Однакові топи на телефоні й компʼютері' },
  { action: 'backup', emoji: '💾', title: 'Резервна копія', text: 'Експорт та імпорт JSON-файлу' },
];

export function MenuSheet({ onSelect, onClose }: { onSelect: (a: MenuAction) => void; onClose: () => void }) {
  return (
    <BottomSheet open onClose={onClose} title="Меню">
      <ul className="space-y-1 px-2 pb-6">
        {ITEMS.map((item) => (
          <li key={item.action}>
            <button
              type="button"
              onClick={() => onSelect(item.action)}
              className="flex w-full items-center gap-3 rounded-2xl p-3 text-left active:bg-white/5"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-2xl">
                {item.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{item.title}</span>
                <span className="block text-sm text-white/45">{item.text}</span>
              </span>
              <span className="text-white/30">›</span>
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
