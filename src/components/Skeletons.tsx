function Shimmer({ className = '' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-white/[0.06] ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
    </div>
  );
}

export function TopListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <ul className="flex flex-col gap-2" aria-busy="true" aria-label="Завантаження топу">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex gap-3 rounded-2xl border border-white/5 bg-surface-1 p-2">
          <Shimmer className="h-[108px] w-8" />
          <Shimmer className="h-[108px] w-[72px]" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <Shimmer className="h-4 w-4/5" />
            <Shimmer className="h-3 w-1/3" />
            <Shimmer className="mt-1 h-6 w-16 rounded-full" />
          </div>
          <div className="flex flex-col gap-1">
            <Shimmer className="h-10 w-10" />
            <Shimmer className="h-10 w-10" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SearchResultsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul className="flex flex-col gap-1 px-2" aria-busy="true" aria-label="Пошук">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex items-center gap-3 p-2">
          <Shimmer className="h-[84px] w-14 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Shimmer className="h-4 w-3/4" />
            <Shimmer className="h-3 w-1/3" />
          </div>
          <Shimmer className="h-11 w-28 rounded-xl" />
        </li>
      ))}
    </ul>
  );
}

export function DetailsTextSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <div className="flex gap-2">
        <Shimmer className="h-7 w-20 rounded-full" />
        <Shimmer className="h-7 w-24 rounded-full" />
      </div>
      <Shimmer className="mt-2 h-3 w-full" />
      <Shimmer className="h-3 w-full" />
      <Shimmer className="h-3 w-11/12" />
      <Shimmer className="h-3 w-2/3" />
    </div>
  );
}
