"use client";

import { BarChart, type BarItem } from "@/components/charts/BarChart";
import { CalendarHeatmap } from "@/components/charts/CalendarHeatmap";
import { Panel } from "@/components/ui/Section";
import { dayToIso, fmtDay, fmtDuration, MOIS, MOIS_COURT, nf } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { DAY_SEC, type StatsIndex } from "@/lib/stats/derive";
import type { Recap } from "@/lib/stats/recap";

/** Graphiques de l'accueil, adaptés à la granularité de la période. */
export function RecapCharts({ ix, r }: { ix: StatsIndex; r: Recap }) {
  const links = useLinks();
  const { y, m } = r.period;
  const dayValue = (d: number) => {
    const j = d - r.firstDay;
    return j >= 0 && j < r.dayMs.length ? r.dayMs[j] : 0;
  };

  if (!y) {
    const years: BarItem[] = ix.years.map((yy) => ({
      value: ix.yearMs.get(yy) ?? 0,
      label: String(yy),
      tip: `${yy} · ${fmtDuration(ix.yearMs.get(yy) ?? 0)}`,
      href: links.withPeriod({ y: yy, m: 0 }),
    }));
    const months: BarItem[] = [];
    for (let mi = ix.month[0]; mi < ix.monthMs.length; mi++) {
      const yy = ix.y0 + Math.floor(mi / 12);
      const mm = (mi % 12) + 1;
      months.push({
        value: ix.monthMs[mi],
        label: mm === 1 || mi === ix.month[0] ? String(yy) : "",
        tip: `${MOIS[mm - 1]} ${yy} · ${fmtDuration(ix.monthMs[mi])} · ${nf(ix.monthPlays[mi])} écoutes`,
        href: links.withPeriod({ y: yy, m: mm }),
      });
    }
    return (
      <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
        <Panel title="Par année">
          <BarChart items={years} hint="Clique une année pour l’ouvrir" />
        </Panel>
        <Panel title="Mois par mois">
          <BarChart items={months} hint="Clique un mois pour l’ouvrir" />
        </Panel>
      </div>
    );
  }

  if (!m) {
    const base = (y - ix.y0) * 12;
    const months: BarItem[] = MOIS_COURT.map((label, i) => {
      const v = ix.monthMs[base + i] ?? 0;
      return {
        value: v,
        label,
        tip: `${MOIS[i]} ${y} · ${fmtDuration(v)} · ${nf(ix.monthPlays[base + i] ?? 0)} écoutes`,
        href: v ? links.withPeriod({ y, m: i + 1 }) : undefined,
      };
    });
    return (
      <div className="mt-3.5 flex flex-col gap-3.5">
        <Panel title="Mois par mois">
          <BarChart items={months} hint="Clique un mois pour l’ouvrir" />
        </Panel>
        <Panel title={`Chaque jour de ${y}`}>
          <CalendarHeatmap
            year={y}
            valueOf={dayValue}
            format={fmtDuration}
            hrefOf={(d) => links.day(dayToIso(d))}
          />
        </Panel>
      </div>
    );
  }

  const first = Date.UTC(y, m - 1, 1) / 1000 / DAY_SEC;
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days: BarItem[] = [];
  for (let d = 0; d < nDays; d++) {
    const v = dayValue(first + d);
    days.push({
      value: v,
      label: d % 5 === 0 ? String(d + 1) : "",
      tip: `${fmtDay(first + d, true)} · ${v ? fmtDuration(v) : "aucune écoute"}`,
      href: v ? links.day(dayToIso(first + d)) : undefined,
    });
  }
  return (
    <div className="mt-3.5">
      <Panel title="Jour par jour">
        <BarChart items={days} height={190} hint="Clique un jour pour voir tout ce que tu as écouté" />
      </Panel>
    </div>
  );
}
