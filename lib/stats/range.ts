import type { StatsIndex } from "./derive";
import { DAY_SEC } from "./derive";

/** Période sélectionnée : y = 0 → tout ; m = 0 → toute l'année. */
export interface Period {
  y: number;
  m: number;
}

export const ALL: Period = { y: 0, m: 0 };

export const periodKey = (p: Period): string => (p.y ? (p.m ? `${p.y}-${p.m}` : `${p.y}`) : "all");

/** Premier index i tel que arr[i] >= value (arr trié). */
export function lowerBound(arr: ArrayLike<number>, value: number, lo = 0, hi = arr.length): number {
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Bornes [début, fin) de la période, en secondes murales. */
export function periodBounds(p: Period): [number, number] | null {
  if (!p.y) return null;
  const start = Date.UTC(p.y, p.m ? p.m - 1 : 0, 1) / 1000;
  const end = (p.m ? Date.UTC(p.y, p.m, 1) : Date.UTC(p.y + 1, 0, 1)) / 1000;
  return [start, end];
}

/** Plage d'index [lo, hi) des streams de la période, par dichotomie sur ts. */
export function rangeOf(ix: StatsIndex, p: Period): [number, number] {
  const b = periodBounds(p);
  if (!b) return [0, ix.n];
  return [lowerBound(ix.ds.ts, b[0]), lowerBound(ix.ds.ts, b[1])];
}

/** Plage d'index des streams d'un jour donné. */
export function dayRange(ix: StatsIndex, day: number): [number, number] {
  return [lowerBound(ix.ds.ts, day * DAY_SEC), lowerBound(ix.ds.ts, (day + 1) * DAY_SEC)];
}

/** Nombre de jours de la période, bornés aux données disponibles. */
export function daysInPeriod(ix: StatsIndex, p: Period): number {
  if (!ix.n) return 0;
  const first = ix.day[0];
  const last = ix.day[ix.n - 1];
  const b = periodBounds(p);
  if (!b) return last - first + 1;
  const a = Math.max(b[0] / DAY_SEC, first);
  const z = Math.min(b[1] / DAY_SEC, last + 1);
  return Math.max(0, z - a);
}

/** La période existe-t-elle dans les données ? Sinon on retombe sur « Tout ». */
export function normalizePeriod(ix: StatsIndex, p: Period): Period {
  if (!p.y || !ix.years.includes(p.y)) return ALL;
  if (p.m && !(p.m >= 1 && p.m <= 12)) return { y: p.y, m: 0 };
  return p;
}
