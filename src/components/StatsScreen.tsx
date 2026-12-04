'use client';

import { useMemo, useState } from 'react';
import { useEnrichment } from '@/hooks/useEnrichment';
import { formatRating, plural } from '@/lib/format';
import { genreName } from '@/lib/genres';
import type { RankedItem } from '@/lib/types';
import { openTitle } from '@/store/useNav';
import { itemKey, useTopStore } from '@/store/useTopStore';
import { Poster } from './Poster';
import { ScreenHeader, Section, Spinner } from './ui';

const ALL = 'all';

function uniqueItems(items: RankedItem[]): RankedItem[] {
  const map = new Map<string, RankedItem>();
  for (const i of items) {
    const prev = map.get(itemKey(i));
    // Якщо тайтл у кількох списках — беремо версію з оцінкою
    if (!prev || (prev.userRating === null && i.userRating !== null)) map.set(itemKey(i), i);
  }
  return [...map.values()];
}

export function StatsScreen({ onBack }: { onBack: () => void }) {
  const lists = useTopStore((s) => s.lists);
  const [scope, setScope] = useState(ALL);

  const items = useMemo(
    () => uniqueItems(scope === ALL ? lists.flatMap((l) => l.items) : (lists.find((l) => l.id === scope)?.items ?? [])),
    [lists, scope],
  );
  const enrichment = useEnrichment(items);
  const stats = useMemo(() => computeStats(items), [items]);

  return (
    <div className="min-h-full pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <ScreenHeader title="Статистика" onBack={onBack} />

      <div className="space-y-7 px-4 pt-3">
        <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {[{ id: ALL, emoji: '✨', name: 'Усе' }, ...lists].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setScope(l.id)}
              className={`h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold ${
                scope === l.id ? 'bg-accent text-black' : 'bg-white/5 text-white/70'
              }`}
            >
              {l.emoji} {l.name}
            </button>
          ))}
        </div>

        {enrichment.pending > 0 && (
          <p className="flex items-center gap-2 rounded-2xl bg-white/5 p-3 text-sm text-white/60">
            <Spinner className="h-4 w-4" /> Уточнюємо тривалість і жанри з TMDB: залишилось {enrichment.pending}
          </p>
        )}

        {items.length === 0 ? (
          <p className="py-16 text-center text-white/40">Тут поки порожньо — додайте тайтли, щоб побачити статистику.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Card value={String(items.length)} label={plural(items.length, ['тайтл', 'тайтли', 'тайтлів'])} />
              <Card
                value={stats.avg !== null ? formatRating(Math.round(stats.avg * 10) / 10) : '—'}
                label={`середня оцінка (${stats.rated} з оцінкою)`}
                accent
              />
              <Card
                value={stats.hours >= 10 ? Math.round(stats.hours).toLocaleString('uk-UA') : stats.hours.toFixed(1)}
                label={`${plural(Math.round(stats.hours), ['година', 'години', 'годин'])} переглядів${
                  stats.unknownRuntime ? ` · без ${stats.unknownRuntime}` : ''
                }`}
              />
              <Card value={String(stats.views)} label="записаних переглядів" />
            </div>

            {stats.rated > 0 && (
              <Section title="Розподіл оцінок">
                <div className="flex h-40 items-end gap-1.5 rounded-2xl bg-white/5 p-3 pb-2">
                  {stats.histogram.map((count, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-[11px] tabular-nums text-white/50">{count || ''}</span>
                      <div
                        className="w-full rounded-t-md bg-accent"
                        style={{ height: `${(count / stats.maxBin) * 100}%`, minHeight: count ? 4 : 0, opacity: 0.35 + (i / 9) * 0.65 }}
                      />
                      <span className="text-xs font-semibold tabular-nums text-white/60">{i + 1}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {stats.genres.length > 0 && (
              <Section title="Улюблені жанри">
                <ul className="space-y-2">
                  {stats.genres.slice(0, 10).map((g) => (
                    <li key={g.id}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-medium">{genreName(g.id)}</span>
                        <span className="tabular-nums text-white/50">
                          {g.count}
                          {g.avg !== null && <span className="text-accent"> · ★ {g.avg.toFixed(1)}</span>}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${(g.count / stats.genres[0].count) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {stats.decades.length > 0 && (
              <Section title="За десятиліттями">
                <ul className="space-y-1.5">
                  {stats.decades.map((d) => (
                    <li key={d.decade} className="flex items-center gap-3 text-sm">
                      <span className="w-14 shrink-0 tabular-nums text-white/60">{d.decade}-ті</span>
                      <div className="h-6 flex-1 overflow-hidden rounded-lg bg-white/5">
                        <div
                          className="flex h-full items-center justify-end rounded-lg bg-white/25 px-2 text-xs font-semibold"
                          style={{ width: `${Math.max((d.count / stats.maxDecade) * 100, 12)}%` }}
                        >
                          {d.count}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {stats.mostWatched.length > 0 && (
              <Section title="Найчастіше переглядаю">
                <ul className="space-y-1">
                  {stats.mostWatched.map((i) => (
                    <li key={itemKey(i)}>
                      <button
                        type="button"
                        onClick={() => openTitle(i.mediaType, i.id)}
                        className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-left active:bg-white/5"
                      >
                        <Poster path={i.posterPath} size="w342" className="h-[60px] w-10 rounded-md" />
                        <span className="min-w-0 flex-1 truncate font-medium">{i.title}</span>
                        <span className="text-sm text-white/50">👁 ×{i.watchDates.length}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Card({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <div className={`text-3xl font-extrabold tabular-nums ${accent ? 'text-accent' : ''}`}>{value}</div>
      <div className="mt-1 text-xs leading-snug text-white/45">{label}</div>
    </div>
  );
}

function computeStats(items: RankedItem[]) {
  const rated = items.filter((i) => i.userRating !== null);
  const avg = rated.length ? rated.reduce((s, i) => s + (i.userRating ?? 0), 0) / rated.length : null;

  const histogram = Array.from({ length: 10 }, () => 0);
  for (const i of rated) histogram[Math.min(9, Math.max(0, Math.floor(i.userRating ?? 1) - 1))]++;

  let minutes = 0;
  let unknownRuntime = 0;
  let views = 0;
  for (const i of items) {
    views += i.watchDates.length;
    if (i.runtime) minutes += i.runtime * Math.max(1, i.watchDates.length);
    else unknownRuntime++;
  }

  const genreMap = new Map<number, { count: number; sum: number; rated: number }>();
  for (const i of items) {
    for (const g of i.genreIds) {
      const e = genreMap.get(g) ?? { count: 0, sum: 0, rated: 0 };
      e.count++;
      if (i.userRating !== null) {
        e.sum += i.userRating;
        e.rated++;
      }
      genreMap.set(g, e);
    }
  }
  const genres = [...genreMap.entries()]
    .map(([id, e]) => ({ id, count: e.count, avg: e.rated ? e.sum / e.rated : null }))
    .sort((a, b) => b.count - a.count || (b.avg ?? 0) - (a.avg ?? 0));

  const decadeMap = new Map<number, number>();
  for (const i of items) {
    const y = Number(i.year);
    if (y) decadeMap.set(Math.floor(y / 10) * 10, (decadeMap.get(Math.floor(y / 10) * 10) ?? 0) + 1);
  }
  const decades = [...decadeMap.entries()].map(([decade, count]) => ({ decade, count })).sort((a, b) => b.decade - a.decade);

  const mostWatched = items
    .filter((i) => i.watchDates.length > 1)
    .sort((a, b) => b.watchDates.length - a.watchDates.length)
    .slice(0, 5);

  return {
    rated: rated.length,
    avg,
    histogram,
    maxBin: Math.max(1, ...histogram),
    hours: minutes / 60,
    unknownRuntime,
    views,
    genres,
    decades,
    maxDecade: Math.max(1, ...decades.map((d) => d.count)),
    mostWatched,
  };
}
