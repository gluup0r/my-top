'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { fetchTitleFull } from '@/lib/api';
import {
  backdropUrl,
  formatDate,
  formatMoney,
  formatRuntime,
  formatVote,
  plural,
  posterUrl,
  profileUrl,
  translateStatus,
} from '@/lib/format';
import type { MediaType, ProviderItem, TitleFull, TitleSummary, VideoItem } from '@/lib/types';
import { openPerson, openTitle } from '@/store/useNav';
import { itemKey, useTopStore } from '@/store/useTopStore';
import { AddTitleSheet } from './AddTitleSheet';
import { PlusIcon, StarIcon } from './Icons';
import { Poster } from './Poster';
import { DetailsTextSkeleton } from './Skeletons';
import type { ToastData } from './Toast';
import { Lightbox } from './title/Lightbox';
import { MyEntry } from './title/MyEntry';
import { SeasonSheet } from './title/SeasonSheet';
import { TitleCard } from './title/TitleCard';
import { TrailerPlayer } from './title/TrailerPlayer';
import { ErrorBox, ExpandableText, ExternalLink, HScroll, ScreenHeader, Section } from './ui';

interface TitleScreenProps {
  mediaType: MediaType;
  id: number;
  listId?: string;
  onBack: () => void;
  onToast: (t: Omit<ToastData, 'id'>) => void;
}

function totalRuntime(d: TitleFull): number | null {
  if (d.mediaType === 'movie') return d.runtime;
  return d.episodes && d.episodeRuntime ? d.episodes * d.episodeRuntime : null;
}

export function TitleScreen({ mediaType, id, listId, onBack, onToast }: TitleScreenProps) {
  const { state, retry } = useAsync((signal) => fetchTitleFull(mediaType, id, signal), [mediaType, id]);
  const data = state.status === 'success' ? state.data : null;

  const key = itemKey({ mediaType, id });
  const allLists = useTopStore((s) => s.lists);
  const memberships = useMemo(() => allLists.filter((l) => l.items.some((i) => itemKey(i) === key)), [allLists, key]);
  const cached = memberships[0]?.items.find((i) => itemKey(i) === key);
  const inWatchlist = useTopStore((s) => s.watchlist.some((w) => itemKey(w) === key));
  const addToWatchlist = useTopStore((s) => s.addToWatchlist);
  const removeFromWatchlist = useTopStore((s) => s.removeFromWatchlist);
  const updateTitleMeta = useTopStore((s) => s.updateTitleMeta);
  const restoreItem = useTopStore((s) => s.restoreItem);

  const [addTarget, setAddTarget] = useState<TitleSummary | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [trailer, setTrailer] = useState<VideoItem | null>(null);
  const [season, setSeason] = useState<{ number: number; name: string } | null>(null);

  // Оновлюємо збережені дані тайтлу (назва, постер, жанри, тривалість для статистики)
  useEffect(() => {
    if (!data) return;
    updateTitleMeta(mediaType, id, {
      title: data.title,
      originalTitle: data.originalTitle,
      year: data.year,
      posterPath: data.posterPath,
      voteAverage: data.voteAverage,
      genreIds: data.genreIds,
      runtime: totalRuntime(data),
      detailsSyncedAt: Date.now(),
    });
  }, [data, mediaType, id, updateTitleMeta]);

  const title = data?.title ?? cached?.title ?? '';
  const backdrop = backdropUrl(data?.backdropPath, 'w780');

  return (
    <div className="min-h-full pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      {/* Кнопка «Назад» завжди видно поверх контенту */}
      <div className="sticky top-0 z-30 h-0">
        <ScreenHeader onBack={onBack} transparent />
      </div>

      {/* ---------- Шапка ---------- */}
      <div className="relative">
        <div className="relative h-[260px] w-full overflow-hidden bg-surface-2">
          {backdrop && <img src={backdrop} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10" />
        </div>
        <div className="relative -mt-28 flex gap-4 px-4">
          <Poster
            path={data?.posterPath ?? cached?.posterPath ?? null}
            size="w500"
            eager
            alt={`Постер «${title}»`}
            className="h-[171px] w-[114px] rounded-xl shadow-2xl ring-1 ring-white/10"
          />
          <div className="min-w-0 flex-1 self-end pb-1">
            <h1 className="text-2xl font-extrabold leading-tight">{title || '…'}</h1>
            {data && data.originalTitle !== data.title && (
              <p className="mt-1 text-sm text-white/45">{data.originalTitle}</p>
            )}
            {data && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-white/60">
                {data.mediaType === 'movie' ? '🎬' : '📺'} {data.year ?? '—'}
                {data.certification && (
                  <span className="rounded border border-white/30 px-1 text-xs">{data.certification}</span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-8 px-4 pt-5">
        {state.status === 'loading' && <DetailsTextSkeleton />}
        {state.status === 'error' && <ErrorBox message={state.message} onRetry={retry} />}

        {data && (
          <>
            {/* ---------- Рейтинг TMDB, жанри, слоган ---------- */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-3 py-1.5 text-sm">
                  <StarIcon width={15} height={15} className="text-accent" />
                  <b>{formatVote(data.voteAverage)}</b>
                  <span className="text-white/40">TMDB · {data.voteCount.toLocaleString('uk-UA')}</span>
                </span>
                {data.imdbId && (
                  <ExternalLink
                    href={`https://www.imdb.com/title/${data.imdbId}/`}
                    className="rounded-full bg-[#f5c518] px-3 py-1.5 text-sm font-extrabold text-black"
                  >
                    IMDb ↗
                  </ExternalLink>
                )}
              </div>
              {data.genres.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {data.genres.map((g) => (
                    <li key={g} className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/70">
                      {g}
                    </li>
                  ))}
                </ul>
              )}
              {data.tagline && <p className="italic text-white/60">«{data.tagline}»</p>}
            </div>

            {/* ---------- Мій запис / додати ---------- */}
            {memberships.length > 0 ? (
              <div className="space-y-2">
                <MyEntry
                  lists={memberships}
                  initialListId={listId}
                  mediaType={mediaType}
                  id={id}
                  onRemoved={(list, item, index) =>
                    onToast({
                      message: `Прибрано зі списку «${list.name}»`,
                      actionLabel: 'Скасувати',
                      onAction: () => restoreItem(list.id, item, index),
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => setAddTarget(data)}
                  className="w-full py-2 text-sm text-white/50 underline"
                >
                  Додати ще в один список
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  onClick={() => setAddTarget(data)}
                  className="tap flex h-14 items-center justify-center gap-2 rounded-2xl bg-accent font-bold text-black"
                >
                  <PlusIcon /> Додати в топ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (inWatchlist) {
                      removeFromWatchlist(key);
                      onToast({ message: 'Прибрано з «Хочу подивитись»' });
                    } else {
                      addToWatchlist(data);
                      onToast({ message: 'Додано в «Хочу подивитись»' });
                    }
                  }}
                  className={`tap flex h-14 items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-semibold ${
                    inWatchlist ? 'bg-white text-black' : 'bg-white/10'
                  }`}
                >
                  👀 {inWatchlist ? 'У списку' : 'Хочу'}
                </button>
              </div>
            )}

            {/* ---------- Опис ---------- */}
            <Section title="Опис">
              <ExpandableText text={data.overview || 'Опису поки немає ні українською, ні англійською.'} />
            </Section>

            <Facts data={data} />

            {data.providers && <Providers providers={data.providers} />}

            {data.videos.length > 0 && (
              <Section title="Трейлери та відео">
                <HScroll>
                  {data.videos.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setTrailer(v)}
                      className="w-[240px] shrink-0 snap-start text-left"
                    >
                      <div className="relative aspect-video overflow-hidden rounded-xl bg-white/5">
                        <img
                          src={`https://i.ytimg.com/vi/${v.key}/hqdefault.jpg`}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-xl">▶</span>
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-tight">{v.name}</p>
                    </button>
                  ))}
                </HScroll>
              </Section>
            )}

            {data.cast.length > 0 && (
              <Section title="Актори">
                <HScroll>
                  {data.cast.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openPerson(c.id)}
                      className="w-[96px] shrink-0 snap-start text-left"
                    >
                      <PersonPhoto path={c.profilePath} className="h-[128px] w-[96px] rounded-xl" />
                      <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-tight">{c.name}</p>
                      {c.character && <p className="line-clamp-2 text-xs text-white/45">{c.character}</p>}
                    </button>
                  ))}
                </HScroll>
              </Section>
            )}

            {(data.createdBy.length > 0 || data.crew.length > 0) && (
              <Section title="Знімальна група">
                <dl className="space-y-3">
                  {data.createdBy.length > 0 && (
                    <CrewRow role="Автори шоу" people={data.createdBy} />
                  )}
                  {data.crew.map((g) => (
                    <CrewRow key={g.role} role={g.role} people={g.people} />
                  ))}
                </dl>
              </Section>
            )}

            {data.images.length > 0 && (
              <Section title={`Кадри · ${data.images.length}`}>
                <HScroll>
                  {data.images.map((img, i) => (
                    <button
                      key={img.filePath}
                      type="button"
                      onClick={() => setLightboxIndex(i)}
                      className="aspect-video w-[220px] shrink-0 snap-start overflow-hidden rounded-xl bg-white/5"
                    >
                      <img
                        src={`https://image.tmdb.org/t/p/w300${img.filePath}`}
                        alt={`Кадр ${i + 1}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </HScroll>
              </Section>
            )}

            {data.seasonList.length > 0 && (
              <Section title={`Сезони · ${data.seasonList.length}`}>
                <ul className="space-y-2">
                  {data.seasonList.map((s) => (
                    <li key={s.seasonNumber}>
                      <button
                        type="button"
                        onClick={() => setSeason({ number: s.seasonNumber, name: s.name })}
                        className="flex w-full items-center gap-3 rounded-2xl bg-white/5 p-2 text-left active:bg-white/10"
                      >
                        <Poster path={s.posterPath} size="w342" className="h-[72px] w-12 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{s.name}</p>
                          <p className="text-sm text-white/50">
                            {s.episodeCount} {plural(s.episodeCount, ['серія', 'серії', 'серій'])}
                            {s.airDate && ` · ${s.airDate.slice(0, 4)}`}
                            {s.voteAverage > 0 && ` · ★ ${formatVote(s.voteAverage)}`}
                          </p>
                        </div>
                        <span className="pr-2 text-white/30">›</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {data.recommendations.length > 0 && (
              <Section title="Схожі">
                <HScroll>
                  {data.recommendations.map((r) => (
                    <TitleCard
                      key={itemKey(r)}
                      title={r}
                      onOpen={() => openTitle(r.mediaType, r.id)}
                      onAdd={() => setAddTarget(r)}
                    />
                  ))}
                </HScroll>
              </Section>
            )}

            <p className="text-center text-xs text-white/25">
              Дані: TMDB{data.providers ? ' · JustWatch' : ''}
            </p>
          </>
        )}
      </div>

      {addTarget && (
        <AddTitleSheet
          title={addTarget}
          preferredListId={listId}
          onClose={() => setAddTarget(null)}
          onAdded={({ listName, position }) =>
            onToast({ message: `«${addTarget.title}» → ${listName}, #${position}` })
          }
        />
      )}
      {lightboxIndex !== null && data && (
        <Lightbox images={data.images} startIndex={lightboxIndex} onClose={() => setLightboxIndex(null)} />
      )}
      {trailer && <TrailerPlayer video={trailer} onClose={() => setTrailer(null)} />}
      {season && (
        <SeasonSheet tvId={id} seasonNumber={season.number} title={season.name} onClose={() => setSeason(null)} />
      )}
    </div>
  );
}

function PersonPhoto({ path, className }: { path: string | null; className: string }) {
  const src = profileUrl(path, 'w185');
  return (
    <div className={`flex items-center justify-center overflow-hidden bg-white/5 text-3xl text-white/20 ${className}`}>
      {src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : '👤'}
    </div>
  );
}

function CrewRow({ role, people }: { role: string; people: { id: number; name: string }[] }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-white/40">{role}</dt>
      <dd className="mt-1 flex flex-wrap gap-1.5">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => openPerson(p.id)}
            className="rounded-full bg-white/5 px-3 py-1.5 text-sm active:bg-white/10"
          >
            {p.name}
          </button>
        ))}
      </dd>
    </div>
  );
}

function Facts({ data }: { data: TitleFull }) {
  const rows: [string, string | null][] =
    data.mediaType === 'movie'
      ? [
          ['Дата виходу', formatDate(data.releaseDate)],
          ['Тривалість', formatRuntime(data.runtime)],
          ['Країна', data.countries.join(', ') || null],
          ['Мова оригіналу', data.originalLanguage],
          ['Статус', translateStatus(data.status)],
          ['Бюджет', formatMoney(data.budget)],
          ['Касові збори', formatMoney(data.revenue)],
        ]
      : [
          ['Перша серія', formatDate(data.releaseDate)],
          ['Остання серія', formatDate(data.lastAirDate)],
          [
            'Сезонів / серій',
            data.seasons || data.episodes ? `${data.seasons ?? '—'} / ${data.episodes ?? '—'}` : null,
          ],
          ['Тривалість серії', formatRuntime(data.episodeRuntime)],
          ['Країна', data.countries.join(', ') || null],
          ['Мова оригіналу', data.originalLanguage],
          ['Статус', translateStatus(data.status)],
        ];
  const visible = rows.filter((r): r is [string, string] => Boolean(r[1]));
  if (!visible.length) return null;
  return (
    <Section title="Інформація">
      <dl className="grid grid-cols-2 gap-2">
        {visible.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white/5 p-3">
            <dt className="text-xs text-white/40">{label}</dt>
            <dd className="mt-0.5 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Providers({ providers }: { providers: NonNullable<TitleFull['providers']> }) {
  const groups: [string, ProviderItem[]][] = [
    ['За підпискою', providers.flatrate],
    ['Безкоштовно', providers.free],
    ['Оренда', providers.rent],
    ['Купівля', providers.buy],
  ];
  return (
    <Section
      title="Де подивитися в Україні"
      action={
        providers.link ? (
          <ExternalLink href={providers.link} className="text-sm text-accent">
            Відкрити ↗
          </ExternalLink>
        ) : undefined
      }
    >
      <div className="space-y-3">
        {groups
          .filter(([, list]) => list.length)
          .map(([label, list]) => (
            <div key={label}>
              <p className="mb-1.5 text-xs uppercase tracking-wide text-white/40">{label}</p>
              <div className="flex flex-wrap gap-2">
                {list.map((p) => (
                  <span key={p.id} className="flex items-center gap-2 rounded-xl bg-white/5 py-1 pl-1 pr-3 text-sm">
                    {p.logoPath && (
                      <img src={posterUrl(p.logoPath, 'w92') ?? ''} alt="" className="h-8 w-8 rounded-lg" loading="lazy" />
                    )}
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
      </div>
    </Section>
  );
}
