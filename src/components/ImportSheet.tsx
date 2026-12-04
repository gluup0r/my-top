'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { findByImdbId, searchTitles } from '@/lib/api';
import { detectFormat, parseCsv, toCandidates, type ImportCandidate, type ImportFormat } from '@/lib/importCsv';
import type { TitleSummary } from '@/lib/types';
import { builtinListId, useTopStore, type BulkEntry } from '@/store/useTopStore';
import { BottomSheet } from './BottomSheet';
import type { ToastData } from './Toast';
import { Spinner } from './ui';

type Phase =
  | { step: 'pick' }
  | { step: 'ready'; format: ImportFormat; candidates: ImportCandidate[] }
  | { step: 'running'; done: number; total: number }
  | { step: 'finished'; added: number; skipped: number; notFound: string[] };

const CONCURRENCY = 4;

async function resolve(c: ImportCandidate, signal: AbortSignal): Promise<TitleSummary | null> {
  if (c.imdbId) return findByImdbId(c.imdbId, signal);
  const res = await searchTitles(c.mediaType, c.name, signal, c.year ?? undefined);
  return res.results.find((r) => r.year === c.year) ?? res.results[0] ?? null;
}

export function ImportSheet({ onClose, onToast }: { onClose: () => void; onToast: (t: Omit<ToastData, 'id'>) => void }) {
  const [phase, setPhase] = useState<Phase>({ step: 'pick' });
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rows = parseCsv(await file.text());
    const format = detectFormat(rows);
    if (!format) {
      onToast({ message: 'Не схоже на експорт IMDb або Letterboxd' });
      return;
    }
    const candidates = toCandidates(rows, format);
    if (!candidates.length) {
      onToast({ message: 'У файлі немає фільмів чи серіалів' });
      return;
    }
    setPhase({ step: 'ready', format, candidates });
  };

  const run = async (candidates: ImportCandidate[]) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const queue = [...candidates];
    const entries: Record<string, BulkEntry[]> = {};
    const notFound: string[] = [];
    let done = 0;
    setPhase({ step: 'running', done: 0, total: candidates.length });

    const worker = async () => {
      while (queue.length && !controller.signal.aborted) {
        const c = queue.shift();
        if (!c) break;
        try {
          const title = await resolve(c, controller.signal);
          if (title) {
            const listId = builtinListId(title.mediaType);
            (entries[listId] ??= []).push({ title, rating: c.rating, watchDate: c.watchDate });
          } else notFound.push(c.name);
        } catch {
          if (!controller.signal.aborted) notFound.push(c.name);
        }
        done++;
        setPhase({ step: 'running', done, total: candidates.length });
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    // Навіть якщо зупинили — зберігаємо те, що встигли знайти
    const { added, skipped } = useTopStore.getState().addMany(entries);
    setPhase({ step: 'finished', added, skipped, notFound });
    if (added) onToast({ message: `Імпортовано ${added} тайтлів` });
  };

  const close = () => {
    abortRef.current?.abort();
    onClose();
  };

  return (
    <BottomSheet open onClose={close} title="Імпорт оцінок">
      <div className="space-y-4 px-4 pb-8">
        {phase.step === 'pick' && (
          <>
            <Instruction
              title="IMDb"
              steps={['imdb.com → ваш профіль → Your Ratings', 'Меню ⋯ → Export → завантажте ratings.csv']}
            />
            <Instruction
              title="Letterboxd"
              steps={['letterboxd.com → Settings → Data → Export your data', 'Розпакуйте zip і оберіть ratings.csv або diary.csv']}
            />
            <p className="text-sm text-white/45">
              Оцінки IMDb (1–10) переносяться як є, зірки Letterboxd множаться на 2. Тайтли стануть у «Фільми» / «Серіали» на
              місця за оцінкою; ті, що вже є, пропускаються.
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="tap h-14 w-full rounded-2xl bg-accent font-bold text-black"
            >
              Обрати CSV-файл
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={handleFile} />
          </>
        )}

        {phase.step === 'ready' && (
          <>
            <div className="rounded-2xl bg-white/5 p-4">
              <p className="text-sm text-white/50">Формат: {phase.format === 'imdb' ? 'IMDb' : 'Letterboxd'}</p>
              <p className="mt-1 text-2xl font-bold">{phase.candidates.length} тайтлів</p>
              <p className="text-sm text-white/50">
                з оцінкою: {phase.candidates.filter((c) => c.rating !== null).length} · серіалів:{' '}
                {phase.candidates.filter((c) => c.mediaType === 'tv').length}
              </p>
            </div>
            <p className="text-sm text-white/45">
              Кожен тайтл шукається в TMDB — для кількох сотень це займе хвилину-дві.
            </p>
            <button type="button" onClick={() => run(phase.candidates)} className="tap h-14 w-full rounded-2xl bg-accent font-bold text-black">
              Імпортувати
            </button>
          </>
        )}

        {phase.step === 'running' && (
          <div className="space-y-4 py-4 text-center">
            <Spinner className="h-8 w-8" />
            <p className="text-lg font-semibold tabular-nums">
              {phase.done} / {phase.total}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-accent transition-all" style={{ width: `${(phase.done / phase.total) * 100}%` }} />
            </div>
            <button type="button" onClick={() => abortRef.current?.abort()} className="text-sm text-white/50 underline">
              Зупинити (знайдене збережеться)
            </button>
          </div>
        )}

        {phase.step === 'finished' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <Result value={phase.added} label="додано" />
              <Result value={phase.skipped} label="вже були" />
              <Result value={phase.notFound.length} label="не знайдено" />
            </div>
            {phase.notFound.length > 0 && (
              <details className="rounded-2xl bg-white/5 p-3 text-sm">
                <summary className="cursor-pointer text-white/60">Не знайдені в TMDB</summary>
                <ul className="mt-2 space-y-0.5 text-white/50">
                  {phase.notFound.slice(0, 100).map((n, i) => (
                    <li key={`${n}-${i}`}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
            <button type="button" onClick={onClose} className="tap h-12 w-full rounded-2xl bg-white/10 font-semibold">
              Готово
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

function Instruction({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <p className="font-semibold">{title}</p>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-white/55">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

function Result({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs text-white/40">{label}</div>
    </div>
  );
}
