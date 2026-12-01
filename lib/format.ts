/** Helpers d'affichage (français). Les dates sont des secondes « heure murale », lues en UTC. */

export const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

const nfFr = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export const nf = (n: number): string => nfFr.format(Math.round(n));

/** Durée en ms → "1 234 h", "3 h 05", "12 min", "45 s". */
export function fmtDuration(ms: number): string {
  const sec = ms / 1000;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h >= 100) return `${nf(h)} h`;
  if (h) return `${h} h ${String(m).padStart(2, "0")}`;
  if (sec < 60) return `${Math.round(sec)} s`;
  return `${m} min`;
}

/** Secondes murales → "14 mars 2024". */
export function fmtDate(wallSec: number): string {
  const d = new Date(wallSec * 1000);
  return `${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
