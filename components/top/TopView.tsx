"use client";

import { useState } from "react";
import { MetricChips } from "@/components/ui/MetricChips";
import { Empty } from "@/components/ui/Section";
import { ShowMore } from "@/components/ui/ShowMore";
import { AlbumList, ArtistList, TrackList } from "@/components/ui/TrackList";
import { nf, periodLabel } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { aggregate, ranked } from "@/lib/stats/aggregate";
import { memo } from "@/lib/stats/derive";
import { periodKey, rangeOf } from "@/lib/stats/range";
import { useData } from "@/lib/store/DataProvider";

export type TopKind = "track" | "artist" | "album";

const TITLES: Record<TopKind, string> = {
  track: "Top titres",
  artist: "Top artistes",
  album: "Top albums",
};

const PAGE = 100;
const STEP = 200;

export function TopView({ kind }: { kind: TopKind }) {
  const { dataset: ds, index: ix } = useData();
  const { period, metric } = useLinks();
  if (!ds || !ix) return null;

  const [lo, hi] = rangeOf(ix, period);
  const A = aggregate(ix, lo, hi);
  let ids = ranked(ix, A, kind, metric);
  if (kind === "album") {
    // L'export basique n'a pas d'albums (nom vide) : on les écarte.
    ids = memo(ix, `named-albums:${lo}:${hi}:${metric}`, () => ids.filter((b) => ds.albums[b].name !== ""));
  }

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">{TITLES[kind]}</h1>
        <span className="text-[13px] text-muted">
          {periodLabel(period)} · {nf(ids.length)} au total
        </span>
      </div>
      <MetricChips />
      {ids.length === 0 ? (
        <Empty>
          {kind === "album" && ds.mode === "basic"
            ? "L’export basique ne contient pas les albums : demande l’Extended streaming history pour les voir."
            : undefined}
        </Empty>
      ) : (
        // La clé remet la pagination à zéro quand la période ou le tri change.
        <Paged key={`${periodKey(period)}:${metric}`} kind={kind} ids={ids} A={A} />
      )}
    </>
  );
}

function Paged({ kind, ids, A }: { kind: TopKind; ids: Int32Array; A: ReturnType<typeof aggregate> }) {
  const [limit, setLimit] = useState(PAGE);
  const shown = ids.subarray(0, limit);
  return (
    <>
      {kind === "track" && <TrackList ids={shown} plays={A.trackPlays} ms={A.trackMs} />}
      {kind === "artist" && <ArtistList ids={shown} plays={A.artistPlays} ms={A.artistMs} />}
      {kind === "album" && <AlbumList ids={shown} plays={A.albumPlays} ms={A.albumMs} />}
      <ShowMore shown={shown.length} total={ids.length} onMore={() => setLimit((l) => l + STEP)} />
    </>
  );
}
