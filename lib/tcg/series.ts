import type { Catalog } from "./catalog";
import type { TcgState } from "./collection";
import type { Taste } from "./match";

/**
 * Séries à compléter, dérivées du catalogue (et de ton historique pour « Ta bande-son »).
 * Compléter une série (au moins une carte de chaque album, toute rareté) rapporte des boosters.
 */

export type SeriesKind = "artist" | "decade" | "lived";

export interface Series {
  /** Identifiant stable, gardé dans la collection une fois la récompense récupérée. */
  id: string;
  kind: SeriesKind;
  title: string;
  subtitle: string;
  /** Index des albums dans le catalogue. */
  albums: number[];
  /** Boosters offerts à la complétion. */
  reward: number;
}

export const ARTIST_MIN_ALBUMS = 3;
export const DECADE_SIZE = 25;
export const LIVED_SIZE = 12;
export const LIVED_MIN = 3;

export const seriesReward = (kind: SeriesKind, size: number): number =>
  kind === "artist" ? (size >= 8 ? 2 : 1) : 3;

/** Le catalogue est trié par popularité : l'ordre d'insertion donne déjà les albums les plus écoutés d'abord. */
export function buildSeries(catalog: Catalog, taste: Taste | null): Series[] {
  const out: Series[] = [];

  if (taste && taste.lived.size >= LIVED_MIN) {
    const albums = [...taste.lived.values()]
      .sort((a, b) => b.plays - a.plays || a.catalog - b.catalog)
      .slice(0, LIVED_SIZE)
      .map((l) => l.catalog);
    out.push({
      id: "vecu",
      kind: "lived",
      title: "Ta bande-son",
      subtitle: `Tes ${albums.length} albums les plus écoutés du catalogue`,
      albums,
      reward: seriesReward("lived", albums.length),
    });
  }

  const decades = new Map<number, number[]>();
  for (const a of catalog.albums) {
    if (a.year < 1960) continue;
    const d = Math.floor(a.year / 10) * 10;
    const list = decades.get(d) ?? [];
    if (list.length < DECADE_SIZE) list.push(a.i);
    decades.set(d, list);
  }
  for (const [d, albums] of [...decades].sort((x, y) => x[0] - y[0])) {
    if (albums.length < DECADE_SIZE) continue;
    out.push({
      id: `decennie:${d}`,
      kind: "decade",
      title: `Incontournables des années ${String(d).slice(d >= 2000 ? 0 : 2)}`,
      subtitle: `Les ${DECADE_SIZE} albums les plus écoutés sortis entre ${d} et ${d + 9}`,
      albums,
      reward: seriesReward("decade", albums.length),
    });
  }

  const byArtist = new Map<string, number[]>();
  for (const a of catalog.albums) {
    const list = byArtist.get(a.artist) ?? [];
    list.push(a.i);
    byArtist.set(a.artist, list);
  }
  for (const [artist, albums] of byArtist) {
    if (albums.length < ARTIST_MIN_ALBUMS) continue;
    albums.sort((x, y) => catalog.albums[x].year - catalog.albums[y].year || x - y);
    out.push({
      id: `artiste:${artist.toLowerCase()}`,
      kind: "artist",
      title: artist,
      subtitle: `Discographie : ${albums.length} albums`,
      albums,
      reward: seriesReward("artist", albums.length),
    });
  }
  return out;
}

export interface SeriesProgress {
  owned: number;
  total: number;
  complete: boolean;
  claimed: boolean;
}

export function seriesProgress(s: Series, state: TcgState, catalog: Catalog): SeriesProgress {
  let owned = 0;
  for (const i of s.albums) if (state.owned[catalog.albums[i].mbid]) owned++;
  return { owned, total: s.albums.length, complete: owned === s.albums.length, claimed: state.sets.includes(s.id) };
}
