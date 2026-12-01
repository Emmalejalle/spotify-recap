"use client";

import { BarChart } from "@/components/charts/BarChart";
import { DayHourHeatmap } from "@/components/charts/DayHourHeatmap";
import { HBarList, type HBarItem } from "@/components/charts/HBarList";
import { Empty, Panel } from "@/components/ui/Section";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { capitalize, fmtClock, fmtDay, fmtDuration, JOURS, nf, percent, periodLabel, plural } from "@/lib/format";
import { countryName, reasonEndLabel, reasonStartLabel } from "@/lib/labels";
import { useLinks } from "@/lib/period";
import { argmax, habits } from "@/lib/stats/habits";
import { useData } from "@/lib/store/DataProvider";

const SHORT_DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** Lignes de classement triées, sans les zéros, avec une part en %. */
function shares(values: ArrayLike<number>, label: (i: number) => string, total: number, limit = 10): HBarItem[] {
  const items: HBarItem[] = [];
  for (let i = 0; i < values.length; i++) {
    if (values[i] > 0) items.push({ label: label(i), value: values[i], display: percent(values[i], total) });
  }
  return items.sort((a, b) => b.value - a.value).slice(0, limit);
}

export function HabitsView() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;

  const h = habits(ix, links.period);
  if (h.hi <= h.lo) return <Empty />;
  const extended = ds.mode === "extended";
  const peakHour = argmax(h.hourMs);
  const peakDay = argmax(h.weekdayMs);

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Tes habitudes</h1>
        <span className="text-[13px] text-muted">{periodLabel(links.period)}</span>
      </div>

      <StatGrid>
        {peakHour >= 0 && (
          <StatCard
            label="Heure préférée"
            value={`${peakHour}h – ${peakHour + 1}h`}
            sub={`${fmtDuration(h.hourMs[peakHour])} sur ce créneau`}
          />
        )}
        {peakDay >= 0 && (
          <StatCard label="Jour préféré" value={capitalize(JOURS[peakDay])} sub={fmtDuration(h.weekdayMs[peakDay])} />
        )}
        <StatCard
          label="Jours actifs"
          value={nf(h.activeDays)}
          sub={`sur ${nf(h.days)} (${percent(h.activeDays, h.days)})`}
        />
        {h.streak && (
          <StatCard
            label="Plus longue série"
            value={plural(h.streak.length, "jour", "jours")}
            sub={
              h.streak.length > 1
                ? `du ${fmtDay(h.streak.start)} au ${fmtDay(h.streak.start + h.streak.length - 1)}`
                : fmtDay(h.streak.start)
            }
          />
        )}
        {extended && (
          <>
            <StatCard
              label="Titres passés"
              value={percent(h.skipped, h.music)}
              sub={`${nf(h.skipped)} fois « suivant »`}
            />
            <StatCard
              label="Écoutés en entier"
              value={percent(h.completed, h.music)}
              sub={`${nf(h.completed)} titres jusqu’au bout`}
            />
            <StatCard label="Lecture aléatoire" value={percent(h.shuffle, h.music)} sub="des lancements" />
            <StatCard
              label="Hors ligne"
              value={percent(h.offline, h.music)}
              sub={`${plural(h.offline, "lancement", "lancements")}${
                h.incognito ? ` · ${nf(h.incognito)} en session privée` : ""
              }`}
            />
          </>
        )}
        {h.avgPlayMs > 0 && <StatCard label="Durée moyenne" value={fmtClock(h.avgPlayMs)} sub="par écoute (≥ 30 s)" />}
        {h.podcastMs > 0 && (
          <StatCard
            label="Podcasts"
            value={fmtDuration(h.podcastMs)}
            sub={`${percent(h.podcastMs, h.totalMs)} de ton temps`}
            href={links.to("/podcasts")}
          />
        )}
      </StatGrid>

      <div className="mt-3.5">
        <Panel title="Quand tu écoutes" note="jour × heure">
          <DayHourHeatmap grid={h.grid} format={fmtDuration} />
        </Panel>
      </div>

      <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
        <Panel title="Par heure de la journée">
          <BarChart
            height={160}
            items={Array.from(h.hourMs, (v, i) => ({
              value: v,
              label: i % 3 ? "" : `${i}h`,
              tip: `${i}h – ${i + 1}h · ${fmtDuration(v)}`,
            }))}
            hint="Survole une heure"
          />
        </Panel>
        <Panel title="Par jour de la semaine">
          <BarChart
            height={160}
            items={Array.from(h.weekdayMs, (v, i) => ({
              value: v,
              label: SHORT_DAYS[i],
              tip: `${capitalize(JOURS[i])} · ${fmtDuration(v)}`,
            }))}
            hint="Survole un jour"
          />
        </Panel>
      </div>

      {extended ? (
        <>
          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-3">
            <Panel title="Appareils" note="part du temps">
              <HBarList items={shares(h.platformMs, (i) => ds.platforms[i], h.totalMs)} />
            </Panel>
            <Panel title="Pays" note="part du temps">
              <HBarList items={shares(h.countryMs, (i) => countryName(ds.countries[i]), h.totalMs)} />
            </Panel>
            <Panel title="Comment un titre se termine">
              <HBarList items={shares(h.reasonEnd, (i) => reasonEndLabel(ds.reasons[i]), h.streams, 7)} />
            </Panel>
          </div>
          <div className="mt-3.5">
            <Panel title="Comment un titre démarre">
              <HBarList items={shares(h.reasonStart, (i) => reasonStartLabel(ds.reasons[i]), h.streams, 8)} />
            </Panel>
          </div>
        </>
      ) : (
        <p className="mt-4 text-[13px] text-muted">
          Appareils, pays, titres passés et raisons de lecture ne sont disponibles qu’avec l’Extended streaming
          history.
        </p>
      )}
    </>
  );
}
