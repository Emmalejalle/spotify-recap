"use client";

import { AppLink } from "@/components/ui/AppLink";
import { Cover } from "@/components/ui/Cover";
import { fmtClock, fmtDate, fmtTime } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { rangeOf } from "@/lib/stats/range";
import { lastTrackStream } from "@/lib/stats/recap";
import { spotifyUrl } from "@/lib/spotify";
import { useData } from "@/lib/store/DataProvider";
import { Icon } from "./icons";

/** Barre « lecteur » : la dernière écoute de la période (décorative, rien n'est joué). */
export function PlayerBar() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;

  const [lo, hi] = rangeOf(ix, links.period);
  const i = lastTrackStream(ix, lo, hi);

  return (
    <footer className="fixed inset-x-0 bottom-0 z-20 h-16 bg-bg px-3 md:h-[84px] md:px-2 md:pb-2">
      {i < 0 ? (
        <p className="flex h-full items-center px-2.5 text-[13px] text-muted">Aucune écoute sur cette période</p>
      ) : (
        playerContent(i)
      )}
    </footer>
  );

  function playerContent(i: number) {
    const t = ds!.tracks[ds!.item[i]];
    const album = ds!.albums[t.album];
    const url = spotifyUrl(t.uri);
    return (
      <div className="grid h-full grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] md:px-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Cover name={album.name || t.name} className="size-12 text-sm md:size-14" />
          <div className="min-w-0">
            <AppLink href={links.track(ds!.item[i])} className="block truncate text-[15px] font-medium hover:underline">
              {t.name}
            </AppLink>
            <AppLink href={links.artist(t.artist)} className="block truncate text-[13px] text-muted hover:text-text hover:underline">
              {ds!.artists[t.artist]}
            </AppLink>
          </div>
        </div>

        <div className="hidden flex-col items-center gap-1.5 md:flex">
          <div className="flex items-center gap-5 text-muted" aria-hidden>
            <Icon name="shuffle" className="size-[18px]" />
            <Icon name="prev" className="size-[18px]" />
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                title="Ouvrir dans Spotify"
                className="grid size-[34px] place-items-center rounded-full bg-text text-bg hover:scale-105"
              >
                <Icon name="play" className="size-4" />
              </a>
            ) : (
              <span className="grid size-[34px] place-items-center rounded-full bg-text text-bg">
                <Icon name="play" className="size-4" />
              </span>
            )}
            <Icon name="next" className="size-[18px]" />
            <Icon name="repeat" className="size-[18px]" />
          </div>
          <div className="flex w-full max-w-[560px] items-center gap-2 text-[11px] text-muted tabular-nums">
            <span>{fmtClock(ds!.ms[i])}</span>
            <span className="h-1 flex-1 rounded-full bg-text" />
            <span>{fmtClock(ds!.ms[i])}</span>
          </div>
        </div>

        <p className="hidden text-right text-[12.5px] text-muted md:block">
          Dernière écoute{links.period.y ? " de la période" : ""}
          <br />
          <b className="text-text">
            {fmtDate(ds!.ts[i])} à {fmtTime(ds!.ts[i])}
          </b>
        </p>
      </div>
    );
  }
}
