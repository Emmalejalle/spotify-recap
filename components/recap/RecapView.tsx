"use client";

import { AppLink } from "@/components/ui/AppLink";
import { BasicExportNotice } from "@/components/import/BasicExportNotice";
import { Cover, heroFrom } from "@/components/ui/Cover";
import { CardGrid, MediaCard } from "@/components/ui/MediaCard";
import { Empty, Section } from "@/components/ui/Section";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { TrackList } from "@/components/ui/TrackList";
import { dayToIso, fmtDay, fmtDuration, nf, periodLabel, periodPhrase, plural } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { distinctCount, ranked, type Aggregate, type Metric } from "@/lib/stats/aggregate";
import { discoveries, recap } from "@/lib/stats/recap";
import { useData } from "@/lib/store/DataProvider";
import { RecapCharts } from "./RecapCharts";

export function RecapView() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;

  const { period, metric } = links;
  const r = recap(ix, period);
  const A = r.A;
  if (r.hi <= r.lo) return <Empty />;

  const topArtists = ranked(ix, A, "artist", metric);
  const topTracks = ranked(ix, A, "track", metric);
  const topAlbums = ranked(ix, A, "album", metric).filter((b) => ds.albums[b].name);
  const topArtist = topArtists[0];
  const firstDate = new Date(ds.ts[0] * 1000);
  const phrase = periodPhrase(period, { y: firstDate.getUTCFullYear(), m: firstDate.getUTCMonth() + 1 });
  const scope = period.y ? "sur la période" : "au total";
  const metricText = metric === "time" ? "temps d’écoute" : "nombre d’écoutes";

  return (
    <>
      {ds.mode === "basic" && (
        <div className="mb-4">
          <BasicExportNotice />
        </div>
      )}

      <header
        className={`-mx-4 mb-5 flex flex-col items-start gap-6 bg-linear-to-b ${heroFrom(
          topArtist !== undefined ? ds.artists[topArtist] : "Tout",
        )} to-panel px-4 pt-6 pb-7 md:-mx-6 md:flex-row md:items-end md:px-6 md:pt-8`}
      >
        <Cover
          name={period.y ? String(period.y) : "Tout"}
          className="size-36 text-5xl shadow-2xl shadow-bg/50 md:size-48 md:text-[56px]"
        />
        <div className="min-w-0">
          <p className="text-[13px] font-bold">Récap</p>
          <h1 className="my-1.5 text-[clamp(32px,6vw,76px)] leading-none font-black tracking-tighter break-words">
            {periodLabel(period)}
          </h1>
          <p className="text-sm">
            {fmtDuration(A.totalMs)} d’écoute · {plural(A.plays, "écoute", "écoutes")}
            {topArtist !== undefined && (
              <>
                {" "}
                · artiste n°1 :{" "}
                <AppLink href={links.artist(topArtist)} className="font-bold hover:underline">
                  {ds.artists[topArtist]}
                </AppLink>
              </>
            )}
          </p>
        </div>
      </header>

      <StatGrid>
        <StatCard label="Temps d’écoute" value={fmtDuration(A.totalMs)} sub={`${nf(A.totalMs / 60000)} minutes`} />
        <StatCard label="Écoutes" value={nf(A.plays)} sub={`${nf(A.streams)} lancements au total`} />
        <StatCard
          label="Titres différents"
          value={nf(distinctCount(A, "track"))}
          sub={`${nf(r.newTracks)} découverts ${scope}`}
        />
        <StatCard
          label="Artistes différents"
          value={nf(distinctCount(A, "artist"))}
          sub={`${nf(r.newArtists)} découverts ${scope}`}
        />
        <StatCard
          label="Par jour"
          value={fmtDuration(A.totalMs / Math.max(1, r.days))}
          sub={`en moyenne · ${nf(r.activeDays)} jours actifs sur ${nf(r.days)}`}
        />
        {r.bestDay && (
          <StatCard
            label="Jour record"
            value={fmtDuration(r.bestDay.ms)}
            sub={fmtDay(r.bestDay.day, true)}
            href={links.day(dayToIso(r.bestDay.day))}
          />
        )}
        {r.loop && (
          <StatCard
            label="Titre en boucle"
            value={`${r.loop.plays} fois`}
            sub={`${ds.tracks[r.loop.track].name} · ${fmtDay(r.loop.day)}`}
            href={links.track(r.loop.track)}
          />
        )}
      </StatGrid>

      <RecapCharts ix={ix} r={r} />

      {topArtists.length > 0 && (
        <Section title="Top artistes" sub={`par ${metricText}`} moreHref={links.to("/top/artistes")}>
          <ArtistCards ids={topArtists.slice(0, 6)} A={A} metric={metric} />
        </Section>
      )}

      {topTracks.length > 0 && (
        <Section title="Top titres" moreHref={links.to("/top/titres")}>
          <TrackList ids={topTracks.slice(0, 10)} plays={A.trackPlays} ms={A.trackMs} />
        </Section>
      )}

      {topAlbums.length > 0 && (
        <Section title="Top albums" moreHref={links.to("/top/albums")}>
          <CardGrid>
            {Array.from(topAlbums.slice(0, 6)).map((b, i) => (
              <MediaCard
                key={b}
                href={links.album(b)}
                name={ds.albums[b].name}
                rank={i + 1}
                sub={ds.artists[ds.albums[b].artist]}
              />
            ))}
          </CardGrid>
        </Section>
      )}

      {period.y > 0 && <Discoveries A={A} metric={metric} phrase={phrase} />}
    </>
  );
}

function ArtistCards({ ids, A, metric }: { ids: ArrayLike<number>; A: Aggregate; metric: Metric }) {
  const { dataset: ds } = useData();
  const links = useLinks();
  if (!ds) return null;
  return (
    <CardGrid>
      {Array.from(ids).map((a, i) => (
        <MediaCard
          key={a}
          href={links.artist(a)}
          name={ds.artists[a]}
          round
          rank={i + 1}
          sub={metric === "time" ? fmtDuration(A.artistMs[a]) : plural(A.artistPlays[a], "écoute", "écoutes")}
        />
      ))}
    </CardGrid>
  );
}

function Discoveries({ A, metric, phrase }: { A: Aggregate; metric: Metric; phrase: string }) {
  const { index: ix } = useData();
  if (!ix) return null;
  const tracks = discoveries(ix, A, "track", metric);
  const artists = discoveries(ix, A, "artist", metric);
  return (
    <>
      {tracks.length > 0 && (
        <Section title="Tes découvertes" sub={`titres écoutés pour la première fois ${phrase}`}>
          <TrackList ids={tracks.slice(0, 10)} plays={A.trackPlays} ms={A.trackMs} />
        </Section>
      )}
      {artists.length > 0 && (
        <Section title="Nouveaux artistes" sub={`découverts ${phrase}`}>
          <ArtistCards ids={artists.slice(0, 6)} A={A} metric={metric} />
        </Section>
      )}
    </>
  );
}
