import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { importFiles } from "@/lib/parse/pipeline";
import type { Dataset } from "@/lib/parse/types";
import { aggregate, distinctCount, ranked } from "@/lib/stats/aggregate";
import { buildIndex, type StatsIndex } from "@/lib/stats/derive";
import { daysInPeriod, lowerBound, normalizePeriod, rangeOf } from "@/lib/stats/range";
import { discoveries, lastTrackStream, recap } from "@/lib/stats/recap";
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
