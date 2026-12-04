'use client';

import { useCallback, useEffect, useState } from 'react';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useCloudSync } from '@/lib/sync';
import { useNav, type Screen } from '@/store/useNav';
import { STORAGE_KEY, useTopStore } from '@/store/useTopStore';
import { HomeScreen } from './HomeScreen';
import { PersonScreen } from './PersonScreen';
import { StatsScreen } from './StatsScreen';
import { TitleScreen } from './TitleScreen';
import { Toast, type ToastData } from './Toast';

/** Оболонка застосунку: головний екран + стек екранів поверх нього + тости */
export function TopApp() {
  const stack = useNav((s) => s.stack);
  const [toast, setToast] = useState<ToastData | null>(null);

  // Зчитуємо localStorage після монтування + синхронізація між вкладками браузера
  useEffect(() => {
    void useTopStore.persist.rehydrate();
    const fallback = setTimeout(() => {
      if (!useTopStore.getState().hasHydrated) useTopStore.setState({ hasHydrated: true });
    }, 1500);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) void useTopStore.persist.rehydrate();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      clearTimeout(fallback);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useCloudSync();

  const showToast = useCallback((t: Omit<ToastData, 'id'>) => setToast({ ...t, id: Date.now() }), []);
  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <>
      <HomeScreen onToast={showToast} />
      {stack.map((screen) => (
        <ScreenHost key={screen.key} screen={screen} onToast={showToast} />
      ))}
      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  );
}

function ScreenHost({ screen, onToast }: { screen: Screen; onToast: (t: Omit<ToastData, 'id'>) => void }) {
  const remove = useNav((s) => s.remove);
  const close = useCallback(() => remove(screen.key), [remove, screen.key]);
  // Системна кнопка «Назад» закриває екран
  useBackHandler(true, close);

  return (
    <div className="fixed inset-0 z-[45] animate-fade-in overflow-y-auto overscroll-contain bg-ink">
      <div className="relative mx-auto min-h-full max-w-lg">
        {screen.name === 'title' && (
          <TitleScreen
            mediaType={screen.mediaType}
            id={screen.id}
            listId={screen.listId}
            onBack={close}
            onToast={onToast}
          />
        )}
        {screen.name === 'person' && <PersonScreen id={screen.id} onBack={close} onToast={onToast} />}
        {screen.name === 'stats' && <StatsScreen onBack={close} />}
      </div>
    </div>
  );
}
