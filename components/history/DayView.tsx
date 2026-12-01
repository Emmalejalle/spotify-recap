"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useHashParams } from "@/lib/hashState";
import { BarChart } from "@/components/charts/BarChart";
import { HBarList } from "@/components/charts/HBarList";
import { DetailHero } from "@/components/ui/DetailHero";
import { PlayList } from "@/components/ui/PlayList";
import { Empty, Panel, Section } from "@/components/ui/Section";
import { dayToIso, fmtDay, fmtDuration, plural } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { DAY_SEC } from "@/lib/stats/derive";
import { dayDetail, parseIsoDay } from "@/lib/stats/history";
import { useData } from "@/lib/store/DataProvider";

const chip = "rounded-full bg-elev px-3 py-1 text-xs font-semibold hover:bg-hover";

export function DayView() {
  const sp = useHashParams();
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;
  const day = parseIsoDay(sp?.get("d"));
  if (day === null) return <Empty>Date invalide.</Empty>;

  const r = dayDetail(ix, day);
  const date = new Date(day * DAY_SEC * 1000);
  const top = r.artists[0];

  const nav = (
    <div className="mb-1.5 flex flex-wrap gap-2">
      {r.prevDay !== null && (
        <AppLink href={links.day(dayToIso(r.prevDay))} className={chip} title={fmtDay(r.prevDay, true)}>
          ← Jour d’écoute précédent
        </AppLink>
      )}
      {r.nextDay !== null && (
        <AppLink href={links.day(dayToIso(r.nextDay))} className={chip} title={fmtDay(r.nextDay, true)}>
          Jour d’écoute suivant →
        </AppLink>
      )}
      <AppLink
        href={links.withPeriod({ y: date.getUTCFullYear(), m: date.getUTCMonth() + 1 })}
        className={chip}
      >
        Voir le mois
      </AppLink>
    </div>
  );

  return (
    <>
      <DetailHero
        label="Journée"
        title={fmtDay(day, true)}
        coverName={String(date.getUTCDate())}
        meta={
          r.hi > r.lo ? (
            <>
              {fmtDuration(r.A.totalMs)} · {plural(r.A.plays, "écoute", "écoutes")}
              {top !== undefined && (
                <>
                  {" · surtout "}
                  <AppLink href={links.artist(top)} className="font-bold hover:underline">
                    {ds.artists[top]}
                  </AppLink>
                </>
              )}
            </>
          ) : undefined
        }
      />
      {nav}

      {r.hi <= r.lo ? (
        <Empty>Aucune écoute ce jour-là.</Empty>
      ) : (
        <>
          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
            <Panel title="Heure par heure">
              <BarChart
                height={140}
                items={Array.from(r.hourMs, (v, h) => ({
                  value: v,
                  label: h % 3 ? "" : `${h}h`,
                  tip: `${h}h – ${h + 1}h · ${v ? fmtDuration(v) : "rien"}`,
                }))}
                hint="Survole une heure"
              />
            </Panel>
            {r.artists.length > 0 && (
              <Panel title="Artistes du jour">
                <HBarList
                  items={Array.from(r.artists.subarray(0, 8), (a) => ({
                    label: ds.artists[a],
                    value: r.A.artistMs[a],
                    display: fmtDuration(r.A.artistMs[a]),
                    href: links.artist(a),
                  }))}
                />
              </Panel>
            )}
          </div>
          <Section title="Tout ce que tu as écouté" sub="dans l’ordre">
            <PlayList indices={Int32Array.from({ length: r.hi - r.lo }, (_, j) => r.lo + j)} />
          </Section>
        </>
      )}
    </>
  );
}
