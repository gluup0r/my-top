'use client';

import { useState, type ReactNode } from 'react';
import { IS_MOBILE_BUILD } from '@/lib/platform';
import { RetryIcon } from '../Icons';

/** Горизонтальна стрічка з прокруткою пальцем */
export function HScroll({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 ${className}`}>{children}</div>
  );
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Зовнішнє посилання: у браузері — нова вкладка, в Android — системний застосунок (YouTube, браузер) */
export function ExternalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target={IS_MOBILE_BUILD ? undefined : '_blank'} rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function ExpandableText({ text, lines = 4 }: { text: string; lines?: 3 | 4 | 6 }) {
  const [open, setOpen] = useState(false);
  const clamp = { 3: 'line-clamp-3', 4: 'line-clamp-4', 6: 'line-clamp-6' }[lines];
  const long = text.length > lines * 70;
  return (
    <div>
      <p className={`whitespace-pre-line leading-relaxed text-white/80 ${open || !long ? '' : clamp}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 py-1 text-sm font-medium text-accent">
          {open ? 'Згорнути' : 'Читати повністю'}
        </button>
      )}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-8 text-center">
      <div className="text-3xl">⚠️</div>
      <p className="mt-2 text-sm text-red-100">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="tap mt-4 flex h-11 items-center gap-2 rounded-xl bg-white/10 px-5 font-medium"
        >
          <RetryIcon width={16} height={16} /> Спробувати ще раз
        </button>
      )}
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-white/20 border-t-accent ${className}`}
      aria-hidden="true"
    />
  );
}

/** Сегментований перемикач */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-2xl bg-white/5 p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-10 rounded-xl px-2 text-sm font-semibold transition ${
            o.value === value ? 'bg-white text-black' : 'text-white/60 active:bg-white/10'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Шапка повноекранного екрана з кнопкою «Назад» */
export function ScreenHeader({
  title,
  onBack,
  transparent = false,
  right,
}: {
  title?: string;
  onBack: () => void;
  transparent?: boolean;
  right?: ReactNode;
}) {
  return (
    <div
      className={`sticky top-0 z-20 flex items-center gap-2 px-2 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] ${
        transparent ? 'pointer-events-none' : 'border-b border-white/5 bg-ink/90 backdrop-blur-xl'
      }`}
    >
      <button
        type="button"
        onClick={onBack}
        aria-label="Назад"
        className="tap pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur"
      >
        <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      {title && <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>}
      {!title && <div className="flex-1" />}
      <div className="pointer-events-auto flex gap-1">{right}</div>
    </div>
  );
}
