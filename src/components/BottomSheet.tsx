'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackHandler } from '@/hooks/useBackHandler';
import { CloseIcon } from './Icons';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** 'tall' — фіксована висота ~92% екрана (для пошуку) */
  size?: 'auto' | 'tall';
  header?: ReactNode;
  children: ReactNode;
}

/**
 * Bottom-sheet для мобільних (на широких екранах — модальне вікно по центру).
 * Закривається: тапом по фону, кнопкою ✕, Escape та системною кнопкою «Назад» на Android.
 */
export function BottomSheet({ open, onClose, title, size = 'auto', header, children }: BottomSheetProps) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Escape + блокування прокрутки сторінки під шторкою
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Кнопка «Назад» на Android закриває шторку, а не застосунок
  useBackHandler(open, () => onCloseRef.current());

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`relative flex w-full max-w-lg animate-sheet-up flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-surface-1 shadow-2xl sm:rounded-3xl ${
          size === 'tall' ? 'h-[92dvh]' : 'max-h-[92dvh]'
        }`}
      >
        <div className="flex shrink-0 justify-center pb-1 pt-2.5" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-white/20" />
        </div>

        {(title || header) && (
          <div className="flex shrink-0 items-center gap-2 px-4 pb-2">
            {header ?? (
              <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-semibold">
                {title}
              </h2>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/70"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-safe">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
