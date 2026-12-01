import { describe, expect, it } from "vitest";
import { buildHref, hrefWith, parsePeriod, withSlash } from "@/lib/urls";

describe("URL internes", () => {
  it("met tous les paramètres dans le fragment, jamais dans la query string", () => {
    const urls = [
      buildHref("/artiste", { y: 2024, m: 3 }, { id: 12, by: "time" }),
      buildHref("/jour", { y: 0, m: 0 }, { d: "2024-12-31" }),
      buildHref("/", { y: 2024, m: 0 }),
      hrefWith("/recherche", new URLSearchParams({ q: "Les Lumières" })),
    ];
    for (const u of urls) {
      expect(u).not.toContain("?");
      const path = u.split("#")[0];
      expect(path).not.toMatch(/2024|12|lumi/i); // le serveur ne voit que le chemin
    }
    expect(urls[0]).toBe("/artiste/#id=12&by=time&y=2024&m=3");
    expect(urls[1]).toBe("/jour/#d=2024-12-31");
    expect(urls[2]).toBe("/#y=2024");
  });

  it("n'ajoute pas de fragment vide et normalise le slash final", () => {
    expect(buildHref("/top/titres", { y: 0, m: 0 })).toBe("/top/titres/");
    expect(buildHref("/", { y: 0, m: 0 })).toBe("/");
    expect(withSlash("/album/")).toBe("/album/");
  });

  it("relit la période (le mois n'a de sens qu'avec une année)", () => {
    expect(parsePeriod(new URLSearchParams("y=2024&m=3"))).toEqual({ y: 2024, m: 3 });
    expect(parsePeriod(new URLSearchParams("m=3"))).toEqual({ y: 0, m: 0 });
    expect(parsePeriod(new URLSearchParams("y=abc"))).toEqual({ y: 0, m: 0 });
    expect(parsePeriod(null)).toEqual({ y: 0, m: 0 });
  });
});
