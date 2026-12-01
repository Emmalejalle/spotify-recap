"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import type { Metric } from "@/lib/stats/aggregate";
import { normalizePeriod, type Period } from "@/lib/stats/range";
import { useData } from "@/lib/store/DataProvider";

type Params = Record<string, string | number | undefined | null>;

/** Pages où changer de période ramène à l'accueil (elles n'ont pas de sens filtrées). */
const PERIOD_RESETS_TO_HOME = ["/jour", "/recherche"];

function setPeriod(sp: URLSearchParams, p: Period): void {
  sp.delete("y");
  sp.delete("m");
  if (p.y) sp.set("y", String(p.y));
  if (p.y && p.m) sp.set("m", String(p.m));
}

const withQuery = (path: string, sp: URLSearchParams) => {
  const q = sp.toString();
  return q ? `${path}?${q}` : path;
};

/** Construit une URL interne portant la période (y, m) et des paramètres en plus. */
export function buildHref(path: string, period: Period, extra: Params = {}): string {
  const sp = new URLSearchParams();
  setPeriod(sp, period);
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  return withQuery(path, sp);
}

export function parsePeriod(sp: Pick<URLSearchParams, "get"> | null): Period {
  const y = Number(sp?.get("y")) || 0;
  const m = y ? Number(sp?.get("m")) || 0 : 0;
  return { y, m };
}

/** Période courante (validée par rapport aux données). */
export function usePeriod(): Period {
  const sp = useSearchParams();
  const { index } = useData();
  const { y, m } = parsePeriod(sp);
  return useMemo(() => (index ? normalizePeriod(index, { y, m }) : { y, m }), [index, y, m]);
}

export function useMetric(): Metric {
  return useSearchParams()?.get("by") === "time" ? "time" : "plays";
}

/** Helpers de liens qui conservent la période (et le tri) courants. */
export function useLinks() {
  const period = usePeriod();
  const metric = useMetric();
  const pathname = (usePathname() ?? "/").replace(/(.)\/$/, "$1");
  const search = useSearchParams()?.toString() ?? "";
  return useMemo(() => {
    const by = metric === "time" ? "time" : undefined;
    return {
      period,
      metric,
      /** Même page (mêmes paramètres), autre période. */
      withPeriod: (p: Period) => {
        if (PERIOD_RESETS_TO_HOME.includes(pathname)) return buildHref("/", p);
        const sp = new URLSearchParams(search);
        setPeriod(sp, p);
        return withQuery(pathname, sp);
      },
      /** Même page, autre métrique de tri. */
      withMetric: (m: Metric) => {
        const sp = new URLSearchParams(search);
        if (m === "time") sp.set("by", "time");
        else sp.delete("by");
        return withQuery(pathname, sp);
      },
      to: (path: string, extra: Params = {}) => buildHref(path, period, { by, ...extra }),
      track: (id: number) => buildHref("/titre", period, { id }),
      artist: (id: number) => buildHref("/artiste", period, { id }),
      album: (id: number) => buildHref("/album", period, { id }),
      day: (iso: string) => buildHref("/jour", { y: 0, m: 0 }, { d: iso }),
    };
  }, [period, metric, pathname, search]);
}
