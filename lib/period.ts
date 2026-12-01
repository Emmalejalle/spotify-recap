"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useHashParams } from "@/lib/hashState";
import { normalizePath, PERIODLESS_PAGES } from "@/lib/nav";
import type { Metric } from "@/lib/stats/aggregate";
import { normalizePeriod, type Period } from "@/lib/stats/range";
import { useData } from "@/lib/store/DataProvider";
import { buildHref, hrefWith, parsePeriod, setPeriod, type Params } from "@/lib/urls";

export { buildHref, hrefWith, parsePeriod, withSlash } from "@/lib/urls";

/** Période courante (validée par rapport aux données). */
export function usePeriod(): Period {
  const params = useHashParams();
  const { index } = useData();
  const { y, m } = parsePeriod(params);
  return useMemo(() => (index ? normalizePeriod(index, { y, m }) : { y, m }), [index, y, m]);
}

export function useMetric(): Metric {
  return useHashParams().get("by") === "time" ? "time" : "plays";
}

/** Helpers de liens qui conservent la période (et le tri) courants. */
export function useLinks() {
  const period = usePeriod();
  const metric = useMetric();
  const pathname = normalizePath(usePathname());
  const params = useHashParams();
  return useMemo(() => {
    const by = metric === "time" ? "time" : undefined;
    return {
      period,
      metric,
      /** Même page (mêmes paramètres), autre période. */
      withPeriod: (p: Period) => {
        // Sur une page indépendante de la période, choisir une période ouvre le récap.
        if (PERIODLESS_PAGES.includes(pathname)) return buildHref("/", p);
        const sp = new URLSearchParams(params);
        setPeriod(sp, p);
        return hrefWith(pathname, sp);
      },
      /** Même page, autre métrique de tri. */
      withMetric: (m: Metric) => {
        const sp = new URLSearchParams(params);
        if (m === "time") sp.set("by", "time");
        else sp.delete("by");
        return hrefWith(pathname, sp);
      },
      to: (path: string, extra: Params = {}) => buildHref(path, period, { by, ...extra }),
      track: (id: number) => buildHref("/titre", period, { id }),
      artist: (id: number) => buildHref("/artiste", period, { id }),
      album: (id: number) => buildHref("/album", period, { id }),
      day: (iso: string) => buildHref("/jour", { y: 0, m: 0 }, { d: iso }),
    };
  }, [period, metric, pathname, params]);
}
