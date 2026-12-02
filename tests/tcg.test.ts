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

describe("séries", () => {
  it("forme discographies, décennies et ta bande-son, et récompense une seule fois", async () => {
    const { buildSeries, seriesProgress } = await import("@/lib/tcg/series");
    const { claimSeries } = await import("@/lib/tcg/collection");
    // Catalogue synthétique : 3 albums d'un artiste, 25 albums des années 90.
    const big = parseCatalog({
      v: 1,
      generatedAt: "t",
      albums: Array.from({ length: 28 }, (_, n) => [mbid(100 + n), `Album ${n}`, n < 3 ? "Trio" : `Solo ${n}`, n < 3 ? 2010 + n : 1990 + (n % 10), 1000 - n, ""]),
    });
    const series = buildSeries(big, null);
    const trio = series.find((s) => s.id === "artiste:trio")!;
    expect(trio.albums).toHaveLength(3);
    expect(trio.reward).toBe(1);
    const nineties = series.find((s) => s.id === "decennie:1990")!;
    expect(nineties.title).toBe("Incontournables des années 90");
    expect(nineties.albums).toHaveLength(25);
    expect(series.some((s) => s.kind === "lived")).toBe(false); // sans historique

    let s = newState(1);
    s = { ...s, owned: { [mbid(100)]: 1, [mbid(101)]: 4 } };
    expect(seriesProgress(trio, s, big)).toMatchObject({ owned: 2, complete: false });
    expect(claimSeries(s, trio.id, trio.reward, false)).toBeNull();
    s = { ...s, owned: { ...s.owned, [mbid(102)]: 8 } };
    const p = seriesProgress(trio, s, big);
    expect(p.complete).toBe(true);
    const claimed = claimSeries(s, trio.id, trio.reward, p.complete)!;
    expect(availableBoosters(claimed, 0)).toBe(availableBoosters(s, 0) + 1);
    expect(claimSeries(claimed, trio.id, trio.reward, true)).toBeNull(); // une seule fois
    expect(seriesProgress(trio, claimed, big).claimed).toBe(true);
  });

  it("forme ta bande-son à partir des albums reconnus, les plus écoutés d'abord", async () => {
    const { buildSeries } = await import("@/lib/tcg/series");
    const lived = (i: number, plays: number) => [i, { catalog: i, plays, ms: 0, tracks: 1, firstDay: -1 }] as const;
    const few = { lived: new Map([lived(0, 5), lived(1, 9)]), forYou: new Map() };
    expect(buildSeries(catalog, few).some((s) => s.kind === "lived")).toBe(false); // moins de 3 albums
    const taste = { lived: new Map([lived(0, 5), lived(1, 9), lived(3, 7)]), forYou: new Map() };
    const series = buildSeries(catalog, taste).find((s) => s.kind === "lived")!;
    expect(series.albums).toEqual([1, 3, 0]);
    expect(series.reward).toBe(3);
  });
});

describe("cadeaux et échanges", () => {
  it("encode, décode et valide un cadeau", async () => {
    const { decodeGift, encodeGift, GiftError, parseGift } = await import("@/lib/tcg/gift");
    const gift = { id: "0123456789abcdef", from: "  Alex  ", cards: [[mbid(1), 2]] as [string, 0 | 1 | 2 | 3][], want: mbid(3), reply: null };
    const back = await decodeGift(await encodeGift(gift));
    expect(back).toEqual({ ...gift, from: "Alex" });
    expect(() => parseGift({ v: 1, id: "x", cards: [[mbid(1), 0]] })).toThrow(GiftError);
    expect(() => parseGift({ v: 1, id: "0123456789abcdef", cards: [] })).toThrow(GiftError);
    expect(() => parseGift({ v: 1, id: "0123456789abcdef", cards: [[mbid(1), 7]] })).toThrow(GiftError);
    expect(() => parseGift({ v: 1, id: "0123456789abcdef", cards: [[mbid(1), 0], [mbid(1), 0]] })).toThrow(GiftError);
    expect(() => parseGift({ v: 1, id: "0123456789abcdef", cards: Array.from({ length: 6 }, (_, n) => [mbid(n), 0]) })).toThrow(GiftError);
    await expect(decodeGift("pas un lien !")).rejects.toThrow(GiftError);
    await expect(decodeGift("AAAA")).rejects.toThrow(GiftError);
  });

  it("retire les cartes à l'envoi, les ajoute à la réception une seule fois", async () => {
    const { receiveGift, recordSent } = await import("@/lib/tcg/gift");
    const { lowestRarity } = await import("@/lib/tcg/collection");
    const alice = { ...newState(1), owned: { [mbid(1)]: 0b0101, [mbid(2)]: 1 } };
    const gift = { id: "00000000000000aa", from: "Alice", cards: [[mbid(1), 2], [mbid(2), 0]] as [string, 0 | 1 | 2 | 3][], want: mbid(3), reply: null };

    expect(recordSent(alice, { ...gift, cards: [[mbid(1), 1]] }, "code", 10)).toBeNull(); // rareté non possédée
    const sent = recordSent(alice, gift, "code", 10)!;
    expect(sent.owned).toEqual({ [mbid(1)]: 1 });
    expect(sent.sent).toHaveLength(1);
    expect(receiveGift(sent, gift, catalog)).toEqual({ ok: false, reason: "own" });

    const bob = { ...newState(2), owned: { [mbid(2)]: 1, [mbid(3)]: 0b0110 } };
    const r = receiveGift(bob, gift, catalog);
    if (!r.ok) throw new Error("refusé");
    expect(r.cards.map((c) => c.isNew)).toEqual([true, false]);
    expect(r.state.fragments).toBe(2); // doublon commun
    expect(bestRarity(r.state, mbid(1))).toBe(2);
    expect(receiveGift(r.state, gift, catalog)).toEqual({ ok: false, reason: "already" });
    expect(lowestRarity(r.state, mbid(3))).toBe(1); // l'échange cède la rareté la plus basse

    const foreign = { ...gift, id: "00000000000000bb", cards: [[mbid(999), 0]] as [string, 0 | 1 | 2 | 3][] };
    const f = receiveGift(bob, foreign, catalog);
    expect(f.ok && f.unknown).toBe(1);
  });

  it("garde séries et cadeaux dans l'état relu", () => {
    const s = parseState(
      { v: 1, seed: 1, owned: {}, bonus: 3, sets: ["a", 4], received: ["x"], sent: [{ id: "i", day: 1, cards: [[mbid(1), 0]], want: null, code: "c" }, { id: 2 }] },
      9,
    );
    expect(s).toMatchObject({ bonus: 3, sets: ["a"], received: ["x"] });
    expect(s.sent).toHaveLength(1);
  });
});

describe("version Vécu", () => {
  it("ne sort que pour tes albums, et seulement de temps en temps", async () => {
    const { VECU_ODDS } = await import("@/lib/tcg/booster");
    const lived = (i: number) => [i, { catalog: i, plays: 10, ms: 0, tracks: 1, firstDay: -1 }] as const;
    const taste = { lived: new Map([lived(0), lived(2)]), forYou: new Map([[0, 50], [2, 20]]) };
    const tables = buildTables(catalog, taste);
    let livedPulls = 0;
    let vecu = 0;
    for (let n = 0; n < 2000; n++) {
      for (const p of openBooster(tables, n)) {
        if (p.vecu) expect([0, 2]).toContain(p.album);
        if (p.album === 0 || p.album === 2) livedPulls++;
        if (p.vecu) vecu++;
      }
    }
    const rate = (vecu / livedPulls) * 100;
    expect(rate).toBeGreaterThan(VECU_ODDS - 3);
    expect(rate).toBeLessThan(VECU_ODDS + 3);
  });

  it("compte la première version Vécu comme nouvelle, et la perd avec la dernière carte de l'album", async () => {
    const { hasVecu, removeCards, VECU_BIT } = await import("@/lib/tcg/collection");
    const s = { ...newState(1), owned: { [mbid(1)]: 0b0011 | VECU_BIT } };
    expect(hasVecu(s, mbid(1))).toBe(true);
    expect(collectionStats(s)).toEqual({ albums: 1, cards: 2 });
    const one = removeCards(s, [[mbid(1), 0]])!;
    expect(hasVecu(one, mbid(1))).toBe(true);
    expect(removeCards(one, [[mbid(1), 1]])!.owned).toEqual({});
    expect(parseState({ v: 1, seed: 1, owned: { a: VECU_BIT | 4, b: VECU_BIT } }, 9).owned).toEqual({ a: VECU_BIT | 4 });
  });
});
