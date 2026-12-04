# Мій Топ — Android-застосунок (і веб-версія) для топів фільмів і серіалів

Next.js 15 · TypeScript · Tailwind CSS · Zustand · dnd-kit · **Capacitor 8** · TMDB API.

Один код збирається у дві версії:

| | Android-застосунок (APK) | Веб / PWA |
|---|---|---|
| Як встановити | файл `.apk` на телефон | відкрити сайт → «Додати на головний екран» |
| Сервер | не потрібен | Next.js (Vercel) |
| Ключ TMDB | вшитий у APK | на сервері |

## Можливості

- **Топи з оцінкою як на IMDb** (1.0–10.0, крок 0.1): місце за оцінкою, але його можна змінити; перетягування, ↑ ↓.
- **Свої списки** («Топ аніме», «Найкраще 2026»…) поряд із «Фільмами» та «Серіалами» + **👀 Хочу подивитись**.
- **Вигляд тир-лист** S / A / B / C / D (за оцінкою), **фільтри** (жанр, десятиліття, мін. оцінка) і пошук по топу.
- **Сторінка тайтлу**: кадр-фон, постер, опис, жанри, дати, тривалість/сезони, країна, віковий рейтинг, бюджет і збори,
  актори з фото, режисер/сценаристи/продюсери/композитор, трейлери (YouTube), галерея кадрів, де подивитися в Україні
  (JustWatch), схожі тайтли, сезони з серіями, посилання на IMDb.
- **Сторінка актора/режисера**: фото, біографія, фільмографія з кнопкою «додати».
- **Дати переглядів** і кількість переглядів для кожного тайтлу.
- **Статистика**: середня оцінка, розподіл оцінок, улюблені жанри, десятиліття, години переглядів.
- **Поділитися**: текстом для Telegram або **картинкою 1080×1920** з постерами для сторіс.
- **Імпорт з IMDb / Letterboxd** (CSV), **резервна копія JSON**, **синхронізація між пристроями** (Supabase).

## ☁️ Синхронізація (необовʼязково)

1. Зареєструйтесь на **supabase.com** → **New project** (безкоштовний план).
2. **SQL Editor** → вставте вміст `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email**: для простоти можна вимкнути «Confirm email»
   (інакше після реєстрації треба підтвердити пошту за посиланням з листа).
4. **Project Settings → API** (або **Data API / API Keys**): скопіюйте **Project URL** і **anon / publishable key**.
5. Впишіть їх:
   - у `.env.local`: `NEXT_PUBLIC_SUPABASE_URL=...` та `NEXT_PUBLIC_SUPABASE_ANON_KEY=...`
   - у GitHub → Settings → Secrets → Actions: `SUPABASE_URL` та `SUPABASE_ANON_KEY`
6. Зберіть застосунок заново. У застосунку: **⋯ → Синхронізація** → реєстрація/вхід.

Anon-ключ Supabase призначений для клієнтів; доступ до даних обмежують правила RLS зі `schema.sql`
(кожен бачить лише свій рядок).

---

## 📱 Варіант А — зібрати APK у хмарі GitHub (без Android Studio)

Найпростіший шлях: GitHub сам збере APK, ти просто завантажиш файл.

1. **Створи приватний репозиторій** на github.com і завантаж туди проєкт
   (папку `signing/` НЕ завантажуй — вона вже в `.gitignore`).
2. Відкрий **Settings → Secrets and variables → Actions → New repository secret** і додай три секрети:

   | Назва | Що вставити |
   |---|---|
   | `TMDB_READ_ACCESS_TOKEN` | токен з https://www.themoviedb.org/settings/api («API Read Access Token») |
   | `ANDROID_KEYSTORE_BASE64` | весь вміст файлу `signing/ANDROID_KEYSTORE_BASE64.txt` |
   | `ANDROID_KEYSTORE_PASSWORD` | вміст файлу `signing/ANDROID_KEYSTORE_PASSWORD.txt` |

3. Вкладка **Actions → Build Android APK → Run workflow**. Збірка триває ~5–8 хв.
4. Відкрий завершений запуск → блок **Artifacts → my-top-apk** → завантаж zip, всередині `my-top-1.0.N.apk`.
5. Перекинь APK на телефон (Telegram «Збережене», Google Диск, кабель) і відкрий його.
   Android попросить дозволити «Встановлення з невідомих джерел» для програми, з якої ти відкриваєш файл — дозволь.

Оновлення: просто запусти workflow ще раз і встанови новий APK поверх старого — дані збережуться,
бо всі версії підписані одним ключем із `signing/`. **Не губи папку `signing/`**: без неї
нову версію можна буде встановити лише після видалення старої (разом із топами — зроби бекап).

## 💻 Варіант Б — зібрати локально в Android Studio

Потрібно: Node.js 22+, [Android Studio](https://developer.android.com/studio) Otter (2025.2.1) або новіша.

```bash
npm install
cp .env.local.example .env.local      # впиши NEXT_PUBLIC_TMDB_READ_ACCESS_TOKEN
npm run android:init                   # перший раз: створює папку android/ та іконки
npm run android:open                   # відкриває проєкт в Android Studio
```

В Android Studio: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**,
або підключи телефон із увімкненою «Налагодженням по USB» і натисни ▶ Run.

Після змін у коді: `npm run android:sync`, потім знову збірка в Android Studio.

## 🔑 Куди вставити ключ TMDB

Файл **`.env.local`** у корені проєкту (поруч із `package.json`):

```env
# Android-застосунок (вшивається в APK під час npm run build:mobile)
NEXT_PUBLIC_TMDB_READ_ACCESS_TOKEN=eyJhbGciOi...

# Веб-версія (лишається на сервері)
TMDB_READ_ACCESS_TOKEN=eyJhbGciOi...
```

Для збірки через GitHub ключ береться із секрету `TMDB_READ_ACCESS_TOKEN`, файл `.env.local` там не потрібен.

> **Про безпеку ключа.** Ключ, вшитий в APK, теоретично можна дістати, розпакувавши файл.
> Для особистого застосунку це нормально (ключ TMDB безкоштовний і лише читає публічні дані).
> Якщо колись захочеш поширювати APK — задеплой веб-версію на Vercel і вкажи її адресу в
> `NEXT_PUBLIC_API_BASE_URL` (або змінну `API_BASE_URL` у GitHub): тоді застосунок ходить через
> твій сервер, і ключа в APK немає.

## 🌐 Веб-версія

```bash
npm run dev          # http://localhost:3000, ключ — TMDB_READ_ACCESS_TOKEN у .env.local
```

Деплой на Vercel + змінна `TMDB_READ_ACCESS_TOKEN` у налаштуваннях проєкту.

## Що відрізняється в Android-версії

- Експорт бекапу відкриває системне меню «Поділитися» (зберегти в Google Диск, «Файли», Telegram).
- Копіювання списку — через нативний буфер обміну, вібрація — через нативні хаптики.
- Кнопка «Назад» закриває відкриті вікна, а на головному екрані виходить із застосунку.
- Дані топів зберігаються всередині застосунку; при видаленні програми вони зникають — роби бекап.

## Структура

```
.github/workflows/android-apk.yml   # хмарна збірка підписаного APK
capacitor.config.ts                 # appId, назва, кольори системних панелей
assets/                             # джерела іконки та сплеш-екрана (генеруються в android/)
signing/                            # ключ підпису APK (НЕ комітити!)
src/
├─ app/                             # layout, page, api/tmdb/* (лише у веб-збірці)
├─ components/                      # TopApp, TabSwitcher, TopList, TopItemCard, SearchModal,
│                                   # TitleDetailsSheet, BackupSheet, BottomSheet, …
├─ lib/
│  ├─ tmdb-core.ts                  # клієнт TMDB (uk-UA → en-US фолбек), працює всюди
│  ├─ tmdb.ts                       # серверна обгортка + CORS для веб-API
│  ├─ api.ts                        # вибір режиму: свій API / віддалений API / напряму TMDB
│  ├─ native.ts, platform.ts        # Capacitor: буфер, файли, хаптики
│  └─ types.ts, backup.ts, share.ts, format.ts
├─ hooks/useDebounce.ts
└─ store/useTopStore.ts             # Zustand + persist
```

`npm run build:mobile` робить статичний експорт у `out/` (серверні `route.ts` у ньому пропускаються),
а Capacitor пакує `out/` всередину APK.
