"use client";

import { currentHash } from "./hashState";

/** La recherche vit dans le fragment (/recherche/#q=…), comme les autres paramètres. */

export const SEARCH_PATH = "/recherche";

export function readSearchQuery(): string {
  return new URLSearchParams(currentHash().slice(1)).get("q") ?? "";
}

export function searchHref(q: string): string {
  return `${SEARCH_PATH}/#${new URLSearchParams({ q }).toString()}`;
}
