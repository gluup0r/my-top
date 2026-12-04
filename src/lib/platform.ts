import { Capacitor } from '@capacitor/core';

/** Збірка для Android (статичний експорт, без серверних роутів) */
export const IS_MOBILE_BUILD = process.env.NEXT_PUBLIC_IS_MOBILE === '1';

/** Запущено всередині встановленого Android-застосунку */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
