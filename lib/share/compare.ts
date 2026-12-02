import { normalizeText } from "@/lib/stats/history";
import type { CardTrack, StatsCard } from "./card";

/** Comparaisons entre cartes de stats (fonctions pures, testées). */

export interface SharedArtist {
  name: string;
  mine: number;
  theirs: number;
}

export interface SharedTrack {
  name: string;
  artist: string;
  mine: number;
  theirs: number;
}

export interface Comparison {
  /** 0-100 : ressemblance des parts d'écoute par artiste (similarité cosinus). */
  compatibility: number;
  /** Artistes communs, des plus « partagés » aux moins. */
  sharedArtists: SharedArtist[];
  sharedTracks: SharedTrack[];
  /** Ses artistes que tu n'as jamais écoutés : des recommandations. */
  discoveries: { name: string; plays: number }[];
  /** Tes artistes absents de son top. */
  mineOnly: { name: string; plays: number }[];
}

const artistKey = (name: string) => normalizeText(name);
const trackKey = (t: CardTrack) => (t[0] ? `id:${t[0]}` : `nm:${normalizeText(t[1])}|${normalizeText(t[2])}`);

function shareMap(card: StatsCard): Map<string, { name: string; plays: number; share: number }> {
  const total = card.totals.plays || 1;
  const m = new Map<string, { name: string; plays: number; share: number }>();
  for (const [name, plays] of card.artists) {
    const k = artistKey(name);
    if (!m.has(k)) m.set(k, { name, plays, share: plays / total });
  }
  return m;
}

/**
 * Compare ta carte à celle d'un ami.
 * `myKnownArtists` (noms normalisés de tous tes artistes) affine les recommandations :
 * on ne te propose pas un artiste que tu as déjà écouté, même hors de ton top.
 */
export function compareCards(me: StatsCard, them: StatsCard, myKnownArtists?: Set<string>): Comparison {
  const a = shareMap(me);
  const b = shareMap(them);

  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const v of a.values()) na += v.share ** 2;
  for (const v of b.values()) nb += v.share ** 2;
  const shared: (SharedArtist & { weight: number })[] = [];
  for (const [k, va] of a) {
    const vb = b.get(k);
    if (!vb) continue;
    dot += va.share * vb.share;
    shared.push({ name: va.name, mine: va.plays, theirs: vb.plays, weight: Math.min(va.share, vb.share) });
  }
  const compatibility = na && nb ? Math.round((dot / Math.sqrt(na * nb)) * 100) : 0;
  shared.sort((x, y) => y.weight - x.weight);

  const theirTracks = new Map(them.tracks.map((t) => [trackKey(t), t]));
  const sharedTracks: SharedTrack[] = [];
  for (const t of me.tracks) {
    const o = theirTracks.get(trackKey(t));
    if (o) sharedTracks.push({ name: t[1], artist: t[2], mine: t[3], theirs: o[3] });
  }
  sharedTracks.sort((x, y) => Math.min(y.mine, y.theirs) - Math.min(x.mine, x.theirs));

  const known = myKnownArtists ?? new Set(a.keys());
  const discoveries = [...b.entries()]
    .filter(([k]) => !known.has(k))
    .map(([, v]) => ({ name: v.name, plays: v.plays }));
  const mineOnly = [...a.entries()].filter(([k]) => !b.has(k)).map(([, v]) => ({ name: v.name, plays: v.plays }));

  return {
    compatibility,
    sharedArtists: shared.map(({ weight: _w, ...s }) => s),
    sharedTracks,
    discoveries,
    mineOnly,
  };
}

/* ------------------------------------------------------------------ */
/* Classements d'un groupe (toi + tes amis).                           */
/* ------------------------------------------------------------------ */

export interface Ranked {
  /** Index dans la liste des cartes. */
  who: number;
  value: number;
}

export interface GroupBoard {
  id: string;
  title: string;
  unit: "time" | "plays" | "count";
  ranking: Ranked[];
}

export interface ArtistBoard {
  name: string;
  total: number;
  ranking: Ranked[];
}

const badgePoints = (c: StatsCard) => (c.badges ?? []).reduce((s, [, tier]) => s + tier + 1, 0);

const rank = (cards: StatsCard[], value: (c: StatsCard) => number): Ranked[] =>
  cards.map((c, who) => ({ who, value: value(c) })).sort((x, y) => y.value - x.value || x.who - y.who);

/** Classements généraux du groupe. */
export function groupBoards(cards: StatsCard[]): GroupBoard[] {
  const boards: GroupBoard[] = [
    { id: "time", title: "Le plus de temps d’écoute", unit: "time", ranking: rank(cards, (c) => c.totals.ms) },
    { id: "plays", title: "Le plus d’écoutes", unit: "plays", ranking: rank(cards, (c) => c.totals.plays) },
    { id: "artists", title: "Le plus d’artistes différents", unit: "count", ranking: rank(cards, (c) => c.totals.artists) },
  ];
  if (cards.every((c) => c.badges)) {
    boards.push({ id: "badges", title: "Le plus de paliers de badges", unit: "count", ranking: rank(cards, badgePoints) });
  }
  return boards;
}

/**
 * « Qui écoute le plus X ? » pour les artistes présents chez au moins deux membres,
 * du plus écouté par le groupe au moins écouté.
 */
export function artistBoards(cards: StatsCard[], limit = 20): ArtistBoard[] {
  const byArtist = new Map<string, { name: string; plays: number[] }>();
  cards.forEach((c, who) => {
    for (const [name, plays] of c.artists) {
      const k = artistKey(name);
      let e = byArtist.get(k);
      if (!e) byArtist.set(k, (e = { name, plays: new Array(cards.length).fill(0) }));
      if (!e.plays[who]) e.plays[who] = plays;
    }
  });
  return [...byArtist.values()]
    .filter((e) => e.plays.filter((p) => p > 0).length >= 2)
    .map((e) => ({
      name: e.name,
      total: e.plays.reduce((s, p) => s + p, 0),
      ranking: e.plays
        .map((value, who) => ({ who, value }))
        .filter((r) => r.value > 0)
        .sort((x, y) => y.value - x.value || x.who - y.who),
    }))
    .sort((x, y) => y.total - x.total)
    .slice(0, limit);
}
