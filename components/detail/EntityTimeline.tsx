"use client";

import { BarChart, type BarItem } from "@/components/charts/BarChart";
import { Panel } from "@/components/ui/Section";
import { fmtDuration, MOIS, nf } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { useData } from "@/lib/store/DataProvider";
import type { EntityStats } from "@/lib/stats/entity";

/** Historique mois par mois d'une entité, sur toute la période. Clic = filtre sur le mois. */
export function EntityTimeline({ es, label }: { es: EntityStats; label: string }) {
  const { index: ix } = useData();
  const links = useLinks();
  if (!ix) return null;
  const { y, m } = links.period;

  const items: BarItem[] = [];
  for (let mi = ix.month[0]; mi < es.monthMs.length; mi++) {
    const yy = ix.y0 + Math.floor(mi / 12);
    const mm = (mi % 12) + 1;
    const v = es.monthMs[mi];
    items.push({
      value: v,
      label: mm === 1 || mi === ix.month[0] ? String(yy) : "",
      tip: `${MOIS[mm - 1]} ${yy} · ${v ? `${fmtDuration(v)} · ${nf(es.monthPlays[mi])} écoutes` : "rien"}`,
      href: v ? links.withPeriod({ y: yy, m: mm }) : undefined,
      highlight: y === yy && (!m || m === mm),
    });
  }

  return (
    <div className="mt-3.5">
      <Panel title={`Ton historique avec ${label}`} note="toute la période">
        <BarChart items={items} height={150} hint="Clique un mois pour filtrer" />
      </Panel>
    </div>
  );
}
