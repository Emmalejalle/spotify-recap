"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useNavigate } from "@/lib/hashState";
import type { ReactNode } from "react";
import { fmtClock, fmtDate, fmtTime } from "@/lib/format";
import { FLAG } from "@/lib/parse/types";
import { useLinks } from "@/lib/period";
import { skipReasonId } from "@/lib/stats/rules";
import { useData } from "@/lib/store/DataProvider";
import { Cover } from "./Cover";

const GRID =
  "grid grid-cols-[44px_minmax(0,1fr)_64px] gap-2.5 px-1.5 md:grid-cols-[56px_minmax(0,4fr)_minmax(0,3fr)_70px_130px] md:gap-3.5 md:px-3.5";

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "danger" }) {
  return (
    <span
      className={`ml-1 inline-block rounded-[3px] bg-elev px-1.5 py-px text-[10.5px] font-semibold ${
        tone === "danger" ? "text-danger" : "text-muted"
      }`}
    >
      {children}
    </span>
  );
}

const subLink = "hover:text-text hover:underline";

/**
 * Liste de streams individuels (historique, page jour, page titre).
 * `withDate` : date + heure ; sinon heure seule.
 */
export function PlayList({ indices, withDate }: { indices: ArrayLike<number>; withDate?: boolean }) {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  const nav = useNavigate();
  if (!ds || !ix) return null;
  const skipId = skipReasonId(ds);

  const rows: ReactNode[] = [];
  for (let j = 0; j < indices.length; j++) {
    const i = indices[j];
    const k = ds.item[i];
    const f = ds.flags[i];
    const badges = (
      <>
        {skipId >= 0 && ds.reasonEnd[i] === skipId && <Badge tone="danger">passé</Badge>}
        {f & FLAG.SHUFFLE ? <Badge>aléatoire</Badge> : null}
        {f & FLAG.OFFLINE ? <Badge>hors ligne</Badge> : null}
        {f & FLAG.INCOGNITO ? <Badge>privé</Badge> : null}
        {f & FLAG.VIDEO ? <Badge>vidéo</Badge> : null}
      </>
    );
    const when = (
      <span className="text-[12.5px] leading-tight text-muted tabular-nums">
        {withDate && (
          <>
            {fmtDate(ds.ts[i])}
            <br />
          </>
        )}
        {fmtTime(ds.ts[i])}
      </span>
    );
    const country = ds.country[i] && ds.country[i] !== ix.mainCountry ? ` · ${ds.countries[ds.country[i]]}` : "";
    const where = ds.mode === "basic" ? "" : `${ds.platforms[ds.platform[i]]}${country}`;

    let href: string;
    let cover: ReactNode;
    let title: ReactNode;
    let subtitle: ReactNode;
    let third: ReactNode = badges;
    if (k >= 0) {
      const t = ds.tracks[k];
      const album = ds.albums[t.album];
      href = links.track(k);
      cover = <Cover name={album.name || t.name} className="size-10 text-xs" />;
      title = t.name;
      subtitle = (
        <AppLink href={links.artist(t.artist)} className={subLink}>
          {ds.artists[t.artist]}
        </AppLink>
      );
      third = (
        <>
          {album.name && (
            <AppLink href={links.album(t.album)} className={subLink}>
              {album.name}
            </AppLink>
          )}
          {badges}
        </>
      );
    } else {
      const e = ds.episodes[-1 - k];
      href = links.to("/podcasts");
      cover = <Cover name={ds.shows[e.show]} className="size-10 text-xs" />;
      title = e.name;
      subtitle = `${ds.shows[e.show]} · podcast`;
    }

    rows.push(
      <div
        key={i}
        role="link"
        tabIndex={0}
        onClick={(ev) => {
          if (!(ev.target as HTMLElement).closest("a")) nav(href);
        }}
        onKeyDown={(ev) => ev.key === "Enter" && nav(href)}
        className={`${GRID} min-h-14 cursor-pointer items-center rounded-[5px] py-1.5 hover:bg-hover focus-visible:bg-hover focus-visible:outline-none`}
      >
        {when}
        <div className="flex min-w-0 items-center gap-3">
          {cover}
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium">{title}</p>
            <p className="truncate text-[13px] text-muted">
              {subtitle}
              {/* Sur mobile la colonne des badges est masquée : on les garde sous le titre. */}
              <span className="md:hidden">{badges}</span>
            </p>
          </div>
        </div>
        <span className="hidden truncate text-muted md:block">{third}</span>
        <span className="text-right text-muted tabular-nums" title="Durée écoutée">
          {fmtClock(ds.ms[i])}
        </span>
        <span className="hidden truncate text-right text-[13px] text-muted md:block">{where}</span>
      </div>,
    );
  }
  return <div className="flex flex-col">{rows}</div>;
}
