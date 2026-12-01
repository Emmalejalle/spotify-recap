"use client";

import { useState } from "react";
import { Cover } from "@/components/ui/Cover";
import { CardGrid, MediaCard } from "@/components/ui/MediaCard";
import { Paged } from "@/components/ui/Paged";
import { Empty, Section } from "@/components/ui/Section";
import { LIST_GRID, ListHead } from "@/components/ui/TrackList";
import { fmtDuration, nf, periodLabel, periodPhrase } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { aggregate, ranked } from "@/lib/stats/aggregate";
import { periodKey, rangeOf } from "@/lib/stats/range";
import { spotifyUrl } from "@/lib/spotify";
import { useData } from "@/lib/store/DataProvider";

/** Podcasts et vidéos : émissions puis épisodes, classés par temps d'écoute. */
export function PodcastsView() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  const [show, setShow] = useState<number | null>(null);
  if (!ds || !ix) return null;

  const [lo, hi] = rangeOf(ix, links.period);
  const A = aggregate(ix, lo, hi);
  const shows = ranked(ix, A, "show", "time");
  const allEpisodes = ranked(ix, A, "episode", "time");
  const selected = show !== null && A.showMs[show] > 0 ? show : null;
  const episodes = selected === null ? allEpisodes : allEpisodes.filter((e) => ix.episodeShow[e] === selected);

  if (!shows.length) {
    return (
      <>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight">Podcasts</h1>
        <Empty>Aucun podcast écouté {periodPhrase(links.period)}.</Empty>
      </>
    );
  }

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Podcasts & vidéos</h1>
        <span className="text-[13px] text-muted">
          {periodLabel(links.period)} · {fmtDuration(A.podcastMs)}
        </span>
      </div>

      <CardGrid>
        {Array.from(shows).map((s) => (
          <MediaCard
            key={s}
            name={ds.shows[s]}
            sub={`${fmtDuration(A.showMs[s])} · ${nf(A.showPlays[s])} écoutes`}
            selected={selected === s}
            onClick={() => setShow(selected === s ? null : s)}
          />
        ))}
      </CardGrid>

      <Section
        title="Épisodes"
        sub={selected === null ? "clique une émission pour filtrer" : `${ds.shows[selected]} · clique à nouveau pour tout voir`}
      >
        <ListHead first="Épisode" third="" sortable={false} metric="time" />
        <Paged key={`${periodKey(links.period)}:${selected}`} total={episodes.length}>
          {(limit) =>
            Array.from(episodes.subarray(0, limit)).map((e, i) => {
              const ep = ds.episodes[e];
              const url = spotifyUrl(ep.uri);
              const content = (
                <>
                  <span className="text-right text-[15px] text-muted tabular-nums">{i + 1}</span>
                  <div className="flex min-w-0 items-center gap-3">
                    <Cover name={ds.shows[ep.show]} className="size-[42px] text-[13px]" />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium">{ep.name}</p>
                      <p className="truncate text-[13px] text-muted">{ds.shows[ep.show]}</p>
                    </div>
                  </div>
                  <span className="hidden md:block" />
                  <span className="hidden text-right tabular-nums md:block">{nf(A.episodePlays[e])}</span>
                  <span className="text-right text-muted tabular-nums">{fmtDuration(A.episodeMs[e])}</span>
                </>
              );
              const cls = `${LIST_GRID} min-h-14 items-center rounded-[5px] py-1.5`;
              return url ? (
                <a
                  key={e}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Ouvrir l’épisode dans Spotify"
                  className={`${cls} hover:bg-hover`}
                >
                  {content}
                </a>
              ) : (
                <div key={e} className={cls}>
                  {content}
                </div>
              );
            })
          }
        </Paged>
      </Section>
    </>
  );
}
