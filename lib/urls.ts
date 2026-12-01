/**
 * Construction des URL internes. Les paramètres (période, tri, identifiants, jour, recherche)
 * vont dans le fragment (#…), jamais dans la query string : le navigateur n'envoie pas
 * le fragment au serveur, seul le chemin de la page lui parvient.
 */

import type { Period } from "@/lib/stats/range";

export type Params = Record<string, string | number | undefined | null>;

/** "/top/titres" → "/top/titres/" (export statique avec trailingSlash). */
export const withSlash = (path: string): string => (path === "/" || path.endsWith("/") ? path : `${path}/`);

export function setPeriod(sp: URLSearchParams, p: Period): void {
  sp.delete("y");
  sp.delete("m");
  if (p.y) sp.set("y", String(p.y));
  if (p.y && p.m) sp.set("m", String(p.m));
}

/** Chemin + paramètres dans le fragment : seul le chemin est envoyé au serveur. */
export function hrefWith(path: string, sp: URLSearchParams): string {
  const h = sp.toString();
  return h ? `${withSlash(path)}#${h}` : withSlash(path);
}

/** URL interne portant la période (y, m) et des paramètres en plus, dans le fragment. */
export function buildHref(path: string, period: Period, extra: Params = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  setPeriod(sp, period);
  return hrefWith(path, sp);
}

export function parsePeriod(sp: Pick<URLSearchParams, "get"> | null): Period {
  const y = Number(sp?.get("y")) || 0;
  const m = y ? Number(sp?.get("m")) || 0 : 0;
  return { y, m };
}
