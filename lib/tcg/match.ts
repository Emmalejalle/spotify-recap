import type { StatsIndex } from "@/lib/stats/derive";
import { normalizeText } from "@/lib/stats/history";
import { isPlay } from "@/lib/stats/rules";
import type { Catalog } from "./catalog";

/**
 * Reconnaît les albums de ton historique dans le catalogue (variante « Vécu »)
 * et mesure tes goûts par artiste (emplacements « pour toi » des boosters).
 * La correspondance se fait par nom d'artiste + titre normalisés : elle n'est pas parfaite.
 */

/** "OK Computer (Collector's Edition) [Remastered]" → "ok computer". */
export function albumKey(title: string): string {
  return normalizeText(
    title
      .replace(/\s*[([][^)\]]*(deluxe|remaster|edition|édition|expanded|anniversary|version|bonus|explicit|live)[^)\]]*[)\]]/gi, "")
      .replace(/\s+-\s+(deluxe|remaster|expanded|anniversary|special)\b.*$/i, ""),
  );
}

export const artistKey = (name: string) => normalizeText(name);

export interface LivedAlbum {
  /** Index dans le catalogue. */
  catalog: number;
  plays: number;
  ms: number;
  /** Titres différents écoutés (≥ 30 s). */
  tracks: number;
  /** Jour (depuis 1970) de la première écoute ≥ 30 s. */
  firstDay: number;
}

export interface Taste {
  /** Albums du catalogue présents dans ton historique, par index de catalogue. */
  lived: Map<number, LivedAlbum>;
  /** Poids « pour toi » de chaque album du catalogue dont tu écoutes l'artiste (écoutes de l'artiste). */
  forYou: Map<number, number>;
}

export function computeTaste(ix: StatsIndex, catalog: Catalog): Taste {
  const { ds, trackAlbum, trackArtist, day } = ix;

  // Écoutes par album et par artiste de l'utilisateur, en un passage.
  const albumPlays = new Uint32Array(ds.albums.length);
  const albumMs = new Float64Array(ds.albums.length);
  const albumFirst = new Int32Array(ds.albums.length).fill(-1);
  const albumTracks = new Map<number, Set<number>>();
  const artistPlays = new Uint32Array(ds.artists.length);
  for (let i = 0; i < ix.n; i++) {
    const k = ds.item[i];
    if (k < 0) continue;
    const b = trackAlbum[k];
    albumMs[b] += ds.ms[i];
    if (!isPlay(ds.ms[i])) continue;
    albumPlays[b]++;
    artistPlays[trackArtist[k]]++;
    if (albumFirst[b] < 0) albumFirst[b] = day[i];
    let set = albumTracks.get(b);
    if (!set) albumTracks.set(b, (set = new Set()));
    set.add(k);
  }

  // Index de tes albums par (artiste, titre) normalisés, et de tes artistes.
  const mine = new Map<string, number[]>();
  ds.albums.forEach((a, b) => {
    if (!a.name || !albumPlays[b]) return;
    const key = `${artistKey(ds.artists[a.artist])}|${albumKey(a.name)}`;
    const list = mine.get(key);
    if (list) list.push(b);
    else mine.set(key, [b]);
  });
  const myArtists = new Map<string, number>();
  ds.artists.forEach((name, a) => {
    if (!artistPlays[a]) return;
    const k = artistKey(name);
    myArtists.set(k, (myArtists.get(k) ?? 0) + artistPlays[a]);
  });

  const lived = new Map<number, LivedAlbum>();
  const forYou = new Map<number, number>();
  for (const album of catalog.albums) {
    const aKey = artistKey(album.artist);
    const weight = myArtists.get(aKey);
    if (weight) forYou.set(album.i, weight);
    const matches = mine.get(`${aKey}|${albumKey(album.title)}`);
    if (!matches) continue;
    let plays = 0;
    let ms = 0;
    let first = Infinity;
    const tracks = new Set<number>();
    for (const b of matches) {
      plays += albumPlays[b];
      ms += albumMs[b];
      if (albumFirst[b] >= 0) first = Math.min(first, albumFirst[b]);
      for (const t of albumTracks.get(b) ?? []) tracks.add(t);
    }
    lived.set(album.i, { catalog: album.i, plays, ms, tracks: tracks.size, firstDay: first === Infinity ? -1 : first });
  }
  return { lived, forYou };
}
