/** Catalogue d'albums du TCG (construit par scripts/build-catalog.mjs, données CC0). */

export interface CatalogAlbum {
  /** Index dans le catalogue (stable pour une version donnée). */
  i: number;
  /** Identifiant MusicBrainz du « release group » : clé stable entre versions du catalogue. */
  mbid: string;
  title: string;
  artist: string;
  year: number;
  listens: number;
  /** Couleur dominante "#rrggbb" ou "". */
  color: string;
}

export interface Catalog {
  version: number;
  generatedAt: string;
  albums: CatalogAlbum[];
  byMbid: Map<string, CatalogAlbum>;
}

export const CATALOG_URL = "/catalog/albums.v1.json";

const MBID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COLOR_RE = /^#[0-9a-f]{6}$/;

/** Valide le JSON du catalogue (ignore les lignes malformées plutôt que de tout rejeter). */
export function parseCatalog(raw: unknown): Catalog {
  const r = raw as { v?: unknown; generatedAt?: unknown; albums?: unknown };
  if (!r || r.v !== 1 || !Array.isArray(r.albums)) throw new Error("Catalogue invalide.");
  const albums: CatalogAlbum[] = [];
  for (const row of r.albums) {
    if (!Array.isArray(row)) continue;
    const [mbid, title, artist, year, listens, color] = row;
    if (typeof mbid !== "string" || !MBID_RE.test(mbid)) continue;
    if (typeof title !== "string" || typeof artist !== "string" || !title || !artist) continue;
    albums.push({
      i: albums.length,
      mbid,
      title: title.slice(0, 200),
      artist: artist.slice(0, 200),
      year: typeof year === "number" && year > 0 && year < 3000 ? year : 0,
      listens: typeof listens === "number" && listens > 0 ? listens : 0,
      color: typeof color === "string" && COLOR_RE.test(color) ? color : "",
    });
  }
  return {
    version: 1,
    generatedAt: typeof r.generatedAt === "string" ? r.generatedAt : "",
    albums,
    byMbid: new Map(albums.map((a) => [a.mbid, a])),
  };
}

let pending: Promise<Catalog> | null = null;

/** Charge le catalogue une seule fois (fichier statique du site : aucune donnée envoyée). */
export function loadCatalog(): Promise<Catalog> {
  pending ??= fetch(CATALOG_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Catalogue indisponible (${res.status}).`);
      return res.json();
    })
    .then(parseCatalog)
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}
