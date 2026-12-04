'use client';

import type { CSSProperties, ReactNode } from 'react';
import { clampRating, formatRating, RATING_MAX, RATING_MIN, ratingLabel } from '@/lib/format';
import { StarIcon } from './Icons';

interface RatingInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Показувати кнопку «Прибрати оцінку» */
  allowClear?: boolean;
}

const QUICK_VALUES = [5, 6, 7, 8, 9, 10];
const DEFAULT_RATING = 8;

/**
 * Оцінка 1.0–10.0 з кроком 0.1:
 * повзунок для грубого вибору, кнопки −0.1 / +0.1 для точного, швидкі цілі значення.
 */
export function RatingInput({ value, onChange, allowClear = true }: RatingInputProps) {
  if (value === null) {
    return (
      <button
        type="button"
        onClick={() => onChange(DEFAULT_RATING)}
        className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 font-semibold text-white/70"
      >
        <StarIcon className="text-accent" /> Поставити оцінку
      </button>
    );
  }

  const fill = ((value - RATING_MIN) / (RATING_MAX - RATING_MIN)) * 100;
  const step = (delta: number) => onChange(clampRating(value + delta));

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <StepButton label="Мінус 0.1" disabled={value <= RATING_MIN} onClick={() => step(-0.1)}>
          −0.1
        </StepButton>

        <div className="min-w-0 text-center" aria-live="polite">
          <div className="text-6xl font-extrabold leading-none tabular-nums text-accent">
            {formatRating(value)}
          </div>
          <div className="mt-1 text-sm text-white/50">{ratingLabel(value)}</div>
        </div>

        <StepButton label="Плюс 0.1" disabled={value >= RATING_MAX} onClick={() => step(0.1)}>
          +0.1
        </StepButton>
      </div>

      <input
        type="range"
        min={RATING_MIN}
        max={RATING_MAX}
        step={0.1}
        value={value}
        onChange={(e) => onChange(clampRating(Number(e.target.value)))}
        aria-label="Оцінка від 1 до 10"
        className="rating-slider mt-4 w-full"
        style={{ '--fill': `${fill}%` } as CSSProperties}
      />

      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {QUICK_VALUES.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-10 rounded-xl text-sm font-bold tabular-nums transition active:scale-90 ${
              value === n ? 'bg-accent text-black' : 'bg-white/5 text-white/60'
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      {allowClear && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="mt-2 w-full py-2 text-sm text-white/40 underline"
        >
          Прибрати оцінку
        </button>
      )}
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-lg font-bold tabular-nums transition active:scale-90 active:bg-white/20 disabled:opacity-25"
    >
      {children}
    </button>
  );
}
