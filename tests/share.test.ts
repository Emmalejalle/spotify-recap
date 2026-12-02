import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { importFiles } from "@/lib/parse/pipeline";
import { buildCard, CardError, decodeCard, encodeCard, parseCard, parseCardJson, type StatsCard } from "@/lib/share/card";
import { artistBoards, compareCards, groupBoards } from "@/lib/share/compare";
import { buildIndex, type StatsIndex } from "@/lib/stats/derive";

const FILES = [
  "Streaming_History_Audio_2023-2024_0.json",
  "Streaming_History_Audio_2024_1.json",
  "Streaming_History_Video_2024.json",
];
let ix: StatsIndex;

beforeAll(async () => {
  const inputs = FILES.map((name) => ({ name, data: new Uint8Array(readFileSync(join(__dirname, "fixtures", name))) }));
  const { dataset } = await importFiles(inputs, "Europe/Paris");
  ix = buildIndex(dataset);
});

const opts = { name: "Camille", top: 100, habits: true, badges: true, countries: false };

/** Carte minimale écrite à la main pour les comparaisons. */
const card = (name: string, plays: number, artists: [string, number][], tracks: [string, string, string, number][] = []): StatsCard => ({
  v: 1,
  name,
  at: 0,
  from: "2020-01-01",
  to: "2024-12-31",
  totals: { ms: plays * 180_000, plays, artists: artists.length, tracks: tracks.length },
  years: [],
  artists: artists.map(([n, p]) => [n, p, p * 180]),
  tracks,
});

describe("carte de stats", () => {
  it("résume sans écoute individuelle, IP ni appareil", () => {
    const c = buildCard(ix, opts);
    expect(c).toMatchObject({ v: 1, name: "Camille", from: "2023-12-31", to: "2024-08-01" });
    expect(c.totals).toMatchObject({ plays: 5, artists: 2, tracks: 3 });
    expect(c.artists[0]).toEqual(["Nova Orchid", 3, 306]); // 180,5 + 30 + 95 s
    expect(c.tracks[0]).toEqual(["FAKE0000000000000000001", "Minuit Pile", "Les Lumières Bleues", 2]);
    // temps : tout (épisodes compris) ; écoutes : titres ≥ 30 s seulement
    expect(c.years).toEqual([[2023, 215, 1], [2024, 2918, 4]]);
    expect(c.hours).toHaveLength(24);
    expect(c.countries).toBeUndefined(); // désactivé par défaut
    const dump = JSON.stringify(c);
    expect(dump).not.toMatch(/iPhone|Mac|Windows|192\.0\.2|ip_addr|T\d\d:\d\d/);
  });

  it("n'inclut les pays que si on le demande", () => {
    const c = buildCard(ix, { ...opts, countries: true });
    expect(c.countries?.map(([code]) => code)).toEqual(["FR", "ES", "BE"]); // ES 95 s > BE 30 s
  });

  it("fait l'aller-retour par lien (compressé, base64url)", async () => {
    const c = buildCard(ix, opts);
    const code = await encodeCard(c);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeCard(code)).toEqual(c);
  });

  it("rejette les cartes invalides ou malveillantes", async () => {
    const good = buildCard(ix, opts);
    await expect(decodeCard("pas un code !")).rejects.toBeInstanceOf(CardError);
    await expect(decodeCard("AAAA")).rejects.toBeInstanceOf(CardError);
    expect(() => parseCardJson("{")).toThrow(CardError);
    expect(() => parseCard({ ...good, v: 99 })).toThrow(/Version/);
    expect(() => parseCard({ ...good, totals: { ...good.totals, plays: -1 } })).toThrow(CardError);
    expect(() => parseCard({ ...good, tracks: [["<script>", "x", "y", 1]] })).toThrow(/Identifiant/);
    expect(() => parseCard({ ...good, countries: [["France", 10]] })).toThrow(/pays/);
    expect(() => parseCard({ ...good, hours: [1, 2] })).toThrow(/Répartition/);
  });

  it("tronque les textes et listes trop longs, ignore les badges inconnus", () => {
    const good = buildCard(ix, opts);
    const p = parseCard({
      ...good,
      name: "x".repeat(500),
      artists: Array.from({ length: 2000 }, (_, i) => [`A${i}`, 1, 1]),
      badges: [["fidele", 1], ["inventé", 2]],
    });
    expect(p.name).toHaveLength(40);
    expect(p.artists).toHaveLength(500);
    expect(p.badges).toEqual([["fidele", 1]]);
  });
});

describe("comparaison", () => {
  const me = card("Moi", 100, [["Nova Orchid", 50], ["Les Lumières Bleues", 30], ["Solo", 20]], [
    ["ID1", "Orchidée", "Nova Orchid", 20],
    ["", "Minuit Pile", "Les Lumières Bleues", 10],
  ]);
  const them = card("Sam", 200, [["NOVA ORCHID", 40], ["Les Lumieres Bleues", 120], ["Autre", 40]], [
    ["ID1", "Orchidée (remaster)", "Nova Orchid", 5],
    ["", "minuit pile", "Les Lumières Bleues", 30],
  ]);

  it("trouve les artistes et titres communs (casse, accents, identifiant Spotify)", () => {
    const r = compareCards(me, them);
    expect(r.sharedArtists.map((a) => a.name)).toEqual(["Les Lumières Bleues", "Nova Orchid"]);
    expect(r.sharedArtists[1]).toEqual({ name: "Nova Orchid", mine: 50, theirs: 40 });
    expect(r.sharedTracks.map((t) => t.name)).toEqual(["Minuit Pile", "Orchidée"]);
    expect(r.discoveries).toEqual([{ name: "Autre", plays: 40 }]);
    expect(r.mineOnly).toEqual([{ name: "Solo", plays: 20 }]);
  });

  it("calcule une compatibilité entre 0 et 100", () => {
    expect(compareCards(me, me).compatibility).toBe(100);
    expect(compareCards(me, card("X", 10, [["Personne", 10]])).compatibility).toBe(0);
    const c = compareCards(me, them).compatibility;
    expect(c).toBeGreaterThan(0);
    expect(c).toBeLessThan(100);
  });

  it("ne recommande pas un artiste déjà écouté hors de ton top", () => {
    const r = compareCards(me, them, new Set(["nova orchid", "les lumieres bleues", "solo", "autre"]));
    expect(r.discoveries).toEqual([]);
  });

  it("classe le groupe et désigne le plus gros auditeur de chaque artiste", () => {
    const third = card("Lou", 50, [["Nova Orchid", 45], ["Solo", 5]]);
    const cards = [me, them, third];
    expect(groupBoards(cards)[0].ranking.map((r) => r.who)).toEqual([1, 0, 2]);
    const boards = artistBoards(cards);
    expect(boards.map((b) => b.name)).toEqual(["Les Lumières Bleues", "Nova Orchid", "Solo"]);
    expect(boards[1].ranking).toEqual([
      { who: 0, value: 50 },
      { who: 2, value: 45 },
      { who: 1, value: 40 },
    ]);
  });
});
