"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useLinks } from "@/lib/period";
import type { Metric } from "@/lib/stats/aggregate";

const OPTIONS: [Metric, string][] = [
  ["plays", "Par écoutes"],
  ["time", "Par temps d’écoute"],
];

/** Choix du tri : nombre d'écoutes ou temps d'écoute (stocké dans le fragment d'URL, #by=time). */
export function MetricChips() {
  const { metric, withMetric } = useLinks();
  return (
    <div className="mb-1.5 flex gap-2" role="group" aria-label="Trier">
      {OPTIONS.map(([m, label]) => (
        <AppLink
          key={m}
          href={withMetric(m)}
          scroll={false}
          aria-current={metric === m ? "true" : undefined}
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            metric === m ? "bg-text text-bg" : "bg-elev hover:bg-hover"
          }`}
        >
          {label}
        </AppLink>
      ))}
    </div>
  );
}
