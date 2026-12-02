import { boosterSeed, openBooster, type Pull, type Rarity, type Tables } from "./booster";
import type { Catalog } from "./catalog";

/** État de la collection et transitions pures (ouvrir, réclamer, fabriquer). */

export const WELCOME_BOOSTERS = 5;
/** Fragments obtenus pour un doublon, selon sa rareté. */
export const DUPLICATE_FRAGMENTS = [2, 5, 15, 50] as const;
/** Coût en fragments pour fabriquer une carte, selon sa rareté. */
export const CRAFT_COST = [20, 60, 200, 600] as const;

export interface TcgState {
  v: 1;
  seed: number;
  /** Boosters déjà ouverts. */
  opened: number;
  /** Boosters quotidiens réclamés, et jour (depuis 1970) du dernier. */
  dailyClaims: number;
  lastDaily: number;
  /** Raretés possédées par album, en bits (1 = commune, 2 = rare, 4 = épique, 8 = légendaire),
   *  plus 16 si la version « Vécu » de l'album a été obtenue. */
  owned: Record<string, number>;
  fragments: number;
  /** Boosters gagnés en complétant des séries, et séries déjà récompensées. */
  bonus: number;
  sets: string[];
  /** Cadeaux déjà reçus (identifiants) : un lien ne s'utilise qu'une fois par collection. */
  received: string[];
  /** Cadeaux envoyés, pour pouvoir recopier le lien. */
  sent: SentGift[];
}

export interface SentGift {
  id: string;
  /** Jour (depuis 1970) de l'envoi. */
  day: number;
  cards: GiftCard[];
  want: string | null;
  code: string;
}

/** Carte offerte : album (mbid) et rareté. */
export type GiftCard = [string, Rarity];

export const MAX_SENT_KEPT = 50;

export function newState(seed: number): TcgState {
  return { v: 1, seed: seed >>> 0, opened: 0, dailyClaims: 0, lastDaily: -1, owned: {}, fragments: 0, bonus: 0, sets: [], received: [], sent: [] };
}

/** Boosters gagnés : bienvenue + un par palier de badge + quotidiens + séries complétées. */
export function earnedBoosters(s: TcgState, badgeTiers: number): number {
  return WELCOME_BOOSTERS + badgeTiers + s.dailyClaims + s.bonus;
}

export const availableBoosters = (s: TcgState, badgeTiers: number) => Math.max(0, earnedBoosters(s, badgeTiers) - s.opened);

export const canClaimDaily = (s: TcgState, today: number) => s.lastDaily !== today;

export function claimDaily(s: TcgState, today: number): TcgState {
  if (!canClaimDaily(s, today)) return s;
  return { ...s, dailyClaims: s.dailyClaims + 1, lastDaily: today };
}

export const VECU_BIT = 16;
const RARITY_MASK = 15;

/** Version « Vécu » obtenue pour cet album. */
export const hasVecu = (s: TcgState, mbid: string) => ((s.owned[mbid] ?? 0) & VECU_BIT) !== 0;

export const hasCard = (s: TcgState, mbid: string, rarity: Rarity) => ((s.owned[mbid] ?? 0) & (1 << rarity)) !== 0;

/** Meilleure rareté possédée pour un album (-1 si aucune). */
export function bestRarity(s: TcgState, mbid: string): number {
  const bits = s.owned[mbid] ?? 0;
  for (let k = 3; k >= 0; k--) if (bits & (1 << k)) return k;
  return -1;
}

export interface OpenedCard extends Pull {
  /** Nouvelle carte, ou doublon converti en fragments. */
  isNew: boolean;
  fragments: number;
}

/** Ouvre le prochain booster (déterministe : graine de la collection + numéro du booster). */
export function openNext(
  s: TcgState,
  catalog: Catalog,
  tables: Tables,
  badgeTiers: number,
): { state: TcgState; cards: OpenedCard[] } | null {
  if (availableBoosters(s, badgeTiers) <= 0 || !catalog.albums.length) return null;
  const pulls = openBooster(tables, boosterSeed(s.seed, s.opened));
  const owned = { ...s.owned };
  let fragments = s.fragments;
  const cards = pulls.map((p): OpenedCard => {
    const mbid = catalog.albums[p.album].mbid;
    const bits = owned[mbid] ?? 0;
    // Nouvelle si la rareté manque, ou si c'est la première version Vécu de l'album.
    const isNew = !(bits & (1 << p.rarity)) || (p.vecu && !(bits & VECU_BIT));
    owned[mbid] = bits | (1 << p.rarity) | (p.vecu ? VECU_BIT : 0);
    if (isNew) return { ...p, isNew, fragments: 0 };
    fragments += DUPLICATE_FRAGMENTS[p.rarity];
    return { ...p, isNew, fragments: DUPLICATE_FRAGMENTS[p.rarity] };
  });
  return { state: { ...s, opened: s.opened + 1, owned, fragments }, cards };
}

/** Fabrique une carte précise avec des fragments (liste de souhaits). */
export function craft(s: TcgState, mbid: string, rarity: Rarity): TcgState | null {
  if (hasCard(s, mbid, rarity) || s.fragments < CRAFT_COST[rarity]) return null;
  return {
    ...s,
    fragments: s.fragments - CRAFT_COST[rarity],
    owned: { ...s.owned, [mbid]: (s.owned[mbid] ?? 0) | (1 << rarity) },
  };
}

/** Albums possédés (au moins une rareté) et cartes possédées (toutes raretés). */
export function collectionStats(s: TcgState): { albums: number; cards: number } {
  let albums = 0;
  let cards = 0;
  for (const bits of Object.values(s.owned)) {
    if (!(bits & RARITY_MASK)) continue;
    albums++;
    for (let k = 0; k < 4; k++) if (bits & (1 << k)) cards++;
  }
  return { albums, cards };
}

/** Valide un état relu depuis le stockage (repart de zéro s'il est invalide). */
export function parseState(raw: unknown, fallbackSeed: number): TcgState {
  const r = raw as Partial<TcgState> | null;
  if (!r || r.v !== 1 || typeof r.seed !== "number" || typeof r.owned !== "object" || r.owned === null) {
    return newState(fallbackSeed);
  }
  const owned: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.owned)) if (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 32 && v & RARITY_MASK) owned[k] = v;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
  return {
    v: 1,
    seed: r.seed >>> 0,
    opened: n(r.opened),
    dailyClaims: n(r.dailyClaims),
    lastDaily: typeof r.lastDaily === "number" ? r.lastDaily : -1,
    owned,
    fragments: n(r.fragments),
    bonus: n(r.bonus),
    sets: Array.isArray(r.sets) ? r.sets.filter((x): x is string => typeof x === "string") : [],
    received: Array.isArray(r.received) ? r.received.filter((x): x is string => typeof x === "string") : [],
    sent: Array.isArray(r.sent) ? r.sent.filter(isSentGift).slice(-MAX_SENT_KEPT) : [],
  };
}

function isSentGift(x: unknown): x is SentGift {
  const g = x as SentGift | null;
  return (
    !!g &&
    typeof g.id === "string" &&
    typeof g.code === "string" &&
    typeof g.day === "number" &&
    Array.isArray(g.cards) &&
    g.cards.every((c) => Array.isArray(c) && typeof c[0] === "string" && typeof c[1] === "number") &&
    (g.want === null || typeof g.want === "string")
  );
}

/** Récupère la récompense d'une série complète (une seule fois). */
export function claimSeries(s: TcgState, id: string, reward: number, complete: boolean): TcgState | null {
  if (!complete || s.sets.includes(id)) return null;
  return { ...s, bonus: s.bonus + reward, sets: [...s.sets, id] };
}

/** Rareté la plus basse possédée (celle qu'on cède dans un échange), -1 si aucune. */
export function lowestRarity(s: TcgState, mbid: string): number {
  const bits = s.owned[mbid] ?? 0;
  for (let k = 0; k < 4; k++) if (bits & (1 << k)) return k;
  return -1;
}

/** Retire des cartes de la collection (cadeau). Null si l'une d'elles n'est pas possédée. */
export function removeCards(s: TcgState, cards: GiftCard[]): TcgState | null {
  const owned = { ...s.owned };
  for (const [mbid, r] of cards) {
    const bits = owned[mbid] ?? 0;
    if (!(bits & (1 << r))) return null;
    // Plus aucune carte de l'album : la version Vécu part avec la dernière.
    if ((bits & RARITY_MASK) === 1 << r) delete owned[mbid];
    else owned[mbid] = bits & ~(1 << r);
  }
  return { ...s, owned };
}

/** Ajoute des cartes reçues : les doublons deviennent des fragments, comme dans un booster. */
export function addCards(s: TcgState, cards: GiftCard[]): { state: TcgState; results: { isNew: boolean; fragments: number }[] } {
  const owned = { ...s.owned };
  let fragments = s.fragments;
  const results = cards.map(([mbid, r]) => {
    const bit = 1 << r;
    if ((owned[mbid] ?? 0) & bit) {
      fragments += DUPLICATE_FRAGMENTS[r];
      return { isNew: false, fragments: DUPLICATE_FRAGMENTS[r] };
    }
    owned[mbid] = (owned[mbid] ?? 0) | bit;
    return { isNew: true, fragments: 0 };
  });
  return { state: { ...s, owned, fragments }, results };
}
