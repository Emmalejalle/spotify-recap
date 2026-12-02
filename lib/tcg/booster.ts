import type { Catalog } from "./catalog";
import type { Taste } from "./match";

/** Tirage des boosters : déterministe (graine), probabilités affichées, aucun achat. */

export const RARITIES = ["commune", "rare", "epique", "legendaire"] as const;
export type Rarity = 0 | 1 | 2 | 3;
export const RARITY_LABELS = ["Commune", "Rare", "Épique", "Légendaire"] as const;

/** Probabilités (%) par carte, et pour la dernière carte du booster (au moins rare). */
export const RARITY_ODDS = [70, 22, 6.5, 1.5] as const;
export const LAST_SLOT_ODDS = [0, 75, 20, 5] as const;

/** Chance (%) qu'un album de ton historique sorte en version « Vécu » (avec tes chiffres). */
export const VECU_ODDS = 15;

export const BOOSTER_SIZE = 5;
/** Emplacements favorisant les albums de tes artistes. */
export const FOR_YOU_SLOTS = 2;

export interface Pull {
  /** Index dans le catalogue. */
  album: number;
  rarity: Rarity;
  /** Tiré dans un emplacement « pour toi ». */
  forYou: boolean;
  /** Version « Vécu » : seulement pour un album de ton historique, et pas à chaque fois. */
  vecu: boolean;
}

/** PRNG mulberry32 : rapide, reproductible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Graine du n-ième booster d'une collection. */
export const boosterSeed = (collectionSeed: number, n: number) => (collectionSeed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;

function drawRarity(r: number, odds: readonly number[]): Rarity {
  let acc = 0;
  const x = r * 100;
  for (let k = 0; k < odds.length; k++) {
    acc += odds[k];
    if (x < acc) return k as Rarity;
  }
  return (odds.length - 1) as Rarity;
}

/** Table de tirage pondéré (sommes cumulées + recherche dichotomique). */
export interface WeightedTable {
  ids: Int32Array;
  cumul: Float64Array;
}

export function weightedTable(entries: Iterable<[number, number]>): WeightedTable {
  const ids: number[] = [];
  const cumul: number[] = [];
  let total = 0;
  for (const [id, w] of entries) {
    if (!(w > 0)) continue;
    total += w;
    ids.push(id);
    cumul.push(total);
  }
  return { ids: Int32Array.from(ids), cumul: Float64Array.from(cumul) };
}

export function pick(t: WeightedTable, r: number): number {
  const n = t.cumul.length;
  if (!n) return -1;
  const x = r * t.cumul[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (t.cumul[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return t.ids[lo];
}

export interface Tables {
  discovery: WeightedTable;
  forYou: WeightedTable;
  /** Albums de ton historique (peuvent sortir en version Vécu). */
  lived: Set<number>;
}

/**
 * Découverte : tout le catalogue, pondéré par la racine de la popularité (les classiques
 * sortent plus souvent sans écraser le reste). « Pour toi » : albums de tes artistes,
 * pondérés par la racine de tes écoutes de l'artiste.
 */
export function buildTables(catalog: Catalog, taste: Taste | null): Tables {
  return {
    discovery: weightedTable(catalog.albums.map((a) => [a.i, Math.sqrt(a.listens) + 1])),
    forYou: weightedTable(taste ? [...taste.forYou].map(([i, w]) => [i, Math.sqrt(w)]) : []),
    lived: new Set(taste ? taste.lived.keys() : []),
  };
}

function firstUnseen(t: WeightedTable, seen: Set<number>, r: number): number | null {
  const n = t.ids.length;
  const start = Math.floor(r * n);
  for (let j = 0; j < n; j++) {
    const id = t.ids[(start + j) % n];
    if (!seen.has(id)) return id;
  }
  return null;
}

export function openBooster(tables: Tables, seed: number): Pull[] {
  const r = rng(seed);
  const pulls: Pull[] = [];
  const seen = new Set<number>();
  for (let slot = 0; slot < BOOSTER_SIZE; slot++) {
    const wantForYou = slot < FOR_YOU_SLOTS && tables.forYou.ids.length > 0;
    const table = wantForYou ? tables.forYou : tables.discovery;
    let album = pick(table, r());
    // Pas deux fois le même album dans un booster : quelques nouveaux tirages, puis le premier
    // album pas encore tiré du catalogue, à partir d'une position aléatoire (reste déterministe).
    for (let retry = 0; retry < 8 && seen.has(album); retry++) album = pick(table, r());
    if (seen.has(album)) album = firstUnseen(tables.discovery, seen, r()) ?? album;
    seen.add(album);
    const odds = slot === BOOSTER_SIZE - 1 ? LAST_SLOT_ODDS : RARITY_ODDS;
    const rarity = drawRarity(r(), odds);
    const vecu = tables.lived.has(album) && r() * 100 < VECU_ODDS;
    pulls.push({ album, rarity, forYou: wantForYou, vecu });
  }
  return pulls;
}
