"use client";

import { useSyncExternalStore } from "react";

/**
 * La recherche est stockée dans le fragment d'URL (/recherche#q=…) et non dans
 * la query string : le fragment n'est jamais envoyé au serveur, donc le texte
 * tapé (noms d'artistes, de titres) n'apparaît pas dans les logs de l'hébergeur.
 */

export const SEARCH_PATH = "/recherche";
const EVENT = "recap:search";

export function readSearchQuery(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.hash.slice(1)).get("q") ?? "";
}

export function searchHref(q: string): string {
  return `${SEARCH_PATH}#${new URLSearchParams({ q }).toString()}`;
}

/** Met à jour la recherche sans nouvelle entrée d'historique (frappe sur la page de recherche). */
export function replaceSearchQuery(q: string): void {
  window.history.replaceState(window.history.state, "", searchHref(q));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  const events = ["hashchange", "popstate", EVENT];
  events.forEach((e) => window.addEventListener(e, onChange));
  return () => events.forEach((e) => window.removeEventListener(e, onChange));
}

/** Requête de recherche courante (lue dans le fragment d'URL). */
export function useSearchQuery(): string {
  return useSyncExternalStore(subscribe, readSearchQuery, () => "");
}
