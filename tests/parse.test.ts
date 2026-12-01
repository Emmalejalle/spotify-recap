import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { classifyFile } from "@/lib/parse/detect";
import { DatasetBuilder } from "@/lib/parse/normalize";
import { importFiles, type InputFile } from "@/lib/parse/pipeline";
import { PLATFORM_GROUPS, platformGroup } from "@/lib/parse/platform";
import { createLocalizer, parseUtc } from "@/lib/parse/time";
import { FLAG, ImportError, type Dataset } from "@/lib/parse/types";

const FIX = join(__dirname, "fixtures");
const TZ = "Europe/Paris";
const fixture = (name: string): InputFile => ({ name, data: new Uint8Array(readFileSync(join(FIX, name))) });

const EXTENDED = [
  "Streaming_History_Audio_2023-2024_0.json",
  "Streaming_History_Audio_2024_1.json",
  "Streaming_History_Video_2024.json",
];
const BASIC = ["StreamingHistory_music_0.json", "StreamingHistory_podcast_0.json"];

/** Secondes murales → "AAAA-MM-JJ HH:MM:SS". */
const wall = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 19).replace("T", " ");

async function buildZip(names: string[], extra: Record<string, string> = {}): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const n of names) zip.file(`Spotify Extended Streaming History/${n}`, readFileSync(join(FIX, n)));
  for (const [path, content] of Object.entries(extra)) zip.file(path, content);
  return zip.generateAsync({ type: "uint8array" });
}

describe("detect", () => {
  it("classe les fichiers par nom", () => {
    expect(classifyFile("x/Streaming_History_Audio_2024_3.json")).toEqual({ kind: "extended", video: false });
    expect(classifyFile("Streaming_History_Video_2020-2024.json")).toEqual({ kind: "extended", video: true });
    expect(classifyFile("MyData/endsong_0.json").kind).toBe("extended");
    expect(classifyFile("MyData/StreamingHistory_music_0.json").kind).toBe("basic");
    expect(classifyFile("MyData/StreamingHistory0.json").kind).toBe("basic");
    expect(classifyFile("ReadMeFirst_ExtendedStreamingHistory.pdf").kind).toBe("ignored");
    expect(classifyFile("MyData/Userdata.json").kind).toBe("ignored");
    expect(classifyFile("__MACOSX/x/._Streaming_History_Audio_2024.json").kind).toBe("ignored");
  });
});

describe("time", () => {
  it("parse les deux formats de date en UTC", () => {
    expect(parseUtc("2024-03-14T21:05:33Z")).toBe(Date.UTC(2024, 2, 14, 21, 5, 33));
    expect(parseUtc("2024-03-14 21:05")).toBe(Date.UTC(2024, 2, 14, 21, 5, 0));
    expect(parseUtc("n'importe quoi")).toBeNaN();
    expect(parseUtc(42)).toBeNaN();
  });

  it("convertit dans le fuseau demandé, changement d'heure compris", () => {
    const loc = createLocalizer(TZ);
    expect(wall(loc(Date.UTC(2024, 0, 15, 12, 0, 0)))).toBe("2024-01-15 13:00:00"); // hiver +1
    expect(wall(loc(Date.UTC(2024, 6, 15, 12, 0, 0)))).toBe("2024-07-15 14:00:00"); // été +2
    expect(wall(loc(Date.UTC(2024, 2, 31, 0, 30, 0)))).toBe("2024-03-31 01:30:00"); // juste avant
    expect(wall(loc(Date.UTC(2024, 2, 31, 1, 30, 0)))).toBe("2024-03-31 03:30:00"); // juste après
    expect(wall(createLocalizer("America/New_York")(Date.UTC(2024, 0, 1, 3, 0, 0)))).toBe("2023-12-31 22:00:00");
  });
});

describe("platform", () => {
  const g = (raw: string | null) => PLATFORM_GROUPS[platformGroup(raw)];
  it("regroupe les plateformes", () => {
    expect(g("iOS 17.1 (iPhone15,2)")).toBe("iPhone");
    expect(g("ios")).toBe("iPhone");
    expect(g("OS X 14.2.1 [arm 2]")).toBe("Mac");
    expect(g("osx")).toBe("Mac");
    expect(g("Windows 10 (10.0.19045; x64; AppX)")).toBe("Windows");
    expect(g("Android OS 14 API 34 (Fictif, FX-1)")).toBe("Android");
    expect(g("web_player windows 10;chrome 120.0.0.0;desktop")).toBe("Web");
    expect(g("web_player linux;firefox")).toBe("Web");
    expect(g("webOS TV 6.0")).toBe("TV");
    expect(g("Partner sonos_fictif")).toBe("Enceinte");
    expect(g("Partner amazon_salmon Amazon;Echo Dot")).toBe("Enceinte");
    expect(g("Partner google_cast_tv fictif")).toBe("TV");
    expect(g("Partner android_tv Fictif")).toBe("TV");
    expect(g("iOS 16 (iPad13,1)")).toBe("Autre");
    expect(g("linux")).toBe("Autre");
    expect(g(null)).toBe("Autre");
  });
});

describe("import Extended", () => {
  let ds: Dataset;
  let summary: Awaited<ReturnType<typeof importFiles>>["summary"];

  it("importe les JSON déposés directement", async () => {
    ({ dataset: ds, summary } = await importFiles(EXTENDED.map(fixture), TZ));
    expect(ds.mode).toBe("extended");
    expect(ds.tz).toBe(TZ);
  });

  it("ne conserve jamais l'adresse IP ni le nom d'utilisateur", () => {
    const dump = JSON.stringify(ds, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v as Uint8Array) : v));
    expect(dump).not.toMatch(/203\.0\.113|198\.51\.100|192\.0\.2/);
    expect(dump).not.toContain("ip_addr");
    expect(dump).not.toContain("fictif");
  });

  it("trie, dédoublonne et ignore livres audio et entrées invalides", () => {
    expect(ds.ts.length).toBe(8);
    expect(summary.duplicates).toBe(1);
    expect(summary.skippedRecords).toBe(2); // livre audio + date invalide
    for (let i = 1; i < ds.ts.length; i++) expect(ds.ts[i]).toBeGreaterThanOrEqual(ds.ts[i - 1]);
    expect(wall(ds.ts[0])).toBe("2023-12-31 23:59:30"); // 22:59:30Z + 1 h (heure d'hiver)
    expect(wall(ds.ts[2])).toBe("2024-03-31 01:30:00");
    expect(wall(ds.ts[3])).toBe("2024-03-31 03:30:00");
  });

  it("construit des tables dédoublonnées", () => {
    expect(ds.artists).toEqual(["Les Lumières Bleues", "Nova Orchid"]);
    expect(ds.tracks.map((t) => t.name)).toEqual(["Minuit Pile", "Aube", "Orchidée", "Serre Chaude"]);
    expect(ds.albums.map((a) => a.name)).toEqual(["Nuits Blanches", "Serre Chaude"]);
    expect(ds.tracks[0].uri).toBe("spotify:track:FAKE0000000000000000001");
    expect(ds.shows).toEqual(["Le Podcast Imaginaire"]);
    expect(ds.episodes).toHaveLength(2);
  });

  it("encode titres et épisodes dans item", () => {
    const items = Array.from(ds.item);
    expect(items.filter((k) => k >= 0)).toHaveLength(6);
    expect(items.filter((k) => k < 0).map((k) => ds.episodes[-1 - k].name)).toEqual([
      "Épisode 12 : le silence",
      "Épisode 13 : en vidéo",
    ]);
  });

  it("garde plateforme, pays, raisons et flags", () => {
    const p = (i: number) => ds.platforms[ds.platform[i]];
    expect([0, 2, 3, 4, 6, 7].map(p)).toEqual(["iPhone", "Mac", "Windows", "Android", "Web", "TV"]);
    expect(ds.countries[ds.country[0]]).toBe("FR");
    expect(ds.countries[ds.country[3]]).toBe("BE");
    expect(ds.country[6]).toBe(0); // "ZZ" = inconnu
    expect(ds.reasons[ds.reasonEnd[1]]).toBe("fwdbtn");
    expect(ds.reasons[ds.reasonStart[7]]).toBe("appload");
    expect(ds.flags[1] & FLAG.SHUFFLE).toBeTruthy();
    expect(ds.flags[1] & FLAG.SKIPPED).toBeTruthy();
    expect(ds.flags[2] & FLAG.OFFLINE).toBeTruthy();
    expect(ds.flags[3] & FLAG.INCOGNITO).toBeTruthy();
    expect(ds.flags[5] & FLAG.VIDEO).toBeTruthy();
    expect(ds.flags[0]).toBe(0);
  });

  it("ignore l'export basique quand l'Extended est présent", async () => {
    const { dataset } = await importFiles([...EXTENDED, ...BASIC].map(fixture), TZ);
    expect(dataset.mode).toBe("extended");
    expect(dataset.ts.length).toBe(8);
  });
});

describe("import zip", () => {
  it("lit le zip, ignore PDF et autres fichiers, et rapporte la progression", async () => {
    const data = await buildZip(EXTENDED, {
      "Spotify Extended Streaming History/ReadMeFirst_ExtendedStreamingHistory.pdf": "%PDF fictif",
      "__MACOSX/Spotify Extended Streaming History/._Streaming_History_Audio_2024_1.json": "garbage",
    });
    const ratios: number[] = [];
    const { dataset, summary } = await importFiles([{ name: "my_spotify_data.zip", data }], TZ, (p) =>
      ratios.push(p.ratio),
    );
    expect(dataset.ts.length).toBe(8);
    expect(summary.files).toBe(3);
    expect(summary.ignoredFiles).toBe(2);
    expect(ratios.at(-1)).toBe(1);
    for (let i = 1; i < ratios.length; i++) expect(ratios[i]).toBeGreaterThanOrEqual(ratios[i - 1]);
  });

  it("donne des erreurs claires", async () => {
    await expect(importFiles([{ name: "x.zip", data: new Uint8Array([1, 2, 3]) }], TZ)).rejects.toThrow(
      /corrompu/,
    );
    const emptyZip = await buildZip([], { "Userdata.json": "{}" });
    await expect(importFiles([{ name: "my_spotify_data.zip", data: emptyZip }], TZ)).rejects.toThrow(
      /ne contient pas d'historique/,
    );
    await expect(importFiles([{ name: "photo.png", data: new Uint8Array(4) }], TZ)).rejects.toThrow(
      /Format non pris en charge/,
    );
    const broken: InputFile = { name: "Streaming_History_Audio_2024.json", data: new TextEncoder().encode("[{") };
    await expect(importFiles([broken], TZ)).rejects.toThrow(/JSON valide/);
    const wrong: InputFile = { name: "Streaming_History_Audio_2024.json", data: new TextEncoder().encode('[{"a":1}]') };
    await expect(importFiles([wrong], TZ)).rejects.toBeInstanceOf(ImportError);
  });
});

describe("import basique (Account data)", () => {
  it("fonctionne en mode dégradé, musique et podcasts", async () => {
    const { dataset: ds } = await importFiles(BASIC.map(fixture), TZ);
    expect(ds.mode).toBe("basic");
    expect(ds.ts.length).toBe(4);
    expect(wall(ds.ts[0])).toBe("2024-06-01 23:05:00");
    expect(ds.tracks.map((t) => t.name)).toEqual(["Orchidée", "Serre Chaude", "Minuit Pile"]);
    expect(ds.tracks.every((t) => t.uri === null)).toBe(true);
    expect(ds.albums[0].name).toBe("");
    expect(ds.episodes[0].name).toBe("Épisode 12 : le silence");
    expect(ds.item[3]).toBe(-1);
    expect(ds.reasonEnd.every((r) => r === 0)).toBe(true);
  });

  it("refuse un tableau sans écoute", () => {
    const b = new DatasetBuilder(TZ);
    b.addFile("Streaming_History_Audio_2024.json", [], false);
    expect(() => b.build()).toThrow(/Aucune écoute/);
  });
});
