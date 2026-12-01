"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useHashParams } from "@/lib/hashState";
import { DetailHero, OpenInSpotify } from "@/components/ui/DetailHero";
import { CardGrid, MediaCard } from "@/components/ui/MediaCard";
import { MetricChips } from "@/components/ui/MetricChips";
import { Paged } from "@/components/ui/Paged";
import { PlayList } from "@/components/ui/PlayList";
import { Empty, Section } from "@/components/ui/Section";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { TrackList } from "@/components/ui/TrackList";
import { dayToIso, fmtDate, fmtDay, fmtDuration, fmtTime, nf, percent, periodLabel, periodPhrase, plural } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { aggregate } from "@/lib/stats/aggregate";
import { DAY_SEC } from "@/lib/stats/derive";
import {
  albumsOf,
  entityStats,
  isValidId,
  rankOf,
  streamsInRange,
  tracksOf,
  type DetailKind,
  type EntityStats,
} from "@/lib/stats/entity";
import { periodKey, rangeOf } from "@/lib/stats/range";
import { spotifyUrl } from "@/lib/spotify";
import { useData } from "@/lib/store/DataProvider";
import { EntityTimeline } from "./EntityTimeline";

const NOT_FOUND: Record<DetailKind, string> = {
  artist: "Artiste introuvable dans ton historique.",
  track: "Titre introuvable dans ton historique.",
  album: "Album introuvable dans ton historique.",
};

const link = "font-bold hover:underline";

/** Lit #id= et prépare les données communes aux pages détail. */
function useDetail(kind: DetailKind) {
  const sp = useHashParams();
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  const raw = sp?.get("id");
  const id = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  if (!ds || !ix || !isValidId(ix, kind, id)) return null;
  const [lo, hi] = rangeOf(ix, links.period);
  const A = aggregate(ix, lo, hi);
  const es = entityStats(ix, kind, id);
  const firstDate = new Date(ds.ts[0] * 1000);
  const phrase = periodPhrase(links.period, { y: firstDate.getUTCFullYear(), m: firstDate.getUTCMonth() + 1 });
  return { ds, ix, links, id, lo, hi, A, es, phrase, key: `${periodKey(links.period)}:${links.metric}` };
}

type Detail = NonNullable<ReturnType<typeof useDetail>>;

/** Cartes « depuis le début », première / dernière écoute, record. */
function HistoryCards({ d, firstSub, lastSub }: { d: Detail; firstSub: (i: number) => string; lastSub?: (i: number) => string }) {
  const { ds, es, links } = d;
  const dayOfIdx = (i: number) => Math.floor(ds.ts[i] / DAY_SEC);
  return (
    <>
      {links.period.y > 0 && (
        <StatCard label="Depuis le début" value={nf(es.plays)} sub={fmtDuration(es.totalMs)} />
      )}
      {es.first >= 0 && (
        <StatCard
          label="Première écoute"
          value={fmtDate(ds.ts[es.first])}
          sub={firstSub(es.first)}
          href={links.day(dayToIso(dayOfIdx(es.first)))}
        />
      )}
      {es.last >= 0 && (
        <StatCard
          label="Dernière écoute"
          value={fmtDate(ds.ts[es.last])}
          sub={(lastSub ?? firstSub)(es.last)}
          href={links.day(dayToIso(dayOfIdx(es.last)))}
        />
      )}
      {es.bestDay && es.bestDay.plays >= 2 && (
        <StatCard
          label="Record en un jour"
          value={`${es.bestDay.plays} écoutes`}
          sub={fmtDay(es.bestDay.day, true)}
          href={links.day(dayToIso(es.bestDay.day))}
        />
      )}
    </>
  );
}

function periodTitle(label: string, d: Detail) {
  return `${label} ${d.links.period.y ? "(période)" : ""}`.trim();
}

export function ArtistView() {
  const d = useDetail("artist");
  if (!d) return <Empty>{NOT_FOUND.artist}</Empty>;
  const { ds, ix, links, id: a, A, es, phrase } = d;
  const name = ds.artists[a];
  const rank = rankOf(ix, A, "artist", a, links.metric);
  const tracks = tracksOf(ix, A, "artist", a, links.metric);
  const albums = albumsOf(ix, A, a, links.metric);
  const trackName = (i: number) => ds.tracks[ds.item[i]].name;

  return (
    <>
      <DetailHero
        label="Artiste"
        title={name}
        coverName={name}
        round
        meta={
          <>
            {rank > 0 && `#${rank} de tes artistes ${phrase} · `}
            {plural(A.artistPlays[a], "écoute", "écoutes")} · {fmtDuration(A.artistMs[a])}
          </>
        }
      />
      <StatGrid>
        <StatCard label={periodTitle("Écoutes", d)} value={nf(A.artistPlays[a])} sub={fmtDuration(A.artistMs[a])} />
        <HistoryCards d={d} firstSub={trackName} />
        <StatCard label="Titres écoutés" value={nf(es.distinctTracks)} sub="différents, depuis le début" />
        <StatCard label="Part de ton écoute" value={percent(A.artistMs[a], A.musicMs)} sub={periodLabel(links.period)} />
      </StatGrid>
      <EntityTimeline es={es} label={name} />

      <Section title="Titres" sub={periodLabel(links.period)}>
        <MetricChips />
        {tracks.length ? (
          <Paged key={d.key} total={tracks.length}>
            {(limit) => <TrackList ids={tracks.subarray(0, limit)} plays={A.trackPlays} ms={A.trackMs} />}
          </Paged>
        ) : (
          <NoPlays d={d} what="de cet artiste" />
        )}
      </Section>

      {albums.length > 0 && (
        <Section title="Albums" sub={periodLabel(links.period)}>
          <CardGrid>
            {Array.from(albums.subarray(0, 18)).map((b, i) => (
              <MediaCard
                key={b}
                href={links.album(b)}
                name={ds.albums[b].name}
                rank={i + 1}
                sub={links.metric === "time" ? fmtDuration(A.albumMs[b]) : plural(A.albumPlays[b], "écoute", "écoutes")}
              />
            ))}
          </CardGrid>
        </Section>
      )}
    </>
  );
}

export function TrackView() {
  const d = useDetail("track");
  if (!d) return <Empty>{NOT_FOUND.track}</Empty>;
  const { ds, ix, links, id: k, A, es, phrase, lo, hi } = d;
  const t = ds.tracks[k];
  const album = ds.albums[t.album];
  const rank = rankOf(ix, A, "track", k, links.metric);
  const url = spotifyUrl(t.uri);
  const plays = streamsInRange(es, lo, hi).slice().reverse();
  const time = (i: number) => `à ${fmtTime(ds.ts[i])}`;

  return (
    <>
      <DetailHero
        label="Titre"
        title={t.name}
        coverName={album.name || t.name}
        meta={
          <>
            <AppLink href={links.artist(t.artist)} className={link}>
              {ds.artists[t.artist]}
            </AppLink>
            {album.name && (
              <>
                {" · "}
                <AppLink href={links.album(t.album)} className={link}>
                  {album.name}
                </AppLink>
              </>
            )}
            {rank > 0 && ` · #${rank} de tes titres ${phrase}`}
          </>
        }
        action={url && <OpenInSpotify href={url} />}
      />
      <StatGrid>
        <StatCard label={periodTitle("Écoutes", d)} value={nf(A.trackPlays[k])} sub={fmtDuration(A.trackMs[k])} />
        <HistoryCards d={d} firstSub={time} />
        {ds.mode === "extended" && (
          <StatCard label="Passé" value={percent(es.skips, es.streams)} sub="des lancements coupés avec « suivant »" />
        )}
      </StatGrid>
      <EntityTimeline es={es} label="ce titre" />

      <Section title="Tes écoutes" sub={`${periodLabel(links.period)} · ${plural(plays.length, "lancement", "lancements")}`}>
        {plays.length ? (
          <Paged key={d.key} total={plays.length}>
            {(limit) => <PlayList indices={plays.subarray(0, limit)} withDate />}
          </Paged>
        ) : (
          <NoPlays d={d} what="de ce titre" />
        )}
      </Section>
    </>
  );
}

export function AlbumView() {
  const d = useDetail("album");
  if (!d) return <Empty>{NOT_FOUND.album}</Empty>;
  const { ds, ix, links, id: b, A, es, phrase } = d;
  const album = ds.albums[b];
  const name = album.name || "Album inconnu";
  const tracks = tracksOf(ix, A, "album", b, links.metric);
  const trackName = (i: number) => ds.tracks[ds.item[i]].name;

  return (
    <>
      <DetailHero
        label="Album"
        title={name}
        coverName={name}
        meta={
          <>
            <AppLink href={links.artist(album.artist)} className={link}>
              {ds.artists[album.artist]}
            </AppLink>
            {` · ${plural(A.albumPlays[b], "écoute", "écoutes")} · ${fmtDuration(A.albumMs[b])} ${phrase}`}
          </>
        }
      />
      <StatGrid>
        <StatCard label={periodTitle("Écoutes", d)} value={nf(A.albumPlays[b])} sub={fmtDuration(A.albumMs[b])} />
        <HistoryCards d={d} firstSub={trackName} />
        <StatCard label="Titres écoutés" value={nf(es.distinctTracks)} sub="différents, depuis le début" />
      </StatGrid>
      <EntityTimeline es={es} label="cet album" />

      <Section title="Titres" sub={periodLabel(links.period)}>
        <MetricChips />
        {tracks.length ? (
          <Paged key={d.key} total={tracks.length}>
            {(limit) => <TrackList ids={tracks.subarray(0, limit)} plays={A.trackPlays} ms={A.trackMs} />}
          </Paged>
        ) : (
          <NoPlays d={d} what="de cet album" />
        )}
      </Section>
    </>
  );
}

function NoPlays({ d, what }: { d: Detail; what: string }) {
  return (
    <p className="mt-2.5 text-[13px] text-muted">
      Pas d’écoute {what} {d.phrase}.{" "}
      {d.links.period.y > 0 && (
        <AppLink href={d.links.withPeriod({ y: 0, m: 0 })} className="font-bold text-text hover:underline">
          Voir tout l’historique
        </AppLink>
      )}
    </p>
  );
}
