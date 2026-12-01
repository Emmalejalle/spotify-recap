/** Helpers d'affichage (français). Les dates sont des secondes « heure murale », lues en UTC. */

import { DAY_SEC } from "@/lib/stats/derive";
import type { Period } from "@/lib/stats/range";

export const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
export const MOIS_COURT = [
  "janv.", "févr.", "mars", "avr.", "mai", "juin",
  "juil.", "août", "sept.", "oct.", "nov.", "déc.",
];
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const nfFr = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export const nf = (n: number): string => nfFr.format(Math.round(n));

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const plural = (n: number, one: string, many: string): string => `${nf(n)} ${n >= 2 ? many : one}`;

/** Durée en ms → "1 234 h", "3 h 05", "12 min", "45 s". */
export function fmtDuration(ms: number): string {
  const sec = ms / 1000;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h >= 100) return `${nf(h)} h`;
  if (h) return m === 60 ? `${h + 1} h 00` : `${h} h ${String(m).padStart(2, "0")}`;
  if (sec < 60) return `${Math.round(sec)} s`;
  return `${m} min`;
}

/** Durée en ms → "3:05". */
export function fmtClock(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Jour (depuis 1970) → "14 mars 2024" ou "jeudi 14 mars 2024". */
export function fmtDay(day: number, weekday = false): string {
  const d = new Date(day * DAY_SEC * 1000);
  const wd = weekday ? `${JOURS[(day + 3) % 7]} ` : "";
  return `${wd}${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Secondes murales → "14 mars 2024". */
export const fmtDate = (wallSec: number): string => fmtDay(Math.floor(wallSec / DAY_SEC));

/** Secondes murales → "21:05". */
export function fmtTime(wallSec: number): string {
  const d = new Date(wallSec * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** Jour → "2024-03-14" (pour les URL). */
export function dayToIso(day: number): string {
  return new Date(day * DAY_SEC * 1000).toISOString().slice(0, 10);
}

export function periodLabel(p: Period): string {
  if (!p.y) return "Depuis le début";
  return p.m ? `${capitalize(MOIS[p.m - 1])} ${p.y}` : String(p.y);
}

/** "en mars 2024", "en 2024", "depuis janvier 2016". */
export function periodPhrase(p: Period, since?: { y: number; m: number }): string {
  if (!p.y) return since ? `depuis ${MOIS[since.m - 1]} ${since.y}` : "depuis le début";
  return p.m ? `en ${MOIS[p.m - 1]} ${p.y}` : `en ${p.y}`;
}

export function percent(part: number, total: number): string {
  if (!total) return "–";
  return `${(part / total * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}
