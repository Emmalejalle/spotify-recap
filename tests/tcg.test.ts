import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { importFiles } from "@/lib/parse/pipeline";
import { buildIndex, type StatsIndex } from "@/lib/stats/derive";
import { parseIsoDay } from "@/lib/stats/history";
import { BOOSTER_SIZE, buildTables, LAST_SLOT_ODDS, openBooster, pick, RARITY_ODDS, rng, weightedTable } from "@/lib/tcg/booster";
import { parseCatalog, type Catalog } from "@/lib/tcg/catalog";
import {
  availableBoosters, bestRarity, claimDaily, collectionStats, craft, CRAFT_COST, newState, openNext, parseState,
} from "@/lib/tcg/collection";
import { albumKey, computeTaste } from "@/lib/tcg/match";

const FILES = ["Streaming_History_Audio_2023-2024_0.json", "Streaming_History_Audio_2024_1.json"];
let ix: StatsIndex;
let catalog: Catalog;

const mbid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

beforeAll(async () => {
  const inputs = FILES.map((name) => ({ name, data: new Uint8Array(readFileSync(join(__dirname, "fixtures", name))) }));
  ix = buildIndex((await importFiles(inputs, "Europe/Paris")).dataset);
  catalog = parseCatalog({
    v: 1,
    generatedAt: "2026-12-01",
    albums: [
      [mbid(1), "Album Célèbre", "Groupe Connu", 1997, 1_000_000, "#d2dee6"],
      [mbid(2), "Nuits Blanches (Deluxe Edition)", "Les Lumières Bleues", 2020, 5000, "#112233"],
      [mbid(3), "Serre Chaude", "NOVA ORCHID", 2021, 3000, ""],
      [mbid(4), "Autre Album", "Nova Orchid", 2019, 800, "pas une couleur"],
      ["pas-un-mbid", "Rejeté", "X", 2000, 1, ""],
      [mbid(5), "", "Sans titre", 2000, 1, ""],
    ],
  });
});

describe("catalogue", () => {
  it("valide les lignes et ignore les entrées malformées", () => {
    expect(catalog.albums.map((a) => a.title)).toEqual(["Album Célèbre", "Nuits Blanches (Deluxe Edition)", "Serre Chaude", "Autre Album"]);
    expect(catalog.albums[3].color).toBe("");
    expect(catalog.byMbid.get(mbid(3))?.i).toBe(2);
    expect(() => parseCatalog({ v: 2, albums: [] })).toThrow();
  });
});

describe("correspondance avec l'historique", () => {
  it("normalise les titres d'albums", () => {
    expect(albumKey("OK Computer (Collector's Edition) [Remastered]")).toBe("ok computer");
    expect(albumKey("Nuits Blanches - Deluxe Version")).toBe("nuits blanches");
    expect(albumKey("Live at Wembley")).toBe("live at wembley"); // « live » hors parenthèses : gardé
  });

  it("reconnaît tes albums (Vécu) et pondère les albums de tes artistes", () => {
    const taste = computeTaste(ix, catalog);
    expect([...taste.lived.keys()].sort()).toEqual([1, 2]);
    expect(taste.lived.get(1)).toMatchObject({ plays: 2, tracks: 1, firstDay: parseIsoDay("2023-12-31") }); // Minuit Pile ×2
    expect(taste.lived.get(2)).toMatchObject({ plays: 3, tracks: 2 }); // Orchidée ×2 + Serre Chaude
    // « Autre Album » n'est pas dans ton historique, mais son artiste oui : il compte pour toi.
    expect(taste.forYou.get(3)).toBe(3);
    expect(taste.forYou.has(0)).toBe(false);
  });
});

describe("boosters", () => {
  it("tire de façon pondérée et reproductible", () => {
    const t = weightedTable([[10, 1], [20, 0], [30, 3]]);
    expect([...t.ids]).toEqual([10, 30]); // poids nul ignoré
    expect(pick(t, 0)).toBe(10);
    expect(pick(t, 0.24)).toBe(10);
    expect(pick(t, 0.26)).toBe(30);
    expect(pick(weightedTable([]), 0.5)).toBe(-1);
    const a = rng(42);
    const b = rng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("a des probabilités qui somment à 100 %", () => {
    const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
    expect(sum(RARITY_ODDS)).toBe(100);
    expect(sum(LAST_SLOT_ODDS)).toBe(100);
  });

  it("ouvre 5 cartes sans doublon, « pour toi » d'abord, dernière au moins rare", () => {
    const tables = buildTables(catalog, computeTaste(ix, catalog));
    for (let seed = 1; seed <= 200; seed++) {
      const pulls = openBooster(tables, seed);
      expect(pulls).toHaveLength(BOOSTER_SIZE);
      // 4 albums dans le catalogue : 4 différents, le 5e est forcément un doublon
      expect(new Set(pulls.map((p) => p.album)).size).toBe(4);
      expect(pulls[0].forYou && pulls[1].forYou).toBe(true);
      expect([1, 2, 3]).toContain(pulls[0].album); // albums de tes artistes
      expect(pulls[BOOSTER_SIZE - 1].rarity).toBeGreaterThanOrEqual(1);
    }
    expect(openBooster(tables, 7)).toEqual(openBooster(tables, 7));
  });

  it("sans historique reconnu, tout vient de la découverte", () => {
    const pulls = openBooster(buildTables(catalog, null), 3);
    expect(pulls.every((p) => !p.forYou)).toBe(true);
  });
});

describe("collection", () => {
  it("compte les boosters gagnés et le booster quotidien", () => {
    let s = newState(123);
    expect(availableBoosters(s, 10)).toBe(15); // 5 de bienvenue + 10 paliers de badges
    s = claimDaily(s, 100);
    expect(availableBoosters(s, 10)).toBe(16);
    expect(claimDaily(s, 100)).toBe(s); // une fois par jour
    expect(claimDaily(s, 101).dailyClaims).toBe(2);
  });

  it("ouvre, transforme les doublons en fragments et fabrique", () => {
    const tables = buildTables(catalog, null);
    let s = newState(1);
    let news = 0;
    let dupFragments = 0;
    for (let n = 0; n < 5; n++) {
      const r = openNext(s, catalog, tables, 0)!;
      s = r.state;
      news += r.cards.filter((c) => c.isNew).length;
      dupFragments += r.cards.reduce((sum, c) => sum + c.fragments, 0);
    }
    expect(openNext(s, catalog, tables, 0)).toBeNull(); // plus de booster
    expect(s.opened).toBe(5);
    expect(collectionStats(s).cards).toBe(news);
    expect(s.fragments).toBe(dupFragments);
    expect(news + 0).toBeLessThanOrEqual(16); // 4 albums × 4 raretés

    const rich = { ...newState(2), fragments: CRAFT_COST[3] };
    const crafted = craft(rich, mbid(1), 3)!;
    expect(bestRarity(crafted, mbid(1))).toBe(3);
    expect(crafted.fragments).toBe(0);
    expect(craft(crafted, mbid(1), 3)).toBeNull(); // déjà possédée
    expect(craft(newState(3), mbid(1), 0)).toBeNull(); // pas assez de fragments
  });

  it("valide un état relu depuis le stockage", () => {
    expect(parseState(null, 9)).toEqual(newState(9));
    const s = parseState({ v: 1, seed: 5, opened: 2.7, owned: { a: 3, b: 99, c: "x" }, fragments: -4 }, 9);
    expect(s).toMatchObject({ seed: 5, opened: 2, owned: { a: 3 }, fragments: 0, lastDaily: -1 });
  });
});

describe("visuels génératifs", () => {
  it("donne toujours la même image pour un même album, et des images variées", async () => {
    const { albumArt } = await import("@/lib/tcg/art");
    expect(albumArt(mbid(1), "#d2dee6")).toEqual(albumArt(mbid(1), "#d2dee6"));
    const kinds = new Set(Array.from({ length: 60 }, (_, n) => albumArt(mbid(n), "").shapes[0]?.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
    const art = albumArt(mbid(7), "pas une couleur");
    for (const c of [art.from, art.to]) expect(c).toMatch(/^hsl\(\d+ \d+% \d+%\)$/);
    expect(art.shapes.length).toBeGreaterThan(0);
  });
});
