import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importFiles } from "@/lib/parse/pipeline";
import { MIN_PLAY_MS, isPlay, isSkipped, skipReasonId } from "@/lib/stats/rules";

describe("règles de calcul", () => {
  it("une écoute = au moins 30 s", () => {
    expect(MIN_PLAY_MS).toBe(30_000);
    expect(isPlay(29_999)).toBe(false);
    expect(isPlay(30_000)).toBe(true);
  });

  it("passé = reason_end fwdbtn (pas le champ skipped)", async () => {
    const name = "Streaming_History_Audio_2023-2024_0.json";
    const data = new Uint8Array(readFileSync(join(__dirname, "fixtures", name)));
    const { dataset: ds } = await importFiles([{ name, data }], "Europe/Paris");
    const skip = skipReasonId(ds);
    const skipped = Array.from(ds.ts, (_, i) => isSkipped(ds, i, skip));
    expect(skipped).toEqual([false, true, false, false, false, false]);
  });
});
