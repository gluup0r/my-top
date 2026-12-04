import { create } from 'zustand';
import type { MediaType } from '@/lib/types';

/** Екрани поверх головного (головний завжди під ними) */
export type ScreenParams =
  | { name: 'title'; mediaType: MediaType; id: number; listId?: string }
  | { name: 'person'; id: number }
  | { name: 'stats' };

export type Screen = ScreenParams & { key: number };

interface NavState {
  stack: Screen[];
  push: (screen: ScreenParams) => void;
  remove: (key: number) => void;
}

let seq = 0;

export const useNav = create<NavState>()((set) => ({
  stack: [],
  push: (screen) => set((s) => ({ stack: [...s.stack, { ...screen, key: ++seq }] })),
  remove: (key) => set((s) => ({ stack: s.stack.filter((sc) => sc.key !== key) })),
}));

export const openTitle = (mediaType: MediaType, id: number, listId?: string) =>
  useNav.getState().push({ name: 'title', mediaType, id, listId });

export const openPerson = (id: number) => useNav.getState().push({ name: 'person', id });

export const openStats = () => useNav.getState().push({ name: 'stats' });
