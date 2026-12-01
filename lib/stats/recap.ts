import { aggregate, ranked, type Aggregate, type Metric } from "./aggregate";
import { memo, type StatsIndex } from "./derive";
import { daysInPeriod, periodKey, rangeOf, type Period } from "./range";
import { isPlay } from "./rules";

export interface Recap {
  period: Period;
  lo: number;
  hi: number;
  A: Aggregate;
  /** Jours de la période (bornés aux données) et jours avec au moins un stream. */
  days: number;
  activeDays: number;
  /** Temps (ms) par jour, à partir de `firstDay`. */
  firstDay: number;
  dayMs: Float64Array;
  bestDay: { day: number; ms: number } | null;
  /** Titre le plus écouté en un seul jour. */
  loop: { day: number; track: number; plays: number } | null;
  /** Titres / artistes dont la toute première écoute tombe dans la période. */
  newTracks: number;
  newArtists: number;
}

export function recap(ix: StatsIndex, period: Period): Recap {
  return memo(ix, `recap:${periodKey(period)}`, () => {
    const [lo, hi] = rangeOf(ix, period);
    const A = aggregate(ix, lo, hi);
    const { day } = ix;
    const { ms, item } = ix.ds;

    const firstDay = hi > lo ? day[lo] : 0;
    const dayMs = new Float64Array(hi > lo ? day[hi - 1] - firstDay + 1 : 0);
    let activeDays = 0;
    let loop: Recap["loop"] = null;
    let perDay = new Map<number, number>();
    let current = -1;
    for (let i = lo; i < hi; i++) {
      const d = day[i];
      if (d !== current) {
        current = d;
        activeDays++;
        perDay = new Map();
      }
      dayMs[d - firstDay] += ms[i];
      const k = item[i];
      if (k >= 0 && isPlay(ms[i])) {
        const c = (perDay.get(k) ?? 0) + 1;
        perDay.set(k, c);
        if (!loop || c > loop.plays) loop = { day: d, track: k, plays: c };
      }
    }

    let bestDay: Recap["bestDay"] = null;
    for (let j = 0; j < dayMs.length; j++) {
      if (dayMs[j] > 0 && (!bestDay || dayMs[j] > bestDay.ms)) bestDay = { day: firstDay + j, ms: dayMs[j] };
    }

    let newTracks = 0;
    for (const f of ix.trackFirst) if (f >= lo && f < hi) newTracks++;
    let newArtists = 0;
    for (const f of ix.artistFirst) if (f >= lo && f < hi) newArtists++;

    return {
      period,
      lo,
      hi,
      A,
      days: daysInPeriod(ix, period),
      activeDays,
      firstDay,
      dayMs,
      bestDay,
      loop,
      newTracks,
      newArtists,
    };
  });
}

/** Découvertes de la période, classées : titres ou artistes écoutés pour la première fois. */
export function discoveries(ix: StatsIndex, A: Aggregate, kind: "track" | "artist", metric: Metric): Int32Array {
  return memo(ix, `disc:${A.lo}:${A.hi}:${kind}:${metric}`, () => {
    const first = kind === "track" ? ix.trackFirst : ix.artistFirst;
    return ranked(ix, A, kind, metric).filter((id) => first[id] >= A.lo && first[id] < A.hi);
  });
}

/** Dernier stream musical d'une plage (pour la barre « lecteur »). -1 si aucun. */
export function lastTrackStream(ix: StatsIndex, lo: number, hi: number): number {
  for (let i = hi - 1; i >= lo; i--) if (ix.ds.item[i] >= 0) return i;
  return -1;
}
