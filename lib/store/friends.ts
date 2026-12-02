"use client";

import { del, get, set } from "idb-keyval";
import { useCallback, useEffect, useState } from "react";
import { parseCard, type StatsCard } from "@/lib/share/card";

const FRIENDS_KEY = "spotify-recap:friends";
const PREFS_KEY = "spotify-recap:share-prefs";

export interface SharePrefs {
  name: string;
  habits: boolean;
  badges: boolean;
  countries: boolean;
}

export const DEFAULT_PREFS: SharePrefs = { name: "", habits: true, badges: true, countries: false };

/** Cartes d'amis enregistrées (revalidées au chargement : elles viennent de l'extérieur). */
export async function loadFriends(): Promise<StatsCard[]> {
  const raw = await get<unknown[]>(FRIENDS_KEY).catch(() => undefined);
  if (!Array.isArray(raw)) return [];
  const out: StatsCard[] = [];
  for (const c of raw) {
    try {
      out.push(parseCard(c));
    } catch {
      // carte d'une ancienne version ou abîmée : ignorée
    }
  }
  return out;
}

export async function saveFriends(cards: StatsCard[]): Promise<void> {
  await set(FRIENDS_KEY, cards);
}

export async function loadSharePrefs(): Promise<SharePrefs> {
  const p = await get<Partial<SharePrefs>>(PREFS_KEY).catch(() => undefined);
  return { ...DEFAULT_PREFS, ...(p ?? {}) };
}

export async function saveSharePrefs(p: SharePrefs): Promise<void> {
  await set(PREFS_KEY, p);
}

/** Efface amis et préférences de partage (appelé par « Supprimer mes données »). */
export async function clearShareData(): Promise<void> {
  await Promise.all([del(FRIENDS_KEY), del(PREFS_KEY)]);
}

const sameFriend = (a: StatsCard, b: StatsCard) => a.name.toLowerCase() === b.name.toLowerCase();

/** Liste d'amis : ajouter une carte remplace celle du même pseudo (mise à jour). */
export function useFriends() {
  const [friends, setFriends] = useState<StatsCard[] | null>(null);

  useEffect(() => {
    let alive = true;
    loadFriends().then((f) => alive && setFriends(f));
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback((next: StatsCard[]) => {
    setFriends(next);
    saveFriends(next).catch(() => {});
  }, []);

  const add = useCallback(
    (card: StatsCard) => update([...(friends ?? []).filter((f) => !sameFriend(f, card)), card]),
    [friends, update],
  );
  const remove = useCallback((name: string) => update((friends ?? []).filter((f) => f.name !== name)), [friends, update]);
  const has = useCallback((card: StatsCard) => (friends ?? []).some((f) => sameFriend(f, card)), [friends]);

  return { friends, add, remove, has };
}
