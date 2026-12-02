import { decodeJson, encodeJson } from "@/lib/share/codec";
import type { Rarity } from "./booster";
import type { Catalog } from "./catalog";
import { addCards, MAX_SENT_KEPT, removeCards, type GiftCard, type TcgState } from "./collection";

/**
 * Cadeaux et échanges de cartes par lien, sans serveur : le cadeau voyage dans le fragment
 * de l'URL (#g=…), jamais envoyé au site. La carte quitte ta collection dès que le lien est créé ;
 * une collection n'accepte un même lien qu'une fois.
 */

export const GIFT_MAX_CARDS = 5;
const MAX_GIFT_BYTES = 4_000;
const MBID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID_RE = /^[0-9a-f]{16}$/;

export interface Gift {
  id: string;
  /** Pseudo choisi par l'expéditeur (facultatif). */
  from: string;
  cards: GiftCard[];
  /** Album demandé en retour (échange), ou null pour un simple cadeau. */
  want: string | null;
  /** Identifiant du cadeau auquel celui-ci répond (retour d'échange). */
  reply: string | null;
}

export class GiftError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GiftError";
  }
}

export function newGiftId(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Valide un cadeau venant de l'extérieur. */
export function parseGift(raw: unknown): Gift {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || r.v !== 1) throw new GiftError("Ce lien n’est pas un cadeau valide.");
  if (typeof r.id !== "string" || !ID_RE.test(r.id)) throw new GiftError("Identifiant de cadeau invalide.");
  if (!Array.isArray(r.cards) || r.cards.length < 1 || r.cards.length > GIFT_MAX_CARDS) throw new GiftError("Liste de cartes invalide.");
  const seen = new Set<string>();
  const cards = r.cards.map((c): GiftCard => {
    if (!Array.isArray(c) || typeof c[0] !== "string" || !MBID_RE.test(c[0]) || ![0, 1, 2, 3].includes(c[1])) {
      throw new GiftError("Carte invalide.");
    }
    const key = `${c[0]}:${c[1]}`;
    if (seen.has(key)) throw new GiftError("Carte en double dans le cadeau.");
    seen.add(key);
    return [c[0], c[1] as Rarity];
  });
  const want = r.want ?? null;
  if (want !== null && (typeof want !== "string" || !MBID_RE.test(want))) throw new GiftError("Album demandé invalide.");
  const reply = r.reply ?? null;
  if (reply !== null && (typeof reply !== "string" || !ID_RE.test(reply))) throw new GiftError("Réponse invalide.");
  const from = typeof r.from === "string" ? r.from.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  return { id: r.id, from, cards, want, reply };
}

export const encodeGift = (g: Gift) => encodeJson({ v: 1, ...g });

export async function decodeGift(code: string): Promise<Gift> {
  let json: string;
  try {
    json = await decodeJson(code, MAX_GIFT_BYTES);
  } catch {
    throw new GiftError("Lien de cadeau invalide ou incomplet.");
  }
  try {
    return parseGift(JSON.parse(json));
  } catch (e) {
    if (e instanceof GiftError) throw e;
    throw new GiftError("Lien de cadeau illisible.");
  }
}

/** Retire les cartes offertes et garde une trace du lien. Null si une carte n'est plus possédée. */
export function recordSent(s: TcgState, gift: Gift, code: string, day: number): TcgState | null {
  const next = removeCards(s, gift.cards);
  if (!next) return null;
  return { ...next, sent: [...s.sent, { id: gift.id, day, cards: gift.cards, want: gift.want, code }].slice(-MAX_SENT_KEPT) };
}

export type ReceiveResult =
  | { ok: true; state: TcgState; cards: { card: GiftCard; isNew: boolean; fragments: number }[]; unknown: number }
  | { ok: false; reason: "already" | "own" };

/** Ajoute un cadeau reçu (cartes absentes de ce catalogue ignorées). */
export function receiveGift(s: TcgState, gift: Gift, catalog: Catalog): ReceiveResult {
  if (s.received.includes(gift.id)) return { ok: false, reason: "already" };
  if (s.sent.some((g) => g.id === gift.id)) return { ok: false, reason: "own" };
  const known = gift.cards.filter(([mbid]) => catalog.byMbid.has(mbid));
  const added = addCards(s, known);
  return {
    ok: true,
    state: { ...added.state, received: [...s.received, gift.id] },
    cards: known.map((card, k) => ({ card, ...added.results[k] })),
    unknown: gift.cards.length - known.length,
  };
}
