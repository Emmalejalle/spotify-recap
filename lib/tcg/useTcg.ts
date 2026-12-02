"use client";

import { get, set } from "idb-keyval";
import { useCallback, useEffect, useMemo, useState } from "react";
import { badgeScore, computeBadges } from "@/lib/stats/badges";
import { memo } from "@/lib/stats/derive";
import { useData } from "@/lib/store/DataProvider";
import { buildTables, type Rarity } from "./booster";
import { loadCatalog, type Catalog } from "./catalog";
import {
  availableBoosters, canClaimDaily, claimDaily, claimSeries, craft, lowestRarity, newState, openNext, parseState,
  type GiftCard, type OpenedCard, type TcgState,
} from "./collection";
import { encodeGift, newGiftId, receiveGift, recordSent, type Gift, type ReceiveResult } from "./gift";
import { computeTaste } from "./match";
import { buildSeries, seriesProgress, type Series } from "./series";
import { TCG_KEY as KEY } from "./store";

/** Lien complet d'un cadeau (le contenu reste dans le fragment, jamais envoyé au serveur). */
export const giftUrl = (code: string) => `${window.location.origin}/tcg/echange/#g=${code}`;

/** Jour local (depuis 1970) : le booster quotidien suit le calendrier de la personne. */
export function localToday(): number {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}

export function useTcg() {
  const { index: ix } = useData();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<TcgState | null>(null);

  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((c) => alive && setCatalog(c))
      .catch((e: Error) => alive && setError(e.message));
    get(KEY)
      .catch(() => null)
      .then((raw) => alive && setState(parseState(raw, randomSeed())));
    return () => {
      alive = false;
    };
  }, []);

  const taste = useMemo(
    () => (ix && catalog ? memo(ix, `tcg-taste:${catalog.generatedAt}:${catalog.albums.length}`, () => computeTaste(ix, catalog)) : null),
    [ix, catalog],
  );
  const tables = useMemo(() => (catalog ? buildTables(catalog, taste) : null), [catalog, taste]);
  const series = useMemo(() => (catalog && taste ? buildSeries(catalog, taste) : null), [catalog, taste]);
  const badgeTiers = useMemo(() => (ix ? badgeScore(computeBadges(ix)).unlocked : 0), [ix]);

  const save = useCallback((s: TcgState) => {
    setState(s);
    set(KEY, s).catch(() => {});
  }, []);

  const open = useCallback((): OpenedCard[] | null => {
    if (!state || !catalog || !tables) return null;
    const r = openNext(state, catalog, tables, badgeTiers);
    if (!r) return null;
    save(r.state);
    return r.cards;
  }, [state, catalog, tables, badgeTiers, save]);

  const claim = useCallback(() => {
    if (state) save(claimDaily(state, localToday()));
  }, [state, save]);

  const craftCard = useCallback(
    (mbid: string, rarity: Rarity) => {
      if (!state) return false;
      const next = craft(state, mbid, rarity);
      if (next) save(next);
      return next !== null;
    },
    [state, save],
  );

  const claimSet = useCallback(
    (sr: Series) => {
      if (!state || !catalog) return;
      const next = claimSeries(state, sr.id, sr.reward, seriesProgress(sr, state, catalog).complete);
      if (next) save(next);
    },
    [state, catalog, save],
  );

  /** Crée un cadeau : les cartes quittent la collection, renvoie le lien à partager. */
  const sendGift = useCallback(
    async (cards: GiftCard[], want: string | null, from: string, reply: string | null = null, base = state) => {
      if (!base || !cards.length) return null;
      const gift: Gift = { id: newGiftId(), from: from.trim().slice(0, 40), cards, want, reply };
      const code = await encodeGift(gift);
      const next = recordSent(base, gift, code, localToday());
      if (!next) return null;
      save(next);
      return { gift, code, state: next };
    },
    [state, save],
  );

  /** Accepte un cadeau ; pour un échange, cède en retour la rareté la plus basse de l'album demandé. */
  const receive = useCallback(
    async (gift: Gift, giveBack: boolean, from: string): Promise<{ result: ReceiveResult; replyCode: string | null }> => {
      if (!state || !catalog) return { result: { ok: false, reason: "already" }, replyCode: null };
      const result = receiveGift(state, gift, catalog);
      if (!result.ok) return { result, replyCode: null };
      save(result.state);
      if (giveBack && gift.want) {
        const r = lowestRarity(result.state, gift.want);
        if (r >= 0) {
          const sent = await sendGift([[gift.want, r as Rarity]], null, from, gift.id, result.state);
          return { result: sent ? { ...result, state: sent.state } : result, replyCode: sent?.code ?? null };
        }
      }
      return { result, replyCode: null };
    },
    [state, catalog, save, sendGift],
  );

  const reset = useCallback(() => save(newState(randomSeed())), [save]);

  return {
    ready: Boolean(catalog && state && taste && tables && series),
    error,
    catalog,
    state,
    taste,
    series,
    badgeTiers,
    available: state ? availableBoosters(state, badgeTiers) : 0,
    dailyAvailable: state ? canClaimDaily(state, localToday()) : false,
    open,
    claim,
    craftCard,
    claimSet,
    sendGift,
    receive,
    reset,
  };
}
