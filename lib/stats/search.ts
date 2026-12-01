import { aggregate, ranked, type Aggregate, type EntityKind } from "./aggregate";
import { memo, type StatsIndex } from "./derive";
import { matchesAll, normalizeText, queryWords, searchTexts } from "./history";

export interface SearchResults {
  artists: number[];
  tracks: number[];
  albums: number[];
}

export const SEARCH_LIMITS = { artists: 12, tracks: 30, albums: 12 } as const;

function artistAndAlbumTexts(ix: StatsIndex) {
  return memo(ix, "search-texts-2", () => ({
    artists: ix.ds.artists.map(normalizeText),
    albums: ix.ds.albums.map((b) => normalizeText(`${b.name} ${ix.ds.artists[b.artist]}`)),
  }));
}

/**
 * Toutes les entités présentes dans l'historique (même sans écoute ≥ 30 s),
 * classées par écoutes puis par temps.
 */
function searchOrder(ix: StatsIndex, A: Aggregate, kind: EntityKind): Int32Array {
  return memo(ix, `search-order:${kind}`, () => {
    const played = ranked(ix, A, kind, "plays");
    const seen = new Set(played);
    const rest = ranked(ix, A, kind, "time").filter((id) => !seen.has(id));
    const out = new Int32Array(played.length + rest.length);
    out.set(played);
    out.set(rest, played.length);
    return out;
  });
}

/**
 * Recherche sur tout l'historique (insensible à la casse et aux accents).
 * Résultats classés par nombre d'écoutes depuis le début.
 */
export function globalSearch(ix: StatsIndex, query: string): SearchResults {
  const q = normalizeText(query);
  if (!q) return { artists: [], tracks: [], albums: [] };
  return memo(ix, `search:${q}`, () => {
    const A = aggregate(ix, 0, ix.n);
    const { tracks } = searchTexts(ix);
    const { artists, albums } = artistAndAlbumTexts(ix);
    const words = queryWords(q);
    const pick = (ids: Int32Array, text: string[], limit: number, keep = (_: number) => true) => {
      const out: number[] = [];
      for (const id of ids) {
        if (keep(id) && matchesAll(text[id], words)) {
          out.push(id);
          if (out.length >= limit) break;
        }
      }
      return out;
    };
    return {
      artists: pick(searchOrder(ix, A, "artist"), artists, SEARCH_LIMITS.artists),
      tracks: pick(searchOrder(ix, A, "track"), tracks, SEARCH_LIMITS.tracks),
      albums: pick(searchOrder(ix, A, "album"), albums, SEARCH_LIMITS.albums, (b) => ix.ds.albums[b].name !== ""),
    };
  });
}
