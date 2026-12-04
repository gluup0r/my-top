/* eslint-disable @next/next/no-img-element -- постери віддає CDN TMDB вже потрібного розміру */
import { posterUrl, type PosterSize } from '@/lib/format';

interface PosterProps {
  path: string | null;
  size?: PosterSize;
  className?: string;
  alt?: string;
  eager?: boolean;
}

export function Poster({ path, size = 'w342', className = '', alt = '', eager = false }: PosterProps) {
  const src = posterUrl(path, size);
  return (
    <div className={`relative shrink-0 overflow-hidden bg-white/5 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-2xl text-white/20" aria-hidden="true">
          🎞️
        </div>
      )}
    </div>
  );
}
