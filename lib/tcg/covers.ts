"use client";

import { get, set } from "idb-keyval";
import { useSyncExternalStore } from "react";
import { COVERS_KEY } from "./store";

/**
 * Vraies pochettes (Cover Art Archive), désactivées par défaut : les images viennent
 * d'archive.org, qui voit alors l'adresse IP et les albums affichés. Sinon, visuels générés.
 */

export const COVER_HOST = "coverartarchive.org";
export const coverUrl = (mbid: string) => `https://${COVER_HOST}/release-group/${mbid}/front-250`;

let enabled = false;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(l: () => void) {
  listeners.add(l);
  if (!loaded) {
    loaded = true;
    get(COVERS_KEY)
      .then((v) => {
        if (v === true && !enabled) {
          enabled = true;
          emit();
        }
      })
      .catch(() => {});
  }
  return () => listeners.delete(l);
}

export function setCovers(on: boolean): void {
  enabled = on;
  set(COVERS_KEY, on).catch(() => {});
  emit();
}

/** Remis à zéro par « Supprimer mes données ». */
export function resetCovers(): void {
  enabled = false;
  emit();
}

export const useCovers = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  );
