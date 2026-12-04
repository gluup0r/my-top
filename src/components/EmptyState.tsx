import type { UserList } from '@/lib/types';
import { PlusIcon } from './Icons';

export function EmptyState({ list, onAdd }: { list: UserList; onAdd: () => void }) {
  const what = list.kind === 'movie' ? 'фільми' : list.kind === 'tv' ? 'серіали' : 'фільми й серіали';
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/5 text-5xl">{list.emoji}</div>
      <h2 className="mt-5 text-xl font-semibold">«{list.name}» поки порожній</h2>
      <p className="mt-2 max-w-xs text-white/50">
        Знайдіть {what} в базі TMDB, поставте оцінку — і вони самі стануть на своє місце.
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="tap mt-7 flex h-12 items-center gap-2 rounded-2xl bg-accent px-6 font-semibold text-black"
      >
        <PlusIcon /> Додати перший тайтл
      </button>
    </div>
  );
}
