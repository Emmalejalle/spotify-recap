const HOUR_MS = 3_600_000;

/** Fuseau du navigateur (ou de l'environnement). */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/**
 * Retourne une fonction UTC (ms) → secondes « heure murale » dans `timeZone`,
 * c'est-à-dire un nombre qu'on lit ensuite avec les getters getUTC*.
 * Le décalage est mis en cache par heure UTC : Intl n'est appelé qu'une fois
 * par heure distincte, ce qui reste rapide sur des centaines de milliers d'écoutes.
 */
export function createLocalizer(timeZone: string): (utcMs: number) => number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const cache = new Map<number, number>();

  const offsetAt = (utcMs: number): number => {
    const p: Record<string, number> = {};
    for (const part of fmt.formatToParts(new Date(utcMs))) {
      if (part.type !== "literal") p[part.type] = Number(part.value);
    }
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return wall - utcMs;
  };

  return (utcMs: number) => {
    const key = Math.floor(utcMs / HOUR_MS);
    let off = cache.get(key);
    if (off === undefined) {
      off = offsetAt(key * HOUR_MS);
      cache.set(key, off);
    }
    return Math.floor((utcMs + off) / 1000);
  };
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

/** Parse "2024-03-14T21:05:33Z" ou "2024-03-14 21:05" (toujours UTC). NaN si invalide. */
export function parseUtc(value: unknown): number {
  if (typeof value !== "string") return NaN;
  const m = ISO_RE.exec(value);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0);
}
