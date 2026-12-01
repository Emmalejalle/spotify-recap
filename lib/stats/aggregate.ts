import { memo, type StatsIndex } from "./derive";
import { isPlay } from "./rules";

export type Metric = "plays" | "time";
export type EntityKind = "track" | "artist" | "album" | "episode" | "show";

/** Compteurs d'une plage de streams, calculés en un seul passage. */
export interface Aggregate {
  lo: number;
  hi: number;
  /** Écoutes (≥ 30 s) et temps (ms, tous streams) par entité. */
  trackPlays: Uint32Array;
  trackMs: Float64Array;
  artistPlays: Uint32Array;
  artistMs: Float64Array;
  albumPlays: Uint32Array;
  albumMs: Float64Array;
  episodePlays: Uint32Array;
  episodeMs: Float64Array;
  showPlays: Uint32Array;
  showMs: Float64Array;
  totalMs: number;
  musicMs: number;
  podcastMs: number;
  /** Écoutes de titres (≥ 30 s). */
  plays: number;
  streams: number;
}

export function aggregate(ix: StatsIndex, lo: number, hi: number): Aggregate {
  return memo(ix, `agg:${lo}:${hi}`, () => {
    const { ds, trackArtist, trackAlbum, episodeShow } = ix;
    const nt = ds.tracks.length;
    const na = ds.artists.length;
    const nb = ds.albums.length;
    const ne = ds.episodes.length;
    const ns = ds.shows.length;
    const r: Aggregate = {
      lo,
      hi,
      trackPlays: new Uint32Array(nt),
      trackMs: new Float64Array(nt),
      artistPlays: new Uint32Array(na),
      artistMs: new Float64Array(na),
      albumPlays: new Uint32Array(nb),
      albumMs: new Float64Array(nb),
      episodePlays: new Uint32Array(ne),
      episodeMs: new Float64Array(ne),
      showPlays: new Uint32Array(ns),
      showMs: new Float64Array(ns),
      totalMs: 0,
      musicMs: 0,
      podcastMs: 0,
      plays: 0,
      streams: hi - lo,
    };
    const { item, ms } = ds;
    for (let i = lo; i < hi; i++) {
      const k = item[i];
      const d = ms[i];
      const play = isPlay(d);
      r.totalMs += d;
      if (k >= 0) {
        const a = trackArtist[k];
        const b = trackAlbum[k];
        r.musicMs += d;
        r.trackMs[k] += d;
        r.artistMs[a] += d;
        r.albumMs[b] += d;
        if (play) {
          r.trackPlays[k]++;
          r.artistPlays[a]++;
          r.albumPlays[b]++;
          r.plays++;
        }
      } else {
        const e = -1 - k;
        const s = episodeShow[e];
        r.podcastMs += d;
        r.episodeMs[e] += d;
        r.showMs[s] += d;
        if (play) {
          r.episodePlays[e]++;
          r.showPlays[s]++;
        }
      }
    }
    return r;
  });
}

function columns(A: Aggregate, kind: EntityKind): [Uint32Array, Float64Array] {
  switch (kind) {
    case "track":
      return [A.trackPlays, A.trackMs];
    case "artist":
      return [A.artistPlays, A.artistMs];
    case "album":
      return [A.albumPlays, A.albumMs];
    case "episode":
      return [A.episodePlays, A.episodeMs];
    case "show":
      return [A.showPlays, A.showMs];
  }
}

/**
 * Entités classées (index), sans celles à zéro. Égalités départagées par
 * l'autre métrique. Mémoïsé par plage + type + métrique.
 */
export function ranked(ix: StatsIndex, A: Aggregate, kind: EntityKind, metric: Metric): Int32Array {
  return memo(ix, `rank:${A.lo}:${A.hi}:${kind}:${metric}`, () => {
    const [plays, time] = columns(A, kind);
    const [v, w] = metric === "time" ? [time, plays] : [plays, time];
    const out: number[] = [];
    for (let i = 0; i < v.length; i++) if (v[i] > 0) out.push(i);
    out.sort((a, b) => v[b] - v[a] || w[b] - w[a] || a - b);
    return Int32Array.from(out);
  });
}

/** Nombre d'entités avec au moins une écoute (≥ 30 s). */
export function distinctCount(A: Aggregate, kind: EntityKind): number {
  const [plays] = columns(A, kind);
  let c = 0;
  for (let i = 0; i < plays.length; i++) if (plays[i]) c++;
  return c;
}

export const valueOf = (A: Aggregate, kind: EntityKind, metric: Metric, id: number): number => {
  const [plays, time] = columns(A, kind);
  return metric === "time" ? time[id] : plays[id];
};
