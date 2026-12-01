"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useNavigate } from "@/lib/hashState";
import { coverIndex } from "@/components/ui/Cover";
import { COVER_GRADIENTS } from "@/components/ui/coverPalette";
import { Section } from "@/components/ui/Section";
import { capitalize, fmtDay, fmtDuration, MOIS, nf } from "@/lib/format";
import { buildHref, useLinks } from "@/lib/period";
import { yearsOverview, type YearCard } from "@/lib/stats/years";
import { useData } from "@/lib/store/DataProvider";

const th = "border-b border-line px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted";
const td = "max-w-[280px] truncate border-b border-elev px-2.5 py-2";

export function YearsView() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  const nav = useNavigate();
  if (!ds || !ix) return null;
  const { years, months, loyal } = yearsOverview(ix);
  const home = (y: number, m = 0) => buildHref("/", { y, m });

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Tes années</h1>
        <span className="text-[13px] text-muted">clique une année pour tout filtrer dessus</span>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3.5">
        {[...years].reverse().map((y) => (
          <YearCardView key={y.year} y={y} href={home(y.year)} />
        ))}
      </div>

      <Section title="Ton n°1 de chaque mois" sub="par nombre d’écoutes">
        <div className="overflow-x-auto rounded-panel bg-card px-5 py-4">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr>
                <th className={th}>Mois</th>
                <th className={th}>Temps</th>
                <th className={th}>Artiste n°1</th>
                <th className={th}>Titre n°1</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr
                  key={`${m.year}-${m.month}`}
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("a")) nav(home(m.year, m.month));
                  }}
                  className="cursor-pointer hover:bg-hover"
                >
                  <td className={td}>
                    <b>
                      {capitalize(MOIS[m.month - 1])} {m.year}
                    </b>
                  </td>
                  <td className={`${td} tabular-nums`}>{fmtDuration(m.totalMs)}</td>
                  <td className={td}>
                    {m.topArtist && (
                      <>
                        <AppLink href={links.artist(m.topArtist.id)} className="hover:underline">
                          {ds.artists[m.topArtist.id]}
                        </AppLink>{" "}
                        <span className="text-muted">{nf(m.topArtist.plays)}</span>
                      </>
                    )}
                  </td>
                  <td className={td}>
                    {m.topTrack && (
                      <>
                        <AppLink href={links.track(m.topTrack.id)} className="hover:underline">
                          {ds.tracks[m.topTrack.id].name}
                        </AppLink>{" "}
                        <span className="text-muted">{nf(m.topTrack.plays)}×</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {loyal.length > 0 && (
        <Section title="Tes fidèles" sub="les artistes que tu écoutes depuis le plus d’années">
          <div className="overflow-x-auto rounded-panel bg-card px-5 py-4">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr>
                  <th className={th}>Artiste</th>
                  <th className={th}>Années</th>
                  <th className={th}>{ix.years.map((y) => String(y).slice(2)).join(" · ")}</th>
                  <th className={`${th} text-right`}>Écoutes</th>
                </tr>
              </thead>
              <tbody>
                {loyal.map((l) => (
                  <tr key={l.artist} onClick={() => nav(links.artist(l.artist))} className="cursor-pointer hover:bg-hover">
                    <td className={td}>
                      <b>{ds.artists[l.artist]}</b>
                    </td>
                    <td className={`${td} tabular-nums`}>
                      {l.yearsCount} / {ix.years.length}
                    </td>
                    <td className={td}>
                      <div className="flex gap-1" aria-label={`Présent ${l.yearsCount} années sur ${ix.years.length}`}>
                        {l.present.map((on, j) => (
                          <i
                            key={j}
                            title={String(ix.years[j])}
                            className={`inline-block size-3 rounded-full ${on ? "bg-accent" : "bg-elev"}`}
                          />
                        ))}
                      </div>
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{nf(l.plays)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}

function YearCardView({ y, href }: { y: YearCard; href: string }) {
  const { dataset: ds } = useData();
  if (!ds) return null;
  const artist = y.topArtist ? ds.artists[y.topArtist.id] : "";
  const rows: [string, string][] = [
    ["Écoutes", nf(y.plays)],
    ["Artiste n°1", artist || "–"],
    ["Titre n°1", y.topTrack ? ds.tracks[y.topTrack.id].name : "–"],
    ...(y.topAlbum ? ([["Album n°1", ds.albums[y.topAlbum.id].name]] as [string, string][]) : []),
    ["Titres", `${nf(y.distinctTracks)} différents`],
    ["Nouveaux", `${nf(y.newTracks)} titres découverts`],
    ["Artistes", `${nf(y.distinctArtists)} différents`],
  ];
  const partial = y.partialFrom !== null ? `dès le ${fmtDay(y.partialFrom)}` : y.partialTo !== null ? `jusqu’au ${fmtDay(y.partialTo)}` : null;

  return (
    <AppLink
      href={href}
      className={`block rounded-[10px] bg-linear-150 p-5 transition-transform hover:-translate-y-0.5 ${
        COVER_GRADIENTS[coverIndex(artist + y.year)]
      }`}
    >
      <h2 className="text-[44px] leading-none font-black tracking-tighter">{y.year}</h2>
      <p className="mt-2.5 mb-3.5 text-[22px] font-extrabold">{fmtDuration(y.totalMs)}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-cover-text/70">{k}</dt>
            <dd className="truncate font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {partial && <p className="mt-2.5 text-[13px] text-cover-text/70">Année partielle ({partial})</p>}
    </AppLink>
  );
}
