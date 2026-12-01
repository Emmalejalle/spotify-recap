import { memo, DAY_SEC, type StatsIndex } from "./derive";
import { daysInPeriod, periodKey, rangeOf, type Period } from "./range";
import { DONE_REASON, isPlay, skipReasonId } from "./rules";
import { FLAG } from "@/lib/parse/types";

export interface Habits {
  lo: number;
  hi: number;
  totalMs: number;
  podcastMs: number;
  streams: number;
  /** Temps (ms) par [jour de semaine (lundi = 0) × 24 + heure]. */
  grid: Float64Array;
  hourMs: Float64Array;
  weekdayMs: Float64Array;
  /** Temps par appareil / pays (index des tables du dataset). */
  platformMs: Float64Array;
  countryMs: Float64Array;
  /** Nombre de lancements par raison de début / de fin. */
  reasonStart: Uint32Array;
  reasonEnd: Uint32Array;
  days: number;
  activeDays: number;
  streak: { length: number; start: number } | null;
  /** Compteurs sur les lancements de titres (hors podcasts). */
  music: number;
  skipped: number;
  completed: number;
  shuffle: number;
  offline: number;
  incognito: number;
  /** Durée moyenne d'une écoute de titre ≥ 30 s (ms). */
  avgPlayMs: number;
}

/** Jour de la semaine, lundi = 0 (le 1er janvier 1970 était un jeudi). */
export const weekday = (day: number): number => (day + 3) % 7;

export function habits(ix: StatsIndex, period: Period): Habits {
  return memo(ix, `habits:${periodKey(period)}`, () => {
    const [lo, hi] = rangeOf(ix, period);
    const { ds, day } = ix;
    const { ts, ms, item, flags } = ds;
    const skipId = skipReasonId(ds);
    const doneId = ds.reasons.indexOf(DONE_REASON);

    const grid = new Float64Array(7 * 24);
    const hourMs = new Float64Array(24);
    const weekdayMs = new Float64Array(7);
    const platformMs = new Float64Array(ds.platforms.length);
    const countryMs = new Float64Array(ds.countries.length);
    const reasonStart = new Uint32Array(ds.reasons.length);
    const reasonEnd = new Uint32Array(ds.reasons.length);
    let totalMs = 0;
    let podcastMs = 0;
    let music = 0;
    let skipped = 0;
    let completed = 0;
    let shuffle = 0;
    let offline = 0;
    let incognito = 0;
    let playMs = 0;
    let playCount = 0;

    let activeDays = 0;
    let lastDay = -2;
    let run = 0;
    let runStart = 0;
    let streak: Habits["streak"] = null;

    for (let i = lo; i < hi; i++) {
      const d = ms[i];
      const dd = day[i];
      const h = Math.floor((ts[i] % DAY_SEC) / 3600);
      const w = weekday(dd);
      totalMs += d;
      grid[w * 24 + h] += d;
      hourMs[h] += d;
      weekdayMs[w] += d;
      platformMs[ds.platform[i]] += d;
      countryMs[ds.country[i]] += d;
      reasonStart[ds.reasonStart[i]]++;
      reasonEnd[ds.reasonEnd[i]]++;

      // Jours actifs et plus longue série de jours consécutifs (streams triés).
      if (dd !== lastDay) {
        activeDays++;
        if (dd === lastDay + 1) run++;
        else {
          run = 1;
          runStart = dd;
        }
        if (!streak || run > streak.length) streak = { length: run, start: runStart };
        lastDay = dd;
      }

      if (item[i] < 0) {
        podcastMs += d;
        continue;
      }
      music++;
      const f = flags[i];
      if (skipId >= 0 && ds.reasonEnd[i] === skipId) skipped++;
      if (doneId >= 0 && ds.reasonEnd[i] === doneId) completed++;
      if (f & FLAG.SHUFFLE) shuffle++;
      if (f & FLAG.OFFLINE) offline++;
      if (f & FLAG.INCOGNITO) incognito++;
      if (isPlay(d)) {
        playMs += d;
        playCount++;
      }
    }

    return {
      lo,
      hi,
      totalMs,
      podcastMs,
      streams: hi - lo,
      grid,
      hourMs,
      weekdayMs,
      platformMs,
      countryMs,
      reasonStart,
      reasonEnd,
      days: daysInPeriod(ix, period),
      activeDays,
      streak,
      music,
      skipped,
      completed,
      shuffle,
      offline,
      incognito,
      avgPlayMs: playCount ? playMs / playCount : 0,
    };
  });
}

/** Index de la plus grande valeur (-1 si tout est à 0). */
export function argmax(values: ArrayLike<number>): number {
  let best = -1;
  for (let i = 0; i < values.length; i++) if (values[i] > 0 && (best < 0 || values[i] > values[best])) best = i;
  return best;
}
