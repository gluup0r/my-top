import { useEffect, useMemo, useRef } from 'react';
import { fetchTitleDetails } from '@/lib/api';
import type { RankedItem } from '@/lib/types';
import { itemKey, useTopStore } from '@/store/useTopStore';

const CONCURRENCY = 3;

/**
 * Підтягує з TMDB тривалість і жанри для тайтлів, у яких їх ще немає
 * (потрібно для статистики й фільтрів). Кожен тайтл запитується один раз за сесію екрана.
 */
export function useEnrichment(items: RankedItem[]) {
  const missing = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((i) => {
      const key = itemKey(i);
      if (i.detailsSyncedAt !== null || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [items]);

  const queue = useRef<RankedItem[]>([]);
  const started = useRef(new Set<string>());
  const workers = useRef(0);
  const controller = useRef<AbortController | null>(null);

  // Скасовуємо запити лише при виході з екрана
  useEffect(() => {
    controller.current = new AbortController();
    return () => controller.current?.abort();
  }, []);

  useEffect(() => {
    for (const item of missing) {
      const key = itemKey(item);
      if (!started.current.has(key)) {
        started.current.add(key);
        queue.current.push(item);
      }
    }

    const work = async () => {
      workers.current++;
      try {
        while (queue.current.length) {
          const signal = controller.current?.signal;
          if (!signal || signal.aborted) return;
          const item = queue.current.shift();
          if (!item) break;
          try {
            const d = await fetchTitleDetails(item.mediaType, item.id, signal);
            const runtime =
              d.mediaType === 'movie' ? d.runtime : d.episodes && d.episodeRuntime ? d.episodes * d.episodeRuntime : null;
            useTopStore.getState().updateTitleMeta(item.mediaType, item.id, {
              runtime,
              genreIds: d.genreIds,
              detailsSyncedAt: Date.now(),
            });
          } catch {
            // Мережа/ліміт — пропускаємо, спробуємо при наступному відкритті екрана
          }
        }
      } finally {
        workers.current--;
      }
    };

    while (workers.current < CONCURRENCY && queue.current.length) void work();
  }, [missing]);

  return { pending: missing.length };
}
