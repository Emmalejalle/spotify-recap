import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { importFiles } from "@/lib/parse/pipeline";
import type { Dataset } from "@/lib/parse/types";
import { aggregate, distinctCount, ranked } from "@/lib/stats/aggregate";
import { buildIndex, type StatsIndex } from "@/lib/stats/derive";
import { daysInPeriod, lowerBound, normalizePeriod, rangeOf } from "@/lib/stats/range";
import { discoveries, lastTrackStream, recap } from "@/lib/stats/recap";
import { albumsOf, entityStats, isValidId, rankOf, streamsInRange, tracksOf } from "@/lib/stats/entity";
import { dayDetail, filterHistory, normalizeText, parseIsoDay } from "@/lib/stats/history";
import { argmax, habits, weekday } from "@/lib/stats/habits";
import { countryName, reasonEndLabel } from "@/lib/labels";
import { yearsOverview } from "@/lib/stats/years";
import { globalSearch } from "@/lib/stats/search";
import { BADGES, badgeScore, computeBadges, type BadgeDef } from "@/lib/stats/badges";
import { MIN_PLAY_MS, isPlay, isSkipped, skipReasonId } from "@/lib/stats/rules";

const FILES = [
  "Streaming_History_Audio_2023-2024_0.json",
  "Streaming_History_Audio_2024_1.json",
  "Streaming_History_Video_2024.json",
];

let ds: Dataset;
let ix: StatsIndex;

beforeAll(async () => {
  const inputs = FILES.map((name) => ({ name, data: new Uint8Array(readFileSync(join(__dirname, "fixtures", name))) }));
  ({ dataset: ds } = await importFiles(inputs, "Europe/Paris"));
  ix = buildIndex(ds);
});

/*
 * Rappel du jeu fictif (heure de Paris), 8 streams triés :
 * 0  2023-12-31 23:59  Minuit Pile   215 s  trackdone
 * 1  2024-01-01 01:03  Aube           12 s  fwdbtn
 * 2  2024-03-31 01:30  Orchidée      180 s
 * 3  2024-03-31 03:30  Orchidée       30 s  (pile 30 s → compte)
 * 4  2024-04-02 10:15  épisode 12  1800 s
 * 5  2024-05-05 12:00  épisode 13   600 s  (vidéo)
 * 6  2024-07-14 22:00  Minuit Pile   200 s
 * 7  2024-08-01 14:00  Serre Chaude   95 s  fwdbtn
 */

describe("règles de calcul", () => {
  it("une écoute = au moins 30 s", () => {
    expect(MIN_PLAY_MS).toBe(30_000);
    expect(isPlay(29_999)).toBe(false);
    expect(isPlay(30_000)).toBe(true);
  });

  it("passé = reason_end fwdbtn", () => {
    const skip = skipReasonId(ds);
    expect(Array.from(ds.ts, (_, i) => isSkipped(ds, i, skip))).toEqual([
      false, true, false, false, false, false, false, true,
    ]);
  });
});

describe("index et périodes", () => {
  it("dérive années et mois", () => {
    expect(ix.years).toEqual([2023, 2024]);
    expect([...ix.monthsByYear.get(2024)!].sort((a, b) => a - b)).toEqual([1, 3, 4, 5, 7, 8]);
    expect(ix.yearMs.get(2023)).toBe(215_000);
  });

  it("trouve les plages par dichotomie", () => {
    expect(lowerBound([1, 3, 3, 5], 3)).toBe(1);
    expect(lowerBound([1, 3, 3, 5], 6)).toBe(4);
    expect(rangeOf(ix, { y: 0, m: 0 })).toEqual([0, 8]);
    expect(rangeOf(ix, { y: 2023, m: 0 })).toEqual([0, 1]);
    expect(rangeOf(ix, { y: 2024, m: 0 })).toEqual([1, 8]);
    expect(rangeOf(ix, { y: 2024, m: 3 })).toEqual([2, 4]);
    expect(rangeOf(ix, { y: 2024, m: 2 })).toEqual([2, 2]);
  });

  it("compte les jours de la période bornés aux données", () => {
    expect(daysInPeriod(ix, { y: 2023, m: 0 })).toBe(1); // seulement le 31/12
    expect(daysInPeriod(ix, { y: 2024, m: 3 })).toBe(31);
    expect(daysInPeriod(ix, { y: 2024, m: 8 })).toBe(1); // les données s'arrêtent le 1er août
  });

  it("ignore une période absente des données", () => {
    expect(normalizePeriod(ix, { y: 1999, m: 4 })).toEqual({ y: 0, m: 0 });
    expect(normalizePeriod(ix, { y: 2024, m: 13 })).toEqual({ y: 2024, m: 0 });
  });
});

describe("agrégation", () => {
  it("compte écoutes (≥ 30 s) et temps (tout)", () => {
    const A = aggregate(ix, 0, ix.n);
    expect(A.streams).toBe(8);
    expect(A.plays).toBe(5); // Aube (12 s) ne compte pas ; épisodes à part
    expect(A.totalMs).toBe(215_000 + 12_000 + 180_500 + 30_000 + 1_800_000 + 600_000 + 200_000 + 95_000);
    expect(A.podcastMs).toBe(2_400_000);
    expect(A.trackPlays[0]).toBe(2); // Minuit Pile
    expect(A.trackPlays[1]).toBe(0); // Aube
    expect(A.trackMs[1]).toBe(12_000);
    expect(distinctCount(A, "track")).toBe(3);
    expect(distinctCount(A, "artist")).toBe(2);
  });

  it("est mémoïsée", () => {
    expect(aggregate(ix, 0, ix.n)).toBe(aggregate(ix, 0, ix.n));
  });

  it("classe par écoutes ou par temps", () => {
    const A = aggregate(ix, 0, ix.n);
    // écoutes : Minuit Pile 2, Orchidée 2 (départagés par le temps : 415 s vs 210,5 s), Serre Chaude 1, Aube 0 (mais 12 s)
    expect(Array.from(ranked(ix, A, "track", "plays"))).toEqual([0, 2, 3]);
    expect(Array.from(ranked(ix, A, "track", "time"))).toEqual([0, 2, 3, 1]);
    expect(Array.from(ranked(ix, A, "artist", "plays"))).toEqual([1, 0]); // Nova Orchid 3, Lumières Bleues 2
  });
});

describe("récap", () => {
  it("calcule jours actifs, jour record et titre en boucle", () => {
    const r = recap(ix, { y: 2024, m: 3 });
    expect(r.activeDays).toBe(1);
    expect(r.bestDay?.ms).toBe(210_500);
    expect(r.loop).toMatchObject({ track: 2, plays: 2 });
  });

  it("compte les découvertes de la période", () => {
    const r = recap(ix, { y: 2024, m: 0 });
    expect(r.newTracks).toBe(2); // Orchidée, Serre Chaude (Aube n'a jamais été écoutée ≥ 30 s)
    expect(r.newArtists).toBe(1); // Nova Orchid
    expect(Array.from(discoveries(ix, r.A, "track", "plays"))).toEqual([2, 3]);
    expect(recap(ix, { y: 0, m: 0 }).newTracks).toBe(3);
  });

  it("trouve la dernière écoute musicale de la période", () => {
    expect(lastTrackStream(ix, 0, ix.n)).toBe(7);
    expect(lastTrackStream(ix, 4, 6)).toBe(-1); // que des épisodes
  });
});

describe("pages détail", () => {
  it("calcule les stats d'un titre sur tout l'historique", () => {
    const es = entityStats(ix, "track", 2); // Orchidée
    expect(es.plays).toBe(2);
    expect(es.streams).toBe(2);
    expect(es.totalMs).toBe(210_500);
    expect(es.first).toBe(2);
    expect(es.last).toBe(3);
    expect(es.bestDay).toMatchObject({ plays: 2 });
    expect(Array.from(es.streamIdx)).toEqual([2, 3]);
    expect(es.monthPlays[ix.month[2]]).toBe(2);
  });

  it("calcule les stats d'un artiste (titres, passés, premier titre)", () => {
    const es = entityStats(ix, "artist", 0); // Les Lumières Bleues
    expect(es.streams).toBe(3); // Minuit Pile ×2 + Aube
    expect(es.plays).toBe(2);
    expect(es.skips).toBe(1); // Aube passé
    expect(es.distinctTracks).toBe(1); // Aube jamais ≥ 30 s
    expect(es.first).toBe(0);
    expect(es.last).toBe(6);
  });

  it("filtre les streams sur une période et classe les titres d'un artiste / album", () => {
    const es = entityStats(ix, "artist", 0);
    const [lo, hi] = rangeOf(ix, { y: 2024, m: 0 });
    expect(Array.from(streamsInRange(es, lo, hi))).toEqual([1, 6]);
    const A = aggregate(ix, 0, ix.n);
    expect(Array.from(tracksOf(ix, A, "artist", 1, "plays"))).toEqual([2, 3]);
    expect(Array.from(tracksOf(ix, A, "album", 1, "plays"))).toEqual([2, 3]); // album « Serre Chaude »
    expect(Array.from(albumsOf(ix, A, 1, "plays"))).toEqual([1]);
    expect(rankOf(ix, A, "artist", 1, "plays")).toBe(1);
    expect(rankOf(ix, A, "track", 1, "plays")).toBe(0); // Aube : aucune écoute ≥ 30 s
  });

  it("valide les identifiants", () => {
    expect(isValidId(ix, "track", 3)).toBe(true);
    expect(isValidId(ix, "track", 4)).toBe(false);
    expect(isValidId(ix, "artist", NaN)).toBe(false);
    expect(isValidId(ix, "album", -1)).toBe(false);
  });
});

describe("historique et page jour", () => {
  const none = { q: "", playsOnly: false, skippedOnly: false };

  it("normalise le texte (casse, accents)", () => {
    expect(normalizeText("  Les LUMIÈRES   bleues ")).toBe("les lumieres bleues");
  });

  it("liste du plus récent au plus ancien et filtre", () => {
    expect(Array.from(filterHistory(ix, 0, ix.n, none))).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, playsOnly: true }))).toEqual([7, 6, 5, 4, 3, 2, 0]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, skippedOnly: true }))).toEqual([7, 1]);
    // texte : titre, artiste ou album, sans accents ; podcasts compris
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, q: "lumieres" }))).toEqual([6, 1, 0]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, q: "SERRE" }))).toEqual([7, 3, 2]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, q: "imaginaire" }))).toEqual([5, 4]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, q: "bleues minuit" }))).toEqual([6, 0]);
    expect(Array.from(filterHistory(ix, 0, ix.n, { ...none, q: "minuit", skippedOnly: true }))).toEqual([]);
    // période
    const [lo, hi] = rangeOf(ix, { y: 2024, m: 3 });
    expect(Array.from(filterHistory(ix, lo, hi, none))).toEqual([3, 2]);
  });

  it("parse les dates d'URL", () => {
    expect(parseIsoDay("2024-03-31")).toBe(Date.UTC(2024, 2, 31) / 86_400_000);
    expect(parseIsoDay("2024-02-31")).toBeNull();
    expect(parseIsoDay("hier")).toBeNull();
    expect(parseIsoDay(null)).toBeNull();
  });

  it("détaille une journée : heures, artistes, jours voisins", () => {
    const r = dayDetail(ix, parseIsoDay("2024-03-31")!);
    expect([r.lo, r.hi]).toEqual([2, 4]);
    expect(r.hourMs[1]).toBe(180_500); // 01:30 (avant le changement d'heure)
    expect(r.hourMs[3]).toBe(30_000); // 03:30 (après)
    expect(Array.from(r.artists)).toEqual([1]);
    expect(r.prevDay).toBe(parseIsoDay("2024-01-01"));
    expect(r.nextDay).toBe(parseIsoDay("2024-04-02"));
    const empty = dayDetail(ix, parseIsoDay("2024-02-10")!);
    expect(empty.hi - empty.lo).toBe(0);
    expect(dayDetail(ix, parseIsoDay("2023-12-31")!).prevDay).toBeNull();
    expect(dayDetail(ix, parseIsoDay("2024-08-01")!).nextDay).toBeNull();
  });
});

describe("habitudes", () => {
  it("calcule créneaux, jours actifs et série", () => {
    const h = habits(ix, { y: 0, m: 0 });
    expect(h.streams).toBe(8);
    expect(h.activeDays).toBe(7); // 8 streams, deux le 31/03/2024
    // 31/12/2023 puis 01/01/2024 : seule série de 2 jours consécutifs
    expect(h.streak).toEqual({ length: 2, start: parseIsoDay("2023-12-31")! });
    expect(h.hourMs[23]).toBe(215_000);
    expect(weekday(parseIsoDay("2024-03-31")!)).toBe(6); // dimanche
    // dimanches : 31/12/2023, 31/03/2024 (×2), 05/05/2024 (épisode), 14/07/2024
    expect(h.weekdayMs[6]).toBe(215_000 + 180_500 + 30_000 + 600_000 + 200_000);
    let sum = 0;
    for (const v of h.grid) sum += v;
    expect(sum).toBe(h.totalMs);
  });

  it("calcule les taux sur les lancements de titres (hors podcasts)", () => {
    const h = habits(ix, { y: 0, m: 0 });
    expect(h.music).toBe(6);
    expect(h.podcastMs).toBe(2_400_000);
    expect(h.skipped).toBe(2);
    expect(h.completed).toBe(3);
    expect(h.shuffle).toBe(2);
    expect(h.offline).toBe(1);
    expect(h.incognito).toBe(1);
    // moyenne des écoutes de titres ≥ 30 s : Minuit ×2, Orchidée ×2, Serre Chaude
    expect(h.avgPlayMs).toBeCloseTo((215_000 + 180_500 + 30_000 + 200_000 + 95_000) / 5);
  });

  it("répartit appareils et pays", () => {
    const h = habits(ix, { y: 0, m: 0 });
    expect(h.platformMs[ds.platforms.indexOf("Web")]).toBe(200_000);
    expect(h.countryMs[ds.countries.indexOf("BE")]).toBe(30_000);
    expect(argmax([0, 3, 5, 5])).toBe(2);
    expect(argmax([0, 0])).toBe(-1);
  });

  it("traduit pays et raisons", () => {
    expect(countryName("FR")).toBe("France");
    expect(countryName("")).toBe("Inconnu");
    expect(reasonEndLabel("fwdbtn")).toBe("Passé (bouton suivant)");
    expect(reasonEndLabel("nouvelle-raison")).toBe("nouvelle-raison");
  });
});

describe("années", () => {
  it("résume chaque année", () => {
    const { years } = yearsOverview(ix);
    expect(years.map((y) => y.year)).toEqual([2023, 2024]);
    const [y23, y24] = years;
    expect(y23).toMatchObject({ plays: 1, totalMs: 215_000, distinctTracks: 1, newTracks: 1, topTrack: { id: 0, plays: 1 } });
    expect(y23.partialFrom).toBe(parseIsoDay("2023-12-31")); // les données commencent le 31/12
    expect(y24.plays).toBe(4); // Orchidée ×2, Minuit Pile, Serre Chaude (Aube < 30 s)
    expect(y24.topArtist).toEqual({ id: 1, plays: 3 }); // Nova Orchid
    expect(y24.topTrack).toEqual({ id: 2, plays: 2 }); // Orchidée
    expect(y24.topAlbum).toEqual({ id: 1, plays: 3 }); // Serre Chaude
    expect(y24.newTracks).toBe(2);
    expect(y24.partialTo).toBe(parseIsoDay("2024-08-01"));
  });

  it("donne le n°1 de chaque mois, du plus récent au plus ancien", () => {
    const { months } = yearsOverview(ix);
    expect(months.map((m) => `${m.year}-${m.month}`)).toEqual([
      "2024-8", "2024-7", "2024-5", "2024-4", "2024-3", "2024-1", "2023-12",
    ]);
    expect(months[4]).toMatchObject({ plays: 2, topTrack: { id: 2, plays: 2 }, topArtist: { id: 1, plays: 2 } });
    expect(months[2]).toMatchObject({ plays: 0, topTrack: null }); // mai : seulement un épisode
  });

  it("n'affiche comme fidèles que les artistes assez écoutés", () => {
    expect(yearsOverview(ix).loyal).toEqual([]); // moins de 20 écoutes chacun dans le jeu fictif
  });

  it("classe les fidèles par nombre d'années, puis par écoutes", () => {
    const loyal = yearsOverview(ix, 1).loyal;
    // Les Lumières Bleues : 2023 et 2024 ; Nova Orchid : 2024 seulement (mais 3 écoutes)
    expect(loyal).toEqual([
      { artist: 0, present: [true, true], yearsCount: 2, plays: 2 },
      { artist: 1, present: [false, true], yearsCount: 1, plays: 3 },
    ]);
  });
});

describe("recherche globale", () => {
  it("cherche artistes, titres et albums sans tenir compte des accents", () => {
    // « Aube » n'a jamais été écoutée 30 s mais doit être trouvée (classée après)
    expect(globalSearch(ix, "lumieres")).toEqual({ artists: [0], tracks: [0, 1], albums: [0] });
    // classés par écoutes depuis le début : Orchidée (2) avant Serre Chaude (1)
    expect(globalSearch(ix, "NOVA")).toEqual({ artists: [1], tracks: [2, 3], albums: [1] });
    expect(globalSearch(ix, "orchidée").tracks).toEqual([2]);
    // plusieurs mots, dans n'importe quel ordre, répartis entre titre et artiste
    expect(globalSearch(ix, "orchidee nova").tracks).toEqual([2]);
    expect(globalSearch(ix, "orchid nova").tracks).toEqual([2, 3]); // « Nova Orchid » couvre les deux
    expect(globalSearch(ix, "nova minuit").tracks).toEqual([]);
    expect(globalSearch(ix, "   ")).toEqual({ artists: [], tracks: [], albums: [] });
    expect(globalSearch(ix, "introuvable")).toEqual({ artists: [], tracks: [], albums: [] });
  });
});

describe("badges", () => {
  const def = (id: string, metric: BadgeDef["metric"], tiers: [number, number, number], extendedOnly = false): BadgeDef => ({
    id, name: id, category: "Insolite", metric, tiers, goal: "{n}", extendedOnly,
  });
  const day = (iso: string) => parseIsoDay(iso)!;
  const run = (...defs: BadgeDef[]) => Object.fromEntries(computeBadges(ix, defs).map((r) => [r.def.id, r]));

  it("date chaque palier au jour où il est franchi", () => {
    const r = run(
      def("serie", "dayStreak", [1, 2, 3]),
      def("fidele", "loyalYears", [1, 2, 3]),
      def("boucle", "trackLoop", [1, 2, 3]),
      def("centurion", "totalPlays", [1, 5, 6]),
    );
    // 31/12/2023 puis 01/01/2024 : 2 jours d'affilée
    expect(r.serie).toMatchObject({ value: 2, tier: 1, unlockedDays: [day("2023-12-31"), day("2024-01-01"), null] });
    // Les Lumières Bleues : 2023 puis 2024 (Aube < 30 s ne compte pas, c'est Minuit Pile le 14/07)
    expect(r.fidele).toMatchObject({ value: 2, tier: 1, unlockedDays: [day("2023-12-31"), day("2024-07-14"), null] });
    // Orchidée 2 fois le 31/03/2024
    expect(r.boucle.unlockedDays).toEqual([day("2023-12-31"), day("2024-03-31"), null]);
    // 5e écoute ≥ 30 s le 01/08/2024
    expect(r.centurion).toMatchObject({ value: 5, tier: 1, unlockedDays: [day("2023-12-31"), day("2024-08-01"), null] });
  });

  it("compte les écoutes nocturnes, pays, appareils et séries sans skip", () => {
    const r = run(
      def("nuit", "nightPlays", [1, 2, 3]),
      def("pays", "countries", [2, 3, 4], true),
      def("multi", "platforms", [2, 4, 6], true),
      def("zeroskip", "noSkipRun", [1, 3, 4], true),
    );
    expect(r.nuit).toMatchObject({ value: 1, tier: 0, unlockedDays: [day("2024-03-31"), null, null] }); // 03:30
    expect(r.pays).toMatchObject({ value: 3, tier: 1, unlockedDays: [day("2024-03-31"), day("2024-08-01"), null] }); // FR, BE, ES
    expect(r.multi).toMatchObject({ value: 6, tier: 2, unlockedDays: [day("2024-03-31"), day("2024-04-02"), day("2024-08-01")] });
    expect(r.zeroskip).toMatchObject({ value: 3, tier: 1 }); // Orchidée, Orchidée, Minuit Pile
  });

  it("donne un score et a des définitions par défaut cohérentes", () => {
    const results = computeBadges(ix);
    expect(results).toHaveLength(BADGES.length);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    for (const b of BADGES) expect(b.tiers[0] < b.tiers[1] && b.tiers[1] < b.tiers[2]).toBe(true);
    const score = badgeScore(results);
    expect(score.total).toBe(BADGES.length * 3);
    expect(score.unlocked).toBe(results.reduce((s, r) => s + r.tier + 1, 0));
  });
});
