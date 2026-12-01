import { COVER_COUNT, COVER_GRADIENTS, HERO_FROM } from "./coverPalette";

/** Hash stable d'une chaîne → index de teinte. */
export function coverIndex(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(h) % COVER_COUNT;
}

export function initials(name: string): string {
  if (/^\d{4}$/.test(name)) return `’${name.slice(2)}`;
  if (name === "Tout") return "♫";
  if (/^\d{1,2}$/.test(name)) return name; // jour du mois
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "?";
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}

export const heroFrom = (name: string): string => HERO_FROM[coverIndex(name)];

interface Props {
  name: string;
  round?: boolean;
  /** Taille et taille de police (classes Tailwind), ex. "size-12 text-sm". */
  className?: string;
}

/** Fausse pochette : dégradé tiré du nom + initiales (l'export ne contient pas d'images). */
export function Cover({ name, round, className = "size-12 text-sm" }: Props) {
  return (
    <div
      aria-hidden
      className={`grid aspect-square shrink-0 select-none place-items-center overflow-hidden bg-linear-135 font-extrabold uppercase text-cover-text ${
        COVER_GRADIENTS[coverIndex(name)]
      } ${round ? "rounded-full" : "rounded"} ${className}`}
    >
      {initials(name)}
    </div>
  );
}
