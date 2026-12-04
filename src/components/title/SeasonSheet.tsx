'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { fetchSeason } from '@/lib/api';
import { formatDate, formatRuntime, formatVote } from '@/lib/format';
import type { EpisodeItem } from '@/lib/types';
import { BottomSheet } from '../BottomSheet';
import { StarIcon } from '../Icons';
import { DetailsTextSkeleton } from '../Skeletons';
import { ErrorBox, ExpandableText } from '../ui';

export function SeasonSheet({
  tvId,
  seasonNumber,
  title,
  onClose,
}: {
  tvId: number;
  seasonNumber: number;
  title: string;
  onClose: () => void;
}) {
  const { state, retry } = useAsync((signal) => fetchSeason(tvId, seasonNumber, signal), [tvId, seasonNumber]);

  return (
    <BottomSheet open onClose={onClose} size="tall" title={title}>
      <div className="space-y-3 px-4 pb-8">
        {state.status === 'loading' && <DetailsTextSkeleton />}
        {state.status === 'error' && <ErrorBox message={state.message} onRetry={retry} />}
        {state.status === 'success' && (
          <>
            {state.data.overview && <ExpandableText text={state.data.overview} lines={3} />}
            <ol className="space-y-3">
              {state.data.episodes.map((ep) => (
                <Episode key={ep.episodeNumber} season={seasonNumber} episode={ep} />
              ))}
            </ol>
            {state.data.episodes.length === 0 && <p className="py-8 text-center text-white/40">Серій ще немає</p>}
          </>
        )}
      </div>
    </BottomSheet>
  );
}

function Episode({ season, episode }: { season: number; episode: EpisodeItem }) {
  const [open, setOpen] = useState(false);
  const meta = [formatDate(episode.airDate), formatRuntime(episode.runtime)].filter(Boolean).join(' · ');
  return (
    <li className="overflow-hidden rounded-2xl bg-white/5">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full gap-3 p-2 text-left">
        <div className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-white/5">
          {episode.stillPath && (
            <img
              src={`https://image.tmdb.org/t/p/w300${episode.stillPath}`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <p className="text-xs font-semibold text-accent">
            S{season} · E{episode.episodeNumber}
          </p>
          <p className="line-clamp-2 font-medium leading-snug">{episode.name}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-white/45">
            {meta}
            {episode.voteAverage > 0 && (
              <>
                {meta && ' ·'} <StarIcon width={11} height={11} className="text-accent" />
                {formatVote(episode.voteAverage)}
              </>
            )}
          </p>
        </div>
      </button>
      {open && episode.overview && <p className="px-3 pb-3 text-sm leading-relaxed text-white/70">{episode.overview}</p>}
    </li>
  );
}
