import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { create } from 'zustand';
import { getAppData, useTopStore } from '@/store/useTopStore';
import { sanitizeAppData } from './backup';
import type { AppData } from './types';

/**
 * Синхронізація через Supabase: весь стан (списки + «Хочу подивитись») — один JSON-рядок
 * у таблиці user_data на користувача. Остання зміна перемагає; якщо змінено і тут, і в хмарі
 * з моменту останньої синхронізації — питаємо, що залишити.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const SYNC_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY);

const PUSH_DELAY_MS = 3000;

export type SyncStatus = 'disabled' | 'signed-out' | 'syncing' | 'synced' | 'error' | 'conflict';

interface SyncState {
  status: SyncStatus;
  email: string | null;
  message: string | null;
  remote: { data: AppData; updatedAt: string } | null;
}

export const useSyncStatus = create<SyncState>()(() => ({
  status: SYNC_CONFIGURED ? 'signed-out' : 'disabled',
  email: null,
  message: null,
  remote: null,
}));

const setStatus = (patch: Partial<SyncState>) => useSyncStatus.setState(patch);

let client: SupabaseClient | null = null;
let session: Session | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let applyingRemote = false;
let started = false;

function getClient(): SupabaseClient | null {
  if (!SYNC_CONFIGURED) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'my-top-auth' },
  });
  return client;
}

function errorText(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/Invalid login credentials/i.test(msg)) return 'Невірна пошта або пароль';
  if (/Email not confirmed/i.test(msg)) return 'Підтвердьте пошту за посиланням з листа, потім увійдіть';
  if (/already registered/i.test(msg)) return 'Цю пошту вже зареєстровано — увійдіть';
  if (/Password should be at least/i.test(msg)) return 'Пароль має бути щонайменше 6 символів';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Немає зʼєднання з сервером синхронізації';
  if (/relation .* does not exist|user_data/i.test(msg)) return 'У Supabase немає таблиці user_data — виконайте supabase/schema.sql';
  return msg;
}

async function pullRemote(): Promise<{ data: AppData; updatedAt: string } | null> {
  const c = getClient();
  if (!c || !session) return null;
  const { data, error } = await c
    .from('user_data')
    .select('data, updated_at')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const parsed = sanitizeAppData(data.data);
  return parsed ? { data: parsed, updatedAt: data.updated_at as string } : null;
}

async function pushLocal() {
  const c = getClient();
  if (!c || !session) return;
  const updatedAt = new Date().toISOString();
  const { error } = await c
    .from('user_data')
    .upsert({ user_id: session.user.id, data: getAppData(), updated_at: updatedAt });
  if (error) throw error;
  useTopStore.getState().setSyncMeta({ lastSyncedAt: updatedAt, dirty: false });
  setStatus({ status: 'synced', message: null });
}

function applyRemote(remote: { data: AppData; updatedAt: string }) {
  applyingRemote = true;
  try {
    useTopStore.getState().replaceData(remote.data);
  } finally {
    applyingRemote = false;
  }
  useTopStore.getState().setSyncMeta({ lastSyncedAt: remote.updatedAt, dirty: false });
  setStatus({ status: 'synced', message: null, remote: null });
}

export async function syncNow() {
  if (!session || useSyncStatus.getState().status === 'conflict') return;
  setStatus({ status: 'syncing', message: null });
  try {
    const remote = await pullRemote();
    const meta = useTopStore.getState().syncMeta;
    if (!remote) {
      await pushLocal();
      return;
    }
    const remoteChanged = !meta.lastSyncedAt || remote.updatedAt > meta.lastSyncedAt;
    const localHasData = useTopStore.getState().lists.some((l) => l.items.length) || useTopStore.getState().watchlist.length > 0;

    if (remoteChanged && meta.dirty && localHasData) {
      setStatus({ status: 'conflict', remote, message: 'Дані змінено і на цьому пристрої, і в хмарі' });
    } else if (remoteChanged) {
      applyRemote(remote);
    } else if (meta.dirty) {
      await pushLocal();
    } else {
      setStatus({ status: 'synced' });
    }
  } catch (err) {
    setStatus({ status: 'error', message: errorText(err) });
  }
}

export async function resolveConflict(keep: 'local' | 'remote') {
  const { remote } = useSyncStatus.getState();
  if (keep === 'remote' && remote) {
    applyRemote(remote);
    return;
  }
  setStatus({ status: 'syncing', remote: null });
  try {
    await pushLocal();
  } catch (err) {
    setStatus({ status: 'error', message: errorText(err) });
  }
}

function schedulePush() {
  if (!session || useSyncStatus.getState().status === 'conflict') return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void syncNow();
  }, PUSH_DELAY_MS);
}

export async function signIn(email: string, password: string) {
  const c = getClient();
  if (!c) return;
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(errorText(error));
}

/** Повертає true, якщо потрібне підтвердження пошти */
export async function signUp(email: string, password: string): Promise<boolean> {
  const c = getClient();
  if (!c) return false;
  const { data, error } = await c.auth.signUp({ email, password });
  if (error) throw new Error(errorText(error));
  return !data.session;
}

export async function signOut() {
  await getClient()?.auth.signOut();
  useTopStore.getState().setSyncMeta({ lastSyncedAt: null, dirty: false });
}

/** Ініціалізація один раз на весь застосунок (викликається в TopApp) */
export function useCloudSync() {
  useEffect(() => {
    const c = getClient();
    if (!c || started) return;
    started = true;

    const whenHydrated = (fn: () => void) => {
      if (useTopStore.getState().hasHydrated) fn();
      else {
        const unsub = useTopStore.subscribe((s) => {
          if (s.hasHydrated) {
            unsub();
            fn();
          }
        });
      }
    };

    c.auth.onAuthStateChange((_event, newSession) => {
      session = newSession;
      if (newSession) {
        setStatus({ email: newSession.user.email ?? null });
        whenHydrated(() => void syncNow());
      } else {
        setStatus({ status: 'signed-out', email: null, remote: null, message: null });
      }
    });

    // Локальні зміни → позначка «є несинхронізоване» + відкладене відправлення
    useTopStore.subscribe((state, prev) => {
      if (applyingRemote || !state.hasHydrated || !prev.hasHydrated) return;
      if (state.lists === prev.lists && state.watchlist === prev.watchlist) return;
      if (!state.syncMeta.dirty) useTopStore.getState().setSyncMeta({ dirty: true });
      schedulePush();
    });

    // Повернулись у застосунок — підтягуємо зміни з інших пристроїв
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void syncNow();
    });
  }, []);
}
