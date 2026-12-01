import { ranked, type Aggregate, type Metric } from "./aggregate";
import { memo, type StatsIndex } from "./derive";
import { lowerBound } from "./range";
import { isPlay, skipReasonId } from "./rules";

export type DetailKind = "artist" | "track" | "album";

/** Stats d'un artiste / titre / album sur tout l'historique. */
export interface EntityStats {
  kind: DetailKind;
  id: number;
  /** Temps (ms) et écoutes par mois (même indexation que StatsIndex.monthMs). */
  monthMs: Float64Array;
  monthPlays: Uint32Array;
  totalMs: number;
  plays: number;
  streams: number;
  /** Lancements coupés avec « suivant » (reason_end = fwdbtn). */
  skips: number;
  /** Titres différents écoutés (≥ 30 s). */
  distinctTracks: number;
  /** Index du premier / dernier stream ≥ 30 s, -1 si aucun. */
  first: number;
  last: number;
  /** Jour où l'entité a été le plus écoutée (en écoutes). */
  bestDay: { day: number; plays: number } | null;
  /** Index de tous ses streams, triés. */
  streamIdx: Int32Array;
}

export function isValidId(ix: StatsIndex, kind: DetailKind, id: number): boolean {
  const n = kind === "artist" ? ix.ds.artists.length : kind === "track" ? ix.ds.tracks.length : ix.ds.albums.length;
  return Number.isInteger(id) && id >= 0 && id < n;
}

export function entityStats(ix: StatsIndex, kind: DetailKind, id: number): EntityStats {
  return memo(ix, `entity:${kind}:${id}`, () => {
    const { ds, trackArtist, trackAlbum, day, month } = ix;
    const { item, ms, reasonEnd } = ds;
    const owner = kind === "artist" ? trackArtist : kind === "album" ? trackAlbum : null;
    const skipId = skipReasonId(ds);

    const monthMs = new Float64Array(ix.monthMs.length);
    const monthPlays = new Uint32Array(ix.monthMs.length);
    const idx: number[] = [];
    const tracks = new Set<number>();
    let totalMs = 0;
    let plays = 0;
    let skips = 0;
    let first = -1;
    let last = -1;
    let bestDay: EntityStats["bestDay"] = null;
    let curDay = -1;
    let curPlays = 0;

    for (let i = 0; i < ix.n; i++) {
      const k = item[i];
      if (k < 0 || (owner ? owner[k] !== id : k !== id)) continue;
      const d = ms[i];
      idx.push(i);
      totalMs += d;
      monthMs[month[i]] += d;
      if (skipId >= 0 && reasonEnd[i] === skipId) skips++;
      if (!isPlay(d)) continue;
      plays++;
      monthPlays[month[i]]++;
      tracks.add(k);
      if (first < 0) first = i;
      last = i;
      if (day[i] !== curDay) {
        curDay = day[i];
        curPlays = 0;
      }
      curPlays++;
      if (!bestDay || curPlays > bestDay.plays) bestDay = { day: curDay, plays: curPlays };
    }

    return {
      kind,
      id,
      monthMs,
      monthPlays,
      totalMs,
      plays,
      streams: idx.length,
      skips,
      distinctTracks: tracks.size,
      first,
      last,
      bestDay,
      streamIdx: Int32Array.from(idx),
    };
  });
}

/** Streams de l'entité compris dans la plage [lo, hi). */
export function streamsInRange(es: EntityStats, lo: number, hi: number): Int32Array {
  return es.streamIdx.subarray(lowerBound(es.streamIdx, lo), lowerBound(es.streamIdx, hi));
}

/** Rang (1 = premier) de l'entité sur la plage, 0 si absente. */
export function rankOf(ix: StatsIndex, A: Aggregate, kind: DetailKind, id: number, metric: Metric): number {
  return ranked(ix, A, kind, metric).indexOf(id) + 1;
}

/** Titres d'un artiste ou d'un album sur la plage, classés. */
export function tracksOf(ix: StatsIndex, A: Aggregate, kind: "artist" | "album", id: number, metric: Metric): Int32Array {
  return memo(ix, `tracksOf:${A.lo}:${A.hi}:${kind}:${id}:${metric}`, () => {
    const owner = kind === "artist" ? ix.trackArtist : ix.trackAlbum;
    return ranked(ix, A, "track", metric).filter((k) => owner[k] === id);
  });
}

/** Albums d'un artiste sur la plage, classés (albums sans nom exclus). */
export function albumsOf(ix: StatsIndex, A: Aggregate, artist: number, metric: Metric): Int32Array {
  return memo(ix, `albumsOf:${A.lo}:${A.hi}:${artist}:${metric}`, () =>
    ranked(ix, A, "album", metric).filter((b) => ix.albumArtist[b] === artist && ix.ds.albums[b].name !== ""),
  );
}


