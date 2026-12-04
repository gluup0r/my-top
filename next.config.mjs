/**
 * Дві збірки з одного коду:
 *  - веб (за замовчуванням): Next.js-сервер із роутами /api/tmdb/*
 *  - mobile (BUILD_TARGET=mobile): статичний експорт у ./out для Capacitor/Android.
 *    pageExtensions = ['tsx'] виключає route.ts — статичний експорт не підтримує серверні роути.
 */
const isMobile = process.env.BUILD_TARGET === 'mobile';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_IS_MOBILE: isMobile ? '1' : '',
  },
  ...(isMobile
    ? {
        output: 'export',
        pageExtensions: ['tsx'],
        images: { unoptimized: true },
      }
    : {
        async headers() {
          return [
            {
              // Service worker не повинен кешуватися браузером, інакше оновлення не підхопляться
              source: '/sw.js',
              headers: [
                { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
                { key: 'Service-Worker-Allowed', value: '/' },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
