import type { Dataset } from "@/lib/parse/types";
import { isPlay } from "./rules";

export const DAY_SEC = 86_400;

/**
 * Données dérivées du Dataset, calculées une seule fois après le chargement.
 * Les vues ne relisent jamais le Dataset brut pour ça.
 */
export interface StatsIndex {
  ds: Dataset;
  n: number;
  /** Jour (nombre de jours depuis 1970, heure murale) de chaque stream. */
  day: Int32Array;
  /** Index de mois depuis le premier mois des données : (année - y0) * 12 + mois. */
  month: Uint16Array;
  y0: number;
  years: number[];
  /** Mois (1-12) avec au moins un stream, par année. */
  monthsByYear: Map<number, Set<number>>;
  /** Temps (ms) et écoutes par mois, sur tout l'historique. */
  monthMs: Float64Array;
  monthPlays: Uint32Array;
  yearMs: Map<number, number>;

  trackArtist: Int32Array;
  trackAlbum: Int32Array;
  albumArtist: Int32Array;
  episodeShow: Int32Array;
  /** Index du premier / dernier stream ≥ 30 s (-1 si jamais). */
  trackFirst: Int32Array;
  trackLast: Int32Array;
  artistFirst: Int32Array;
  artistLast: Int32Array;
  /** Pays le plus fréquent (index dans ds.countries), pour n'afficher que les autres. */
  mainCountry: number;

  /** Cache des calculs par période (voir memo). */
  cache: Map<string, unknown>;
}

export function dayOf(wallSec: number): number {
  return Math.floor(wallSec / DAY_SEC);
}

export function buildIndex(ds: Dataset): StatsIndex {
  const n = ds.ts.length;
  const day = new Int32Array(n);
  const month = new Uint16Array(n);
  const y0 = n ? new Date(ds.ts[0] * 1000).getUTCFullYear() : 0;
  const monthsByYear = new Map<number, Set<number>>();

  let lastDay = -1;
  let y = 0;
  let m = 0;
  for (let i = 0; i < n; i++) {
    const d = dayOf(ds.ts[i]);
    if (d !== lastDay) {
      const date = new Date(d * DAY_SEC * 1000);
      y = date.getUTCFullYear();
      m = date.getUTCMonth();
      lastDay = d;
      let set = monthsByYear.get(y);
      if (!set) monthsByYear.set(y, (set = new Set()));
      set.add(m + 1);
    }
    day[i] = d;
    month[i] = (y - y0) * 12 + m;
  }

  const nMonths = n ? month[n - 1] + 1 : 0;
  const monthMs = new Float64Array(nMonths);
  const monthPlays = new Uint32Array(nMonths);
  for (let i = 0; i < n; i++) {
    monthMs[month[i]] += ds.ms[i];
    // « Écoute » = titre ≥ 30 s (les épisodes comptent dans le temps, pas dans les écoutes).
    if (ds.item[i] >= 0 && isPlay(ds.ms[i])) monthPlays[month[i]]++;
  }
  const years: number[] = [];
  const yearMs = new Map<number, number>();
  if (n) {
    const y1 = new Date(ds.ts[n - 1] * 1000).getUTCFullYear();
    for (let yy = y0; yy <= y1; yy++) years.push(yy);
    for (let mi = 0; mi < nMonths; mi++) {
      const yy = y0 + Math.floor(mi / 12);
      yearMs.set(yy, (yearMs.get(yy) ?? 0) + monthMs[mi]);
    }
  }

  const trackArtist = Int32Array.from(ds.tracks, (t) => t.artist);
  const trackAlbum = Int32Array.from(ds.tracks, (t) => t.album);
  const albumArtist = Int32Array.from(ds.albums, (a) => a.artist);
  const episodeShow = Int32Array.from(ds.episodes, (e) => e.show);

  const trackFirst = new Int32Array(ds.tracks.length).fill(-1);
  const trackLast = new Int32Array(ds.tracks.length).fill(-1);
  const artistFirst = new Int32Array(ds.artists.length).fill(-1);
  const artistLast = new Int32Array(ds.artists.length).fill(-1);
  for (let i = 0; i < n; i++) {
    const k = ds.item[i];
    if (k < 0 || !isPlay(ds.ms[i])) continue;
    if (trackFirst[k] < 0) trackFirst[k] = i;
    trackLast[k] = i;
    const a = trackArtist[k];
    if (artistFirst[a] < 0) artistFirst[a] = i;
    artistLast[a] = i;
  }

  const countryCount = new Uint32Array(ds.countries.length);
  for (let i = 0; i < n; i++) countryCount[ds.country[i]]++;
  let mainCountry = 0;
  for (let c = 1; c < countryCount.length; c++) if (countryCount[c] > countryCount[mainCountry]) mainCountry = c;

  return {
    ds,
    n,
    day,
    month,
    y0,
    years,
    monthsByYear,
    monthMs,
    monthPlays,
    yearMs,
    trackArtist,
    trackAlbum,
    albumArtist,
    episodeShow,
    trackFirst,
    trackLast,
    artistFirst,
    artistLast,
    mainCountry,
    cache: new Map(),
  };
}

const CACHE_MAX = 60;

/** Mémoïse un calcul sur l'index (clé = type de calcul + période). */
export function memo<T>(ix: StatsIndex, key: string, compute: () => T): T {
  if (ix.cache.has(key)) return ix.cache.get(key) as T;
  const value = compute();
  if (ix.cache.size >= CACHE_MAX) ix.cache.delete(ix.cache.keys().next().value as string);
  ix.cache.set(key, value);
  return value;
}
