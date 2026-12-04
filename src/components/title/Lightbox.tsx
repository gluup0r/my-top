'use client';

/* eslint-disable @next/next/no-img-element */
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackHandler } from '@/hooks/useBackHandler';
import type { ImageItem } from '@/lib/types';
import { CloseIcon } from '../Icons';

/** Повноекранний перегляд кадрів із перегортанням свайпом (CSS scroll-snap) */
export function Lightbox({
  images,
  startIndex,
  onClose,
}: {
  images: ImageItem[];
  startIndex: number;
  onClose: () => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(startIndex);
  useBackHandler(true, onClose);

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollLeft = startIndex * el.clientWidth;
  }, [startIndex]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex animate-fade-in flex-col bg-black" role="dialog" aria-modal="true" aria-label="Кадри">
      <div className="flex items-center justify-between px-3 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <span className="text-sm tabular-nums text-white/60">
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10"
        >
          <CloseIcon />
        </button>
      </div>
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="scrollbar-none flex flex-1 snap-x snap-mandatory overflow-x-auto"
      >
        {images.map((img, i) => (
          <div key={img.filePath} className="flex w-full shrink-0 snap-center items-center justify-center">
            <img
              src={`https://image.tmdb.org/t/p/w1280${img.filePath}`}
              alt={`Кадр ${i + 1}`}
              loading={Math.abs(i - startIndex) <= 1 ? 'eager' : 'lazy'}
              className="max-h-full w-full object-contain"
              draggable={false}
            />
          </div>
        ))}
      </div>
      <div className="h-[calc(env(safe-area-inset-bottom)+1rem)]" />
    </div>,
    document.body,
  );
}
