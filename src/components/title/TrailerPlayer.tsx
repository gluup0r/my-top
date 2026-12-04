'use client';

import { createPortal } from 'react-dom';
import { useBackHandler } from '@/hooks/useBackHandler';
import type { VideoItem } from '@/lib/types';
import { CloseIcon } from '../Icons';
import { ExternalLink } from '../ui';

/**
 * Трейлер прямо в застосунку (YouTube embed).
 * Якщо YouTube відмовиться грати у WebView — є кнопка «Відкрити в YouTube».
 */
export function TrailerPlayer({ video, onClose }: { video: VideoItem; onClose: () => void }) {
  useBackHandler(true, onClose);
  const src = `https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex animate-fade-in flex-col justify-center bg-black" role="dialog" aria-modal="true" aria-label={video.name}>
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <p className="min-w-0 flex-1 truncate text-sm text-white/70">{video.name}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="relative aspect-video w-full">
        <iframe
          src={src}
          title={video.name}
          className="absolute inset-0 h-full w-full"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>

      <div className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <ExternalLink
          href={`https://www.youtube.com/watch?v=${video.key}`}
          className="tap flex h-12 items-center gap-2 rounded-2xl bg-white/10 px-5 text-sm font-semibold"
        >
          ▶ Відкрити в YouTube
        </ExternalLink>
      </div>
    </div>,
    document.body,
  );
}
