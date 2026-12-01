"use client";

import { useSearchParams } from "next/navigation";
import { CardGrid, MediaCard } from "@/components/ui/MediaCard";
import { Empty, Section } from "@/components/ui/Section";
import { TrackList } from "@/components/ui/TrackList";
import { fmtDuration, plural } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { aggregate } from "@/lib/stats/aggregate";
import { globalSearch } from "@/lib/stats/search";
import { useData } from "@/lib/store/DataProvider";

export function SearchView() {
  const q = useSearchParams()?.get("q")?.trim() ?? "";
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;
  if (!q) return <Empty>Tape quelque chose dans la barre de recherche.</Empty>;

  const r = globalSearch(ix, q);
  const A = aggregate(ix, 0, ix.n);
  const nothing = !r.artists.length && !r.tracks.length && !r.albums.length;

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Résultats pour « {q} »</h1>
        <span className="text-[13px] text-muted">sur tout ton historique</span>
      </div>
      {nothing && <Empty>Rien trouvé.</Empty>}

      {r.artists.length > 0 && (
        <Section title="Artistes">
          <CardGrid>
            {r.artists.map((a) => (
              <MediaCard
                key={a}
                href={links.artist(a)}
                name={ds.artists[a]}
                round
                sub={`${plural(A.artistPlays[a], "écoute", "écoutes")} · ${fmtDuration(A.artistMs[a])}`}
              />
            ))}
          </CardGrid>
        </Section>
      )}

      {r.tracks.length > 0 && (
        <Section title="Titres">
          <TrackList ids={r.tracks} plays={A.trackPlays} ms={A.trackMs} sortable={false} />
        </Section>
      )}

      {r.albums.length > 0 && (
        <Section title="Albums">
          <CardGrid>
            {r.albums.map((b) => (
              <MediaCard
                key={b}
                href={links.album(b)}
                name={ds.albums[b].name}
                sub={ds.artists[ds.albums[b].artist]}
              />
            ))}
          </CardGrid>
        </Section>
      )}
    </>
  );
}
