import { aggregate, ranked, type Aggregate } from "./aggregate";
import { DAY_SEC, memo, type StatsIndex } from "./derive";
import { dayRange, lowerBound } from "./range";
import { isPlay, skipReasonId } from "./rules";

/** Minuscules, sans accents ni espaces superflus : « Énergie » ≈ « energie ». */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Tous les mots de la requête (déjà normalisée) apparaissent dans le texte, dans n'importe quel ordre. */
export function matchesAll(text: string, words: string[]): boolean {
  for (const w of words) if (!text.includes(w)) return false;
  return true;
}

export const queryWords = (normalizedQuery: string): string[] => normalizedQuery.split(" ").filter(Boolean);

export interface SearchTexts {
  tracks: string[];
  episodes: string[];
}

/** Textes de recherche (titre + artiste + album / épisode + podcast), calculés une fois. */
export function searchTexts(ix: StatsIndex): SearchTexts {
  return memo(ix, "search-texts", () => {
    const { ds } = ix;
    return {
      tracks: ds.tracks.map((t) => normalizeText(`${t.name} ${ds.artists[t.artist]} ${ds.albums[t.album].name}`)),
      episodes: ds.episodes.map((e) => normalizeText(`${e.name} ${ds.shows[e.show]}`)),
    };
  });
}

export interface HistoryFilter {
  q: string;
  /** Seulement les écoutes ≥ 30 s. */
  playsOnly: boolean;
  /** Seulement les titres passés (fwdbtn). */
  skippedOnly: boolean;
}

/** Streams de [lo, hi) qui passent les filtres, du plus récent au plus ancien. */
export function filterHistory(ix: StatsIndex, lo: number, hi: number, f: HistoryFilter): Int32Array {
  const q = normalizeText(f.q);
  return memo(ix, `hist:${lo}:${hi}:${q}:${+f.playsOnly}:${+f.skippedOnly}`, () => {
    const { item, ms, reasonEnd } = ix.ds;
    const skipId = skipReasonId(ix.ds);
    if (f.skippedOnly && skipId < 0) return new Int32Array(0);

    // Correspondance texte précalculée par titre / épisode, pas par stream.
    let trackOk: Uint8Array | null = null;
    let episodeOk: Uint8Array | null = null;
    if (q) {
      const texts = searchTexts(ix);
      const words = queryWords(q);
      trackOk = Uint8Array.from(texts.tracks, (t) => (matchesAll(t, words) ? 1 : 0));
      episodeOk = Uint8Array.from(texts.episodes, (t) => (matchesAll(t, words) ? 1 : 0));
    }

    const out: number[] = [];
    for (let i = hi - 1; i >= lo; i--) {
      if (f.playsOnly && !isPlay(ms[i])) continue;
      if (f.skippedOnly && reasonEnd[i] !== skipId) continue;
      if (q) {
        const k = item[i];
        if (k >= 0 ? !trackOk![k] : !episodeOk![-1 - k]) continue;
      }
      out.push(i);
    }
    return Int32Array.from(out);
  });
}

export interface DayDetail {
  day: number;
  lo: number;
  hi: number;
  A: Aggregate;
  /** Temps (ms) par heure de la journée. */
  hourMs: Float64Array;
  /** Artistes classés par temps d'écoute. */
  artists: Int32Array;
  /** Jours actifs précédent / suivant (null s'il n'y en a pas). */
  prevDay: number | null;
  nextDay: number | null;
}

export function dayDetail(ix: StatsIndex, day: number): DayDetail {
  return memo(ix, `day:${day}`, () => {
    const [lo, hi] = dayRange(ix, day);
    const A = aggregate(ix, lo, hi);
    const hourMs = new Float64Array(24);
    for (let i = lo; i < hi; i++) {
      hourMs[Math.floor((ix.ds.ts[i] % DAY_SEC) / 3600)] += ix.ds.ms[i];
    }
    // Jour actif précédent : celui du stream juste avant le début de la journée.
    const before = lowerBound(ix.ds.ts, day * DAY_SEC) - 1;
    const after = lowerBound(ix.ds.ts, (day + 1) * DAY_SEC);
    return {
      day,
      lo,
      hi,
      A,
      hourMs,
      artists: ranked(ix, A, "artist", "time"),
      prevDay: before >= 0 ? ix.day[before] : null,
      nextDay: after < ix.n ? ix.day[after] : null,
    };
  });
}

/** "2024-03-14" → numéro de jour, ou null si invalide. */
export function parseIsoDay(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1) return null; // ex. 2024-02-31
  return t / 1000 / DAY_SEC;
}
