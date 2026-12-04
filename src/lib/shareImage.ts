import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { formatRating } from './format';
import { isNativeApp } from './platform';
import type { RankedItem, UserList } from './types';

const W = 1080;
const H = 1920;
const MAX_ITEMS = 10;
const GOLD = '#fbbf24';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function draw(ctx: CanvasRenderingContext2D, list: UserList, items: RankedItem[], posters: (HTMLImageElement | null)[]) {
  // Фон
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1a1622');
  bg.addColorStop(1, '#0b0b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Заголовок
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 64px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(fitText(ctx, `${list.emoji} ${list.name}`, W - 140), 70, 170);
  ctx.fillStyle = GOLD;
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(`Мій топ-${items.length}`, 70, 225);

  const top = 290;
  const rowH = (H - top - 130) / MAX_ITEMS;
  const posterH = rowH - 22;
  const posterW = posterH * (2 / 3);

  items.forEach((item, i) => {
    const y = top + i * rowH;
    // Номер
    ctx.fillStyle = i < 3 ? GOLD : 'rgba(255,255,255,0.35)';
    ctx.font = `900 ${i < 3 ? 60 : 50}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 115, y + posterH / 2 + 20);
    ctx.textAlign = 'left';

    // Постер
    const px = 180;
    ctx.save();
    roundRect(ctx, px, y, posterW, posterH, 14);
    ctx.clip();
    const img = posters[i];
    if (img) ctx.drawImage(img, px, y, posterW, posterH);
    else {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(px, y, posterW, posterH);
    }
    ctx.restore();

    // Назва і рік
    const tx = px + posterW + 36;
    const ratingW = item.userRating !== null ? 190 : 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 42px ${FONT}`;
    ctx.fillText(fitText(ctx, item.title, W - tx - ratingW - 60), tx, y + posterH / 2 - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = `500 32px ${FONT}`;
    ctx.fillText(`${item.mediaType === 'tv' ? 'серіал · ' : ''}${item.year ?? ''}`, tx, y + posterH / 2 + 42);

    // Оцінка
    if (item.userRating !== null) {
      ctx.fillStyle = GOLD;
      ctx.font = `800 52px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`★ ${formatRating(item.userRating)}`, W - 70, y + posterH / 2 + 18);
      ctx.textAlign = 'left';
    }
  });

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = `600 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Мій Топ · дані TMDB', W / 2, H - 60);
  ctx.textAlign = 'left';
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  );
}

/** Малює картинку 1080×1920 (формат сторіс) з топ-10 списку */
export async function renderTopImage(list: UserList): Promise<Blob> {
  const items = list.items.slice(0, MAX_ITEMS);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступний');

  const posters = await Promise.all(
    items.map((i) => (i.posterPath ? loadImage(`https://image.tmdb.org/t/p/w342${i.posterPath}`) : Promise.resolve(null))),
  );
  draw(ctx, list, items, posters);
  try {
    return await toBlob(canvas);
  } catch {
    // Якщо постери «забруднили» canvas (CORS) — малюємо без них
    draw(ctx, list, items, items.map(() => null));
    return toBlob(canvas);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Ділиться картинкою: Android — системне меню, браузер — Web Share або завантаження */
export async function shareImage(blob: Blob, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (isNativeApp()) {
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: await blobToBase64(blob),
      directory: Directory.Cache,
    });
    try {
      await Share.share({ files: [uri] });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }

  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
      // NotAllowedError (минула «активація» жесту) — просто завантажуємо файл
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
