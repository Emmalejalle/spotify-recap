"use client";

import { get, set } from "idb-keyval";
import { useCallback, useEffect, useMemo, useState } from "react";
import { badgeScore, computeBadges } from "@/lib/stats/badges";
import { memo } from "@/lib/stats/derive";
import { useData } from "@/lib/store/DataProvider";
import { buildTables, type Rarity } from "./booster";
import { loadCatalog, type Catalog } from "./catalog";
import {
  availableBoosters, canClaimDaily, claimDaily, craft, newState, openNext, parseState, type OpenedCard, type TcgState,
} from "./collection";
import { computeTaste } from "./match";
import { TCG_KEY as KEY } from "./store";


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

  const reset = useCallback(() => save(newState(randomSeed())), [save]);

  return {
    ready: Boolean(catalog && state && taste && tables),
    error,
    catalog,
    state,
    taste,
    badgeTiers,
    available: state ? availableBoosters(state, badgeTiers) : 0,
    dailyAvailable: state ? canClaimDaily(state, localToday()) : false,
    open,
    claim,
    craftCard,
    reset,
  };
}
