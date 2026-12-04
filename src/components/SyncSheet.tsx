'use client';

import { useState, type FormEvent } from 'react';
import { resolveConflict, signIn, signOut, signUp, SYNC_CONFIGURED, syncNow, useSyncStatus } from '@/lib/sync';
import { useTopStore } from '@/store/useTopStore';
import { BottomSheet } from './BottomSheet';
import { Segmented, Spinner } from './ui';

const STATUS_TEXT: Record<string, string> = {
  syncing: 'Синхронізація…',
  synced: 'Усе синхронізовано',
  error: 'Помилка синхронізації',
  conflict: 'Потрібне ваше рішення',
};

export function SyncSheet({ onClose }: { onClose: () => void }) {
  const { status, email, message, remote } = useSyncStatus();
  const lastSyncedAt = useTopStore((s) => s.syncMeta.lastSyncedAt);

  return (
    <BottomSheet open onClose={onClose} title="Синхронізація">
      <div className="space-y-4 px-4 pb-8">
        {!SYNC_CONFIGURED ? (
          <div className="space-y-3 text-sm leading-relaxed text-white/60">
            <p>Синхронізація ще не налаштована в цій збірці. Що зробити (один раз, безкоштовно):</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Створіть проєкт на supabase.com.</li>
              <li>SQL Editor → вставте вміст файлу <code>supabase/schema.sql</code> → Run.</li>
              <li>
                Project Settings → API: скопіюйте URL і anon (publishable) key у <code>NEXT_PUBLIC_SUPABASE_URL</code> та{' '}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (у <code>.env.local</code> і в GitHub Secrets).
              </li>
              <li>Зберіть застосунок заново.</li>
            </ol>
            <p>Детальніше — у README, розділ «Синхронізація».</p>
          </div>
        ) : status === 'signed-out' || !email ? (
          <AuthForm />
        ) : (
          <>
            <div className="rounded-2xl bg-white/5 p-4">
              <p className="text-sm text-white/45">Обліковий запис</p>
              <p className="truncate font-semibold">{email}</p>
              <p className={`mt-3 flex items-center gap-2 text-sm ${status === 'error' ? 'text-red-300' : 'text-white/70'}`}>
                {status === 'syncing' && <Spinner className="h-4 w-4" />}
                {status === 'synced' && '✓'} {STATUS_TEXT[status] ?? ''}
              </p>
              {message && <p className="mt-1 text-sm text-white/50">{message}</p>}
              {lastSyncedAt && (
                <p className="mt-1 text-xs text-white/35">
                  Останнє збереження: {new Date(lastSyncedAt).toLocaleString('uk-UA')}
                </p>
              )}
            </div>

            {status === 'conflict' && remote && (
              <div className="space-y-2">
                <p className="text-sm text-white/60">
                  Що залишити? Інша версія буде перезаписана (порада: спершу зробіть резервну копію в меню).
                </p>
                <button
                  type="button"
                  onClick={() => resolveConflict('local')}
                  className="tap h-12 w-full rounded-2xl bg-accent font-bold text-black"
                >
                  📱 Дані з цього пристрою
                </button>
                <button
                  type="button"
                  onClick={() => resolveConflict('remote')}
                  className="tap h-12 w-full rounded-2xl bg-white/10 font-semibold"
                >
                  ☁️ Дані з хмари ({remote.data.lists.reduce((n, l) => n + l.items.length, 0)} тайтлів)
                </button>
              </div>
            )}

            {status !== 'conflict' && (
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={status === 'syncing'}
                className="tap h-12 w-full rounded-2xl bg-white/10 font-semibold disabled:opacity-50"
              >
                Синхронізувати зараз
              </button>
            )}
            <button type="button" onClick={() => void signOut()} className="w-full py-2 text-sm text-white/45 underline">
              Вийти з облікового запису
            </button>
            <p className="text-xs leading-relaxed text-white/35">
              Зміни відправляються автоматично через кілька секунд, а при відкритті застосунку підтягуються з хмари.
            </p>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'in') await signIn(email.trim(), password);
      else if (await signUp(email.trim(), password)) {
        setInfo('Ми надіслали лист для підтвердження. Перейдіть за посиланням, потім поверніться й увійдіть.');
        setMode('in');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-white/55">
        Увійдіть з одним обліковим записом на телефоні й компʼютері — топи будуть однакові всюди.
      </p>
      <Segmented
        label="Режим"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'in', label: 'Вхід' },
          { value: 'up', label: 'Реєстрація' },
        ]}
      />
      <input
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Пошта"
        className="h-12 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-base text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
      />
      <input
        type="password"
        required
        minLength={6}
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Пароль (від 6 символів)"
        className="h-12 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-base text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
      />
      {error && <p className="text-sm text-red-300">{error}</p>}
      {info && <p className="text-sm text-accent">{info}</p>}
      <button
        type="submit"
        disabled={busy}
        className="tap flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-black disabled:opacity-60"
      >
        {busy && <Spinner className="h-4 w-4 border-black/20 border-t-black" />}
        {mode === 'in' ? 'Увійти' : 'Створити обліковий запис'}
      </button>
    </form>
  );
}
