import { aggregate, distinctCount, ranked } from "@/lib/stats/aggregate";
import { BADGES, computeBadges } from "@/lib/stats/badges";
import { DAY_SEC, type StatsIndex } from "@/lib/stats/derive";
import { habits } from "@/lib/stats/habits";

/**
 * « Carte de stats » : un résumé de l'historique que la personne choisit de partager.
 * Jamais d'écoute individuelle, de date précise, d'IP ni d'appareil.
 * Une carte reçue vient d'une autre personne : elle est validée strictement (parseCard).
 */

export const CARD_VERSION = 1;

/** [nom de l'artiste, écoutes, temps en secondes] */
export type CardArtist = [string, number, number];
/** [identifiant Spotify du titre ou "", titre, artiste, écoutes] */
export type CardTrack = [string, string, string, number];
/** [code pays, part du temps en ‰] */
export type CardCountry = [string, number];

export interface StatsCard {
  v: typeof CARD_VERSION;
  name: string;
  /** Date de création (ms). */
  at: number;
  /** Première et dernière journée couvertes ("AAAA-MM-JJ"). */
  from: string;
  to: string;
  totals: { ms: number; plays: number; artists: number; tracks: number };
  /** [année, temps (s), écoutes] */
  years: [number, number, number][];
  artists: CardArtist[];
  tracks: CardTrack[];
  /** Part du temps par heure (24) et par jour de semaine (7, lundi d'abord), en ‰. */
  hours?: number[];
  weekdays?: number[];
  /** [id du badge, palier 0-2] */
  badges?: [string, number][];
  countries?: CardCountry[];
}

export interface CardOptions {
  name: string;
  /** Nombre d'artistes et de titres inclus. */
  top: number;
  habits: boolean;
  badges: boolean;
  countries: boolean;
}

export const LINK_TOP = 100;
export const FILE_TOP = 500;

const iso = (day: number) => new Date(day * DAY_SEC * 1000).toISOString().slice(0, 10);

/** Parts en ‰ (entiers), pour ne partager que des proportions. */
function permille(values: ArrayLike<number>): number[] {
  let total = 0;
  for (let i = 0; i < values.length; i++) total += values[i];
  return Array.from(values, (v) => (total ? Math.round((v / total) * 1000) : 0));
}

const trackId = (uri: string | null) => (uri?.startsWith("spotify:track:") ? uri.slice(14) : "");

export function buildCard(ix: StatsIndex, opts: CardOptions): StatsCard {
  const { ds } = ix;
  const A = aggregate(ix, 0, ix.n);
  const top = Math.max(1, Math.min(opts.top, FILE_TOP));

  const years: [number, number, number][] = ix.years.map((y) => {
    let plays = 0;
    const base = (y - ix.y0) * 12;
    for (let m = 0; m < 12; m++) plays += ix.monthPlays[base + m] ?? 0;
    return [y, Math.round((ix.yearMs.get(y) ?? 0) / 1000), plays];
  });

  const card: StatsCard = {
    v: CARD_VERSION,
    name: opts.name.trim().slice(0, 40) || "Anonyme",
    at: Date.now(),
    from: ix.n ? iso(ix.day[0]) : "",
    to: ix.n ? iso(ix.day[ix.n - 1]) : "",
    totals: {
      ms: A.totalMs,
      plays: A.plays,
      artists: distinctCount(A, "artist"),
      tracks: distinctCount(A, "track"),
    },
    years,
    artists: Array.from(ranked(ix, A, "artist", "plays").subarray(0, top), (a) => [
      ds.artists[a],
      A.artistPlays[a],
      Math.round(A.artistMs[a] / 1000),
    ]),
    tracks: Array.from(ranked(ix, A, "track", "plays").subarray(0, top), (k) => {
      const t = ds.tracks[k];
      return [trackId(t.uri), t.name, ds.artists[t.artist], A.trackPlays[k]];
    }),
  };

  if (opts.habits) {
    const h = habits(ix, { y: 0, m: 0 });
    card.hours = permille(h.hourMs);
    card.weekdays = permille(h.weekdayMs);
  }
  if (opts.badges) {
    card.badges = computeBadges(ix)
      .filter((r) => r.available && r.tier >= 0)
      .map((r) => [r.def.id, r.tier]);
  }
  if (opts.countries && ds.mode === "extended") {
    const h = habits(ix, { y: 0, m: 0 });
    const shares = permille(h.countryMs);
    card.countries = shares
      .map((p, c): CardCountry => [ds.countries[c], p])
      .filter(([code, p]) => code && p > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }
  return card;
}

/* ------------------------------------------------------------------ */
/* Validation d'une carte reçue (donnée non fiable).                   */
/* ------------------------------------------------------------------ */

export class CardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CardError";
  }
}

const MAX_STRING = 300;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown, max = Number.MAX_SAFE_INTEGER): number => {
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > max) throw new CardError("Nombre invalide.");
  return x;
};
const str = (x: unknown, max = MAX_STRING): string => {
  if (typeof x !== "string") throw new CardError("Texte invalide.");
  return x.slice(0, max);
};
const arr = (x: unknown, max: number): unknown[] => {
  if (!Array.isArray(x)) throw new CardError("Liste invalide.");
  return x.slice(0, max);
};
const dateStr = (x: unknown): string => {
  const s = str(x, 10);
  if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new CardError("Date invalide.");
  return s;
};
const shares = (x: unknown, len: number): number[] | undefined => {
  if (x === undefined) return undefined;
  const a = arr(x, len).map((v) => num(v, 1000));
  if (a.length !== len) throw new CardError("Répartition invalide.");
  return a;
};

/** Valide et normalise une carte venant de l'extérieur. Lève CardError si elle est invalide. */
export function parseCard(raw: unknown): StatsCard {
  if (!isObj(raw)) throw new CardError("Ce n’est pas une carte Recap.");
  if (raw.v !== CARD_VERSION) throw new CardError("Version de carte non prise en charge.");
  const totals = isObj(raw.totals) ? raw.totals : null;
  if (!totals) throw new CardError("Carte incomplète.");
  const knownBadges = new Set(BADGES.map((b) => b.id));

  return {
    v: CARD_VERSION,
    name: str(raw.name, 40).trim() || "Anonyme",
    at: num(raw.at),
    from: dateStr(raw.from),
    to: dateStr(raw.to),
    totals: {
      ms: num(totals.ms),
      plays: num(totals.plays),
      artists: num(totals.artists),
      tracks: num(totals.tracks),
    },
    years: arr(raw.years, 100).map((y) => {
      const t = arr(y, 3);
      return [num(t[0], 9999), num(t[1]), num(t[2])] as [number, number, number];
    }),
    artists: arr(raw.artists, FILE_TOP).map((a) => {
      const t = arr(a, 3);
      return [str(t[0]), num(t[1]), num(t[2])] as CardArtist;
    }),
    tracks: arr(raw.tracks, FILE_TOP).map((x) => {
      const t = arr(x, 4);
      const id = str(t[0], 40);
      if (id && !/^[A-Za-z0-9]+$/.test(id)) throw new CardError("Identifiant de titre invalide.");
      return [id, str(t[1]), str(t[2]), num(t[3])] as CardTrack;
    }),
    hours: shares(raw.hours, 24),
    weekdays: shares(raw.weekdays, 7),
    badges:
      raw.badges === undefined
        ? undefined
        : arr(raw.badges, 100)
            .map((b) => {
              const t = arr(b, 2);
              return [str(t[0], 40), num(t[1], 2)] as [string, number];
            })
            .filter(([id]) => knownBadges.has(id)),
    countries:
      raw.countries === undefined
        ? undefined
        : arr(raw.countries, 20).map((c) => {
            const t = arr(c, 2);
            const code = str(t[0], 2);
            if (!/^[A-Z]{2}$/.test(code)) throw new CardError("Code pays invalide.");
            return [code, num(t[1], 1000)] as CardCountry;
          }),
  };
}

/* ------------------------------------------------------------------ */
/* Encodage : JSON compressé (deflate) en base64url, pour un lien.      */
/* ------------------------------------------------------------------ */

const MAX_DECODED_BYTES = 2_000_000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new CardError("Lien de carte invalide.");
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, limit = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new CardError("Carte trop volumineuse.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

export async function encodeCard(card: StatsCard): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(card));
  return toBase64Url(await pipe(json, new CompressionStream("deflate-raw")));
}

export async function decodeCard(code: string): Promise<StatsCard> {
  let json: string;
  try {
    const bytes = await pipe(fromBase64Url(code), new DecompressionStream("deflate-raw"), MAX_DECODED_BYTES);
    json = new TextDecoder().decode(bytes);
  } catch (e) {
    if (e instanceof CardError) throw e;
    throw new CardError("Lien de carte invalide ou incomplet.");
  }
  return parseCardJson(json);
}

export function parseCardJson(json: string): StatsCard {
  if (json.length > MAX_DECODED_BYTES) throw new CardError("Carte trop volumineuse.");
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new CardError("Fichier de carte illisible.");
  }
  return parseCard(raw);
}
