"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useNavigate } from "@/lib/hashState";
import type { ReactNode } from "react";
import { fmtDuration, nf } from "@/lib/format";
import { useLinks } from "@/lib/period";
import type { Metric } from "@/lib/stats/aggregate";
import { useData } from "@/lib/store/DataProvider";
import { Cover } from "./Cover";

export const LIST_GRID =
  "grid grid-cols-[26px_minmax(0,1fr)_70px] gap-2.5 px-1.5 md:grid-cols-[36px_minmax(0,4fr)_minmax(0,3fr)_90px_90px] md:gap-3.5 md:px-3.5";

/** En-tête de liste avec tri par écoutes / temps (liens qui gardent la période). */
export function ListHead({
  first = "Titre",
  third = "Album",
  sortable = true,
  metric: forced,
}: {
  first?: string;
  third?: string;
  sortable?: boolean;
  /** Métrique imposée (liste non triable par l'utilisateur). */
  metric?: Metric;
}) {
  const links = useLinks();
  const metric = forced ?? links.metric;
  const { withMetric } = links;
  const sortCls = (m: Metric) =>
    `text-right ${sortable ? "hover:text-text" : ""} ${metric === m ? "text-accent" : ""}`;
  const col = (m: Metric, label: string, title: string, mobile: boolean) => {
    const cls = `${sortCls(m)} ${mobile ? "" : "hidden md:block"}`;
    return sortable ? (
      <AppLink href={withMetric(m)} scroll={false} title={title} className={cls}>
        {label}
      </AppLink>
    ) : (
      <span className={cls}>{label}</span>
    );
  };
  return (
    <div
      className={`${LIST_GRID} mb-2 border-b border-line bg-panel py-2 text-xs font-semibold uppercase tracking-wider text-muted`}
    >
      <span className="text-right">#</span>
      <span>{first}</span>
      <span className="hidden md:block">{third}</span>
      {col("plays", "Écoutes", "Trier par nombre d'écoutes (≥ 30 s)", metric === "plays")}
      {col("time", "Temps", "Trier par temps d'écoute", metric === "time")}
    </div>
  );
}

interface RowProps {
  href: string;
  rank: number;
  cover: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  third?: ReactNode;
  plays: number;
  ms: number;
}

/** Ligne cliquable ; les liens internes (artiste, album) restent cliquables séparément. */
export function ListRow({ href, rank, cover, title, subtitle, third, plays, ms }: RowProps) {
  const nav = useNavigate();
  const { metric } = useLinks();
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("a")) nav(href);
      }}
      onKeyDown={(e) => e.key === "Enter" && nav(href)}
      className={`${LIST_GRID} min-h-14 cursor-pointer items-center rounded-[5px] py-1.5 hover:bg-hover focus-visible:bg-hover focus-visible:outline-none`}
    >
      <span className="text-right text-[15px] text-muted tabular-nums">{rank}</span>
      <div className="flex min-w-0 items-center gap-3">
        {cover}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium">{title}</p>
          {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
        </div>
      </div>
      <span className="hidden truncate text-muted md:block">{third}</span>
      <span className={`text-right tabular-nums ${metric === "plays" ? "" : "hidden md:block"}`}>
        <b className="font-medium text-text">{nf(plays)}</b>
      </span>
      <span className={`text-right text-muted tabular-nums ${metric === "time" ? "" : "hidden md:block"}`}>
        {fmtDuration(ms)}
      </span>
    </div>
  );
}

const subLink = "hover:text-text hover:underline";

/** Liste de titres classés. */
export function TrackList({
  ids,
  plays,
  ms,
  start = 0,
  sortable = true,
}: {
  ids: ArrayLike<number>;
  plays: ArrayLike<number>;
  ms: ArrayLike<number>;
  start?: number;
  sortable?: boolean;
}) {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;
  const rows: ReactNode[] = [];
  for (let j = 0; j < ids.length; j++) {
    const k = ids[j];
    const t = ds.tracks[k];
    const album = ds.albums[t.album];
    rows.push(
      <ListRow
        key={k}
        href={links.track(k)}
        rank={start + j + 1}
        cover={<Cover name={album.name || t.name} className="size-[42px] text-[13px]" />}
        title={t.name}
        subtitle={
          <AppLink href={links.artist(t.artist)} className={subLink}>
            {ds.artists[t.artist]}
          </AppLink>
        }
        third={
          album.name ? (
            <AppLink href={links.album(t.album)} className={subLink}>
              {album.name}
            </AppLink>
          ) : null
        }
        plays={plays[k]}
        ms={ms[k]}
      />,
    );
  }
  return (
    <div className="flex flex-col">
      <ListHead sortable={sortable} />
      {rows}
    </div>
  );
}

/** Liste d'artistes classés. */
export function ArtistList({
  ids,
  plays,
  ms,
  start = 0,
}: {
  ids: ArrayLike<number>;
  plays: ArrayLike<number>;
  ms: ArrayLike<number>;
  start?: number;
}) {
  const { dataset: ds } = useData();
  const links = useLinks();
  if (!ds) return null;
  return (
    <div className="flex flex-col">
      <ListHead first="Artiste" third="" />
      {Array.from(ids).map((a, j) => (
        <ListRow
          key={a}
          href={links.artist(a)}
          rank={start + j + 1}
          cover={<Cover name={ds.artists[a]} round className="size-[42px] text-[13px]" />}
          title={ds.artists[a]}
          subtitle="Artiste"
          plays={plays[a]}
          ms={ms[a]}
        />
      ))}
    </div>
  );
}

/** Liste d'albums classés. */
export function AlbumList({
  ids,
  plays,
  ms,
  start = 0,
}: {
  ids: ArrayLike<number>;
  plays: ArrayLike<number>;
  ms: ArrayLike<number>;
  start?: number;
}) {
  const { dataset: ds } = useData();
  const links = useLinks();
  if (!ds) return null;
  return (
    <div className="flex flex-col">
      <ListHead first="Album" third="" />
      {Array.from(ids).map((b, j) => {
        const album = ds.albums[b];
        return (
          <ListRow
            key={b}
            href={links.album(b)}
            rank={start + j + 1}
            cover={<Cover name={album.name} className="size-[42px] text-[13px]" />}
            title={album.name}
            subtitle={
              <AppLink href={links.artist(album.artist)} className={subLink}>
                {ds.artists[album.artist]}
              </AppLink>
            }
            plays={plays[b]}
            ms={ms[b]}
          />
        );
      })}
    </div>
  );
}
