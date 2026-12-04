import { useEffect, useRef } from 'react';
import { closeLayer, openLayer } from '@/lib/backStack';

/**
 * Поки `active` — шар зареєстрований в історії: кнопка «Назад» викличе onBack.
 * Коли компонент закривається сам (active=false / unmount) — запис в історії прибирається.
 */
export function useBackHandler(active: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    let closedByBack = false;
    const id = openLayer(() => {
      closedByBack = true;
      onBackRef.current();
    });
    return () => {
      if (!closedByBack) closeLayer(id);
    };
  }, [active]);
}
