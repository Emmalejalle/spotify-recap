import { memo, type StatsIndex } from "./derive";
import { isPlay } from "./rules";

export interface Top {
  id: number;
  plays: number;
}

export interface YearCard {
  year: number;
  totalMs: number;
  plays: number;
  topArtist: Top | null;
  topTrack: Top | null;
  topAlbum: Top | null;
  distinctTracks: number;
  distinctArtists: number;
  /** Titres écoutés (≥ 30 s) pour la première fois cette année-là. */
  newTracks: number;
  /** Année incomplète : jour de début ou de fin des données si elles ne couvrent pas toute l'année. */
  partialFrom: number | null;
  partialTo: number | null;
}

export interface MonthTop {
  year: number;
  month: number; // 1-12
  totalMs: number;
  plays: number;
  topArtist: Top | null;
  topTrack: Top | null;
}

export interface LoyalArtist {
  artist: number;
  /** Pour chaque année de StatsIndex.years : au moins une écoute ? */
  present: boolean[];
  yearsCount: number;
  plays: number;
}

export interface YearsOverview {
  years: YearCard[];
  /** Du plus récent au plus ancien. */
  months: MonthTop[];
  loyal: LoyalArtist[];
}

/** Entrée de la map avec le plus d'écoutes (égalité : premier rencontré). */
function best(counts: Map<number, number>): Top | null {
  let top: Top | null = null;
  for (const [id, plays] of counts) if (!top || plays > top.plays) top = { id, plays };
  return top;
}

const bump = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);

const LOYAL_MIN_PLAYS = 20;
const LOYAL_MAX = 25;

/** Vue « Années & évolution », en un seul passage sur tout l'historique. */
export function yearsOverview(ix: StatsIndex, loyalMinPlays = LOYAL_MIN_PLAYS): YearsOverview {
  return memo(ix, `years:${loyalMinPlays}`, () => {
    const { ds, trackArtist, trackAlbum, month, day, y0 } = ix;
    const { ms, item } = ds;
    const nYears = ix.years.length;
    const nArtists = ds.artists.length;
    const presence = new Uint8Array(nArtists * nYears);
    const artistPlays = new Uint32Array(nArtists);

    const years: YearCard[] = [];
    const months: MonthTop[] = [];

    let yTracks = new Map<number, number>();
    let yArtists = new Map<number, number>();
    let yAlbums = new Map<number, number>();
    let mTracks = new Map<number, number>();
    let mArtists = new Map<number, number>();
    let year: YearCard | null = null;
    let mon: MonthTop | null = null;

    const closeMonth = () => {
      if (!mon) return;
      mon.topArtist = best(mArtists);
      mon.topTrack = best(mTracks);
      months.push(mon);
      mTracks = new Map();
      mArtists = new Map();
    };
    const closeYear = () => {
      if (!year) return;
      year.topArtist = best(yArtists);
      year.topTrack = best(yTracks);
      year.topAlbum = best(yAlbums);
      year.distinctTracks = yTracks.size;
      year.distinctArtists = yArtists.size;
      years.push(year);
      yTracks = new Map();
      yArtists = new Map();
      yAlbums = new Map();
    };

    for (let i = 0; i < ix.n; i++) {
      const mi = month[i];
      const y = y0 + Math.floor(mi / 12);
      if (!mon || mon.year * 12 + mon.month - 1 !== y * 12 + (mi % 12)) {
        closeMonth();
        mon = { year: y, month: (mi % 12) + 1, totalMs: 0, plays: 0, topArtist: null, topTrack: null };
      }
      if (!year || year.year !== y) {
        closeYear();
        year = {
          year: y,
          totalMs: 0,
          plays: 0,
          topArtist: null,
          topTrack: null,
          topAlbum: null,
          distinctTracks: 0,
          distinctArtists: 0,
          newTracks: 0,
          partialFrom: null,
          partialTo: null,
        };
      }
      const d = ms[i];
      year.totalMs += d;
      mon.totalMs += d;
      const k = item[i];
      if (k < 0 || !isPlay(d)) continue;
      const a = trackArtist[k];
      const b = trackAlbum[k];
      year.plays++;
      mon.plays++;
      bump(yTracks, k);
      bump(yArtists, a);
      if (ds.albums[b].name) bump(yAlbums, b);
      bump(mTracks, k);
      bump(mArtists, a);
      if (ix.trackFirst[k] === i) year.newTracks++;
      presence[a * nYears + (y - y0)] = 1;
      artistPlays[a]++;
    }
    closeMonth();
    closeYear();
    months.reverse();

    // Années partielles : début et fin des données.
    if (ix.n && years.length) {
      const first = day[0];
      const last = day[ix.n - 1];
      const jan1 = Date.UTC(years[0].year, 0, 1) / 86_400_000;
      const dec31 = Date.UTC(years[years.length - 1].year, 11, 31) / 86_400_000;
      if (first > jan1) years[0].partialFrom = first;
      if (last < dec31) years[years.length - 1].partialTo = last;
    }

    // Fidèles : artistes présents sur le plus d'années (au moins quelques écoutes).
    const loyal: LoyalArtist[] = [];
    for (let a = 0; a < nArtists; a++) {
      if (artistPlays[a] < loyalMinPlays || artistPlays[a] === 0) continue;
      const present = Array.from({ length: nYears }, (_, j) => presence[a * nYears + j] === 1);
      loyal.push({ artist: a, present, yearsCount: present.filter(Boolean).length, plays: artistPlays[a] });
    }
    loyal.sort((p, q) => q.yearsCount - p.yearsCount || q.plays - p.plays);

    return { years, months, loyal: loyal.slice(0, LOYAL_MAX) };
  });
}
