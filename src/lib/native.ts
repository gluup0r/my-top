import { Clipboard } from '@capacitor/clipboard';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { isNativeApp } from './platform';

/** Легка вібрація: нативна в застосунку, navigator.vibrate у браузері */
export function hapticTap(): void {
  if (isNativeApp()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    return;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(10);
}

/** Копіювання в буфер через нативний плагін (у WebView navigator.clipboard не завжди доступний) */
export async function nativeCopy(text: string): Promise<boolean> {
  try {
    await Clipboard.write({ string: text });
    return true;
  } catch {
    return false;
  }
}

/**
 * У WebView <a download> не працює, тому в застосунку зберігаємо файл у кеш
 * і відкриваємо системне меню «Поділитися» (Google Диск, Telegram, «Файли»…).
 * Повертає false, якщо користувач закрив меню.
 */
export async function nativeShareFile(fileName: string, content: string): Promise<boolean> {
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ title: fileName, files: [uri] });
    return true;
  } catch {
    return false; // користувач скасував
  }
}
