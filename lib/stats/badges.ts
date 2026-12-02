import { DAY_SEC, memo, type StatsIndex } from "./derive";
import { isPlay, skipReasonId } from "./rules";

/**
 * Badges calculés sur tout l'historique, en un seul passage chronologique.
 * Les écoutes étant triées, on connaît le jour exact où chaque palier a été franchi.
 */

export type BadgeMetric =
  | "loyalYears" // années consécutives avec un même artiste
  | "dayStreak" // jours d'écoute consécutifs
  | "dayHours" // temps d'écoute en une journée (heures)
  | "yearDiscoveries" // nouveaux artistes sur une année civile
  | "monthDiscoveries" // nouveaux titres sur un mois
  | "trackLoop" // écoutes d'un même titre en une journée
  | "totalHours" // temps d'écoute cumulé (heures)
  | "totalPlays" // écoutes cumulées
  | "artistPlays" // écoutes d'un même artiste
  | "nightPlays" // écoutes entre 2 h et 5 h
  | "morningPlays" // écoutes entre 5 h et 7 h
  | "countries" // pays différents
  | "noSkipRun" // titres d'affilée sans « suivant »
  | "platforms"; // types d'appareils différents

export type BadgeCategory = "Fidélité" | "Régularité" | "Exploration" | "Intensité" | "Insolite";

export interface BadgeDef {
  id: string;
  name: string;
  category: BadgeCategory;
  metric: BadgeMetric;
  /** Seuils bronze, argent, or (croissants). */
  tiers: [number, number, number];
  /** Description d'un palier ; {n} est remplacé par le seuil. */
  goal: string;
  /** Nécessite l'export Extended (raisons, pays, appareils). */
  extendedOnly?: boolean;
}

export const BADGES: BadgeDef[] = [
  { id: "fidele", name: "Fidèle", category: "Fidélité", metric: "loyalYears", tiers: [3, 5, 10], goal: "Écouter un même artiste {n} années d’affilée" },
  { id: "fan", name: "Fan absolu", category: "Fidélité", metric: "artistPlays", tiers: [500, 2000, 5000], goal: "{n} écoutes d’un même artiste" },
  { id: "serie", name: "Sans pause", category: "Régularité", metric: "dayStreak", tiers: [30, 100, 365], goal: "Écouter de la musique {n} jours d’affilée" },
  { id: "centurion", name: "Centurion", category: "Régularité", metric: "totalPlays", tiers: [1000, 10000, 50000], goal: "{n} écoutes au total" },
  { id: "melomane", name: "Mélomane", category: "Régularité", metric: "totalHours", tiers: [100, 1000, 5000], goal: "{n} heures d’écoute au total" },
  { id: "explorateur", name: "Explorateur", category: "Exploration", metric: "yearDiscoveries", tiers: [100, 500, 1000], goal: "Découvrir {n} artistes sur une même année" },
  { id: "pepites", name: "Chercheur de pépites", category: "Exploration", metric: "monthDiscoveries", tiers: [20, 50, 100], goal: "Découvrir {n} titres en un mois" },
  { id: "globetrotteur", name: "Globe-trotteur", category: "Exploration", metric: "countries", tiers: [2, 5, 10], goal: "Écouter depuis {n} pays différents", extendedOnly: true },
  { id: "boucle", name: "En boucle", category: "Intensité", metric: "trackLoop", tiers: [10, 20, 50], goal: "Écouter un même titre {n} fois en une journée" },
  { id: "marathon", name: "Marathon", category: "Intensité", metric: "dayHours", tiers: [5, 8, 12], goal: "{n} heures d’écoute en une seule journée" },
  { id: "zeroskip", name: "Zéro skip", category: "Intensité", metric: "noSkipRun", tiers: [100, 500, 1000], goal: "{n} titres d’affilée sans appuyer sur « suivant »", extendedOnly: true },
  { id: "nuit", name: "Oiseau de nuit", category: "Insolite", metric: "nightPlays", tiers: [50, 200, 1000], goal: "{n} écoutes entre 2 h et 5 h du matin" },
  { id: "aube", name: "Lève-tôt", category: "Insolite", metric: "morningPlays", tiers: [50, 200, 1000], goal: "{n} écoutes entre 5 h et 7 h du matin" },
  { id: "multi", name: "Multi-écrans", category: "Insolite", metric: "platforms", tiers: [2, 4, 6], goal: "Écouter sur {n} types d’appareils", extendedOnly: true },
];

export const TIER_NAMES = ["Bronze", "Argent", "Or"] as const;

export interface BadgeResult {
  def: BadgeDef;
  /** Meilleure valeur atteinte. */
  value: number;
  /** Palier atteint : -1 (aucun), 0 bronze, 1 argent, 2 or. */
  tier: number;
  /** Jour (depuis 1970) où chaque palier a été franchi, ou null. */
  unlockedDays: (number | null)[];
  available: boolean;
}

/** Valeurs des métriques au fil de l'eau (meilleures valeurs). */
type Values = Record<BadgeMetric, number>;

export function computeBadges(ix: StatsIndex, defs: BadgeDef[] = BADGES): BadgeResult[] {
  const key = defs === BADGES ? "badges" : `badges:${defs.map((d) => `${d.id}${d.tiers}`).join()}`;
  return memo(ix, key, () => {
    const { ds, day, trackArtist, artistFirst, trackFirst, month, y0 } = ix;
    const { ms, item, ts } = ds;
    const extended = ds.mode === "extended";
    const skipId = skipReasonId(ds);

    const best: Values = {
      loyalYears: 0, dayStreak: 0, dayHours: 0, yearDiscoveries: 0, monthDiscoveries: 0, trackLoop: 0,
      totalHours: 0, totalPlays: 0, artistPlays: 0, nightPlays: 0, morningPlays: 0, countries: 0,
      noSkipRun: 0, platforms: 0,
    };
    const unlocked = defs.map(() => [null, null, null] as (number | null)[]);
    const byMetric = new Map<BadgeMetric, number[]>();
    defs.forEach((d, j) => byMetric.set(d.metric, [...(byMetric.get(d.metric) ?? []), j]));

    /** Met à jour la meilleure valeur d'une métrique et note les paliers franchis ce jour-là. */
    const bump = (metric: BadgeMetric, value: number, today: number) => {
      if (value <= best[metric]) return;
      best[metric] = value;
      for (const j of byMetric.get(metric) ?? []) {
        defs[j].tiers.forEach((t, k) => {
          if (value >= t && unlocked[j][k] === null) unlocked[j][k] = today;
        });
      }
    };

    const nArtists = ds.artists.length;
    const artistLastYear = new Int32Array(nArtists).fill(-10);
    const artistYearRun = new Uint16Array(nArtists);
    const artistPlays = new Uint32Array(nArtists);
    const yearDisc = new Map<number, number>();
    const monthDisc = new Map<number, number>();
    const countries = new Set<number>();
    const platforms = new Set<number>();

    let curDay = -2;
    let dayRun = 0;
    let dayMs = 0;
    let dayTracks = new Map<number, number>();
    let totalMs = 0;
    let totalPlays = 0;
    let night = 0;
    let morning = 0;
    let noSkip = 0;

    for (let i = 0; i < ix.n; i++) {
      const d = day[i];
      const dur = ms[i];
      if (d !== curDay) {
        dayRun = d === curDay + 1 ? dayRun + 1 : 1;
        curDay = d;
        dayMs = 0;
        dayTracks = new Map();
        bump("dayStreak", dayRun, d);
      }
      dayMs += dur;
      totalMs += dur;
      bump("dayHours", dayMs / 3_600_000, d);
      bump("totalHours", totalMs / 3_600_000, d);

      if (extended) {
        if (ds.country[i]) {
          countries.add(ds.country[i]);
          bump("countries", countries.size, d);
        }
        platforms.add(ds.platform[i]);
        bump("platforms", platforms.size, d);
      }

      const k = item[i];
      if (k < 0) continue; // podcasts : seulement le temps

      if (extended && skipId >= 0) {
        noSkip = ds.reasonEnd[i] === skipId ? 0 : noSkip + 1;
        bump("noSkipRun", noSkip, d);
      }
      if (!isPlay(dur)) continue;

      totalPlays++;
      bump("totalPlays", totalPlays, d);

      const loop = (dayTracks.get(k) ?? 0) + 1;
      dayTracks.set(k, loop);
      bump("trackLoop", loop, d);

      const a = trackArtist[k];
      artistPlays[a]++;
      bump("artistPlays", artistPlays[a], d);

      const y = y0 + Math.floor(month[i] / 12);
      if (artistLastYear[a] !== y) {
        artistYearRun[a] = artistLastYear[a] === y - 1 ? artistYearRun[a] + 1 : 1;
        artistLastYear[a] = y;
        bump("loyalYears", artistYearRun[a], d);
      }
      if (artistFirst[a] === i) {
        const c = (yearDisc.get(y) ?? 0) + 1;
        yearDisc.set(y, c);
        bump("yearDiscoveries", c, d);
      }
      if (trackFirst[k] === i) {
        const c = (monthDisc.get(month[i]) ?? 0) + 1;
        monthDisc.set(month[i], c);
        bump("monthDiscoveries", c, d);
      }

      const hour = Math.floor((ts[i] % DAY_SEC) / 3600);
      if (hour >= 2 && hour < 5) bump("nightPlays", ++night, d);
      else if (hour >= 5 && hour < 7) bump("morningPlays", ++morning, d);
    }

    return defs.map((def, j) => {
      const tier = unlocked[j].reduce<number>((t, u, k) => (u !== null ? k : t), -1);
      return {
        def,
        value: best[def.metric],
        tier,
        unlockedDays: unlocked[j],
        available: extended || !def.extendedOnly,
      };
    });
  });
}

/** Nombre total de paliers débloqués / disponibles. */
export function badgeScore(results: BadgeResult[]): { unlocked: number; total: number } {
  let unlocked = 0;
  let total = 0;
  for (const r of results) {
    if (!r.available) continue;
    total += 3;
    unlocked += r.tier + 1;
  }
  return { unlocked, total };
}
