import { formatRating } from './format';
import { nativeCopy } from './native';
import { isNativeApp } from './platform';
import type { RankedItem, UserList } from './types';

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Нумерований список для Telegram:
 *
 * 🎬 Мій топ: Фільми
 *
 * 🥇 1. Інтерстеллар (2014) — ★ 9.9/10
 * 4. Матриця (1999)
 */
export function buildShareText(list: Pick<UserList, 'emoji' | 'name'>, items: RankedItem[]): string {
  const lines = items.map((item, index) => {
    const medal = MEDALS[index] ? `${MEDALS[index]} ` : '';
    const year = item.year ? ` (${item.year})` : '';
    const rating = item.userRating !== null ? ` — ★ ${formatRating(item.userRating)}/10` : '';
    return `${medal}${index + 1}. ${item.title}${year}${rating}`;
  });
  return [`${list.emoji} Мій топ: ${list.name}`, '', ...lines].join('\n');
}

/** Копіює текст у буфер обміну; працює і поза secure context (через textarea) */
export async function copyText(text: string): Promise<boolean> {
  if (isNativeApp() && (await nativeCopy(text))) return true;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* падаємо у фолбек */
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
