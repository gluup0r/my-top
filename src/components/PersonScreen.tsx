'use client';

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { fetchPerson } from '@/lib/api';
import { formatDate, formatVote, profileUrl, yearsBetween } from '@/lib/format';
import type { PersonCredit, TitleSummary } from '@/lib/types';
import { openTitle } from '@/store/useNav';
import { itemKey } from '@/store/useTopStore';
import { AddTitleSheet } from './AddTitleSheet';
import { PlusIcon, StarIcon } from './Icons';
import { Poster } from './Poster';
import { DetailsTextSkeleton } from './Skeletons';
import type { ToastData } from './Toast';
import { useMyRating } from './title/TitleCard';
import { ErrorBox, ExpandableText, ExternalLink, ScreenHeader, Section, Segmented } from './ui';

type Tab = 'acting' | 'crew';
type Sort = 'popular' | 'year';

export function PersonScreen({
  id,
  onBack,
  onToast,
}: {
  id: number;
  onBack: () => void;
  onToast: (t: Omit<ToastData, 'id'>) => void;
}) {
  const { state, retry } = useAsync((signal) => fetchPerson(id, signal), [id]);
  const data = state.status === 'success' ? state.data : null;
  const [tab, setTab] = useState<Tab | null>(null);
  const [sort, setSort] = useState<Sort>('popular');
  const [addTarget, setAddTarget] = useState<TitleSummary | null>(null);

  // За замовчуванням — вкладка, якою людина відома (актор чи знімальна група)
  const activeTab: Tab =
    tab ?? (data && data.acting.length === 0 ? 'crew' : data?.department === 'Актор' || !data ? 'acting' : 'crew');

  const credits = useMemo(() => {
    const list = data ? (activeTab === 'acting' ? data.acting : data.crew) : [];
    if (sort === 'popular') return list;
    return [...list].sort((a, b) => (b.date ?? '0').localeCompare(a.date ?? '0'));
  }, [data, activeTab, sort]);

  const age = data?.birthday ? yearsBetween(data.birthday, data.deathday) : null;
  const photo = profileUrl(data?.profilePath, 'h632');

  return (
    <div className="min-h-full pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <ScreenHeader title={data?.name ?? ''} onBack={onBack} />

      <div className="space-y-7 px-4 pt-4">
        {state.status === 'loading' && <DetailsTextSkeleton />}
        {state.status === 'error' && <ErrorBox message={state.message} onRetry={retry} />}

        {data && (
          <>
            <div className="flex gap-4">
              <div className="flex h-[180px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/5 text-5xl text-white/20">
                {photo ? <img src={photo} alt={data.name} className="h-full w-full object-cover" /> : '👤'}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 pt-1 text-sm">
                <h1 className="text-2xl font-extrabold leading-tight">{data.name}</h1>
                {data.department && <p className="text-accent">{data.department}</p>}
                {data.birthday && (
                  <p className="text-white/60">
                    {formatDate(data.birthday)}
                    {age !== null && !data.deathday && ` (${age} р.)`}
                  </p>
                )}
                {data.deathday && (
                  <p className="text-white/60">
                    † {formatDate(data.deathday)}
                    {age !== null && ` (${age} р.)`}
                  </p>
                )}
                {data.placeOfBirth && <p className="text-white/45">{data.placeOfBirth}</p>}
                {data.imdbId && (
                  <ExternalLink
                    href={`https://www.imdb.com/name/${data.imdbId}/`}
                    className="inline-block rounded-full bg-[#f5c518] px-3 py-1 text-sm font-extrabold text-black"
                  >
                    IMDb ↗
                  </ExternalLink>
                )}
              </div>
            </div>

            {data.biography && (
              <Section title="Біографія">
                <ExpandableText text={data.biography} lines={6} />
              </Section>
            )}

            <Section title="Фільмографія">
              {data.acting.length > 0 && data.crew.length > 0 && (
                <Segmented
                  label="Тип ролей"
                  value={activeTab}
                  onChange={setTab}
                  options={[
                    { value: 'acting', label: `Актор · ${data.acting.length}` },
                    { value: 'crew', label: `Знімальна група · ${data.crew.length}` },
                  ]}
                />
              )}
              <Segmented
                label="Сортування"
                value={sort}
                onChange={setSort}
                options={[
                  { value: 'popular', label: 'Відомі' },
                  { value: 'year', label: 'За роком' },
                ]}
              />
              <ul className="space-y-1">
                {credits.map((c) => (
                  <CreditRow key={itemKey(c)} credit={c} onAdd={() => setAddTarget(c)} />
                ))}
              </ul>
              {credits.length === 0 && <p className="py-6 text-center text-white/40">Тут порожньо</p>}
            </Section>
          </>
        )}
      </div>

      {addTarget && (
        <AddTitleSheet
          title={addTarget}
          onClose={() => setAddTarget(null)}
          onAdded={({ listName, position }) =>
            onToast({ message: `«${addTarget.title}» → ${listName}, #${position}` })
          }
        />
      )}
    </div>
  );
}

function CreditRow({ credit, onAdd }: { credit: PersonCredit; onAdd: () => void }) {
  const mine = useMyRating(credit);
  return (
    <li className="flex items-center gap-3 rounded-2xl p-1.5 active:bg-white/5">
      <button
        type="button"
        onClick={() => openTitle(credit.mediaType, credit.id)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <Poster path={credit.posterPath} size="w342" className="h-[72px] w-12 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-medium leading-snug">{credit.title}</p>
          {credit.role && <p className="truncate text-xs text-white/50">{credit.role}</p>}
          <p className="mt-0.5 flex items-center gap-1 text-xs text-white/40">
            {credit.mediaType === 'movie' ? '🎬' : '📺'} {credit.year ?? 'скоро'}
            {credit.voteAverage > 0 && (
              <>
                {' '}
                · <StarIcon width={10} height={10} className="text-accent" /> {formatVote(credit.voteAverage)}
              </>
            )}
          </p>
        </div>
      </button>
      {mine ? (
        <span className="shrink-0 rounded-lg bg-accent/15 px-2 py-1 text-sm font-bold text-accent">
          {mine.rating !== null ? `★ ${mine.rating === 10 ? '10' : mine.rating.toFixed(1)}` : '✓'}
        </span>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Додати «${credit.title}»`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-accent active:scale-90"
        >
          <PlusIcon width={18} height={18} />
        </button>
      )}
    </li>
  );
}
