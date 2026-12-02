import { rng } from "./booster";

/**
 * Visuel génératif d'un album (pas de vraie pochette : droits des labels).
 * Déterministe : même album → même image. Couleurs dérivées de la couleur dominante
 * fournie par le catalogue, sinon d'une teinte tirée de l'identifiant.
 */

export type Shape =
  | { kind: "circle"; cx: number; cy: number; r: number; fill: string; opacity: number }
  | { kind: "ring"; cx: number; cy: number; r: number; stroke: string; width: number; opacity: number }
  | { kind: "rect"; x: number; y: number; w: number; h: number; rot: number; fill: string; opacity: number }
  | { kind: "path"; d: string; stroke: string; width: number; opacity: number }
  | { kind: "poly"; points: string; fill: string; opacity: number };

export interface Art {
  /** Fond en dégradé : deux couleurs. */
  from: string;
  to: string;
  shapes: Shape[];
}

export const ART_SIZE = 100;

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function hexToHsl(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

const hsl = (h: number, s: number, l: number) =>
  `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.round(Math.min(100, Math.max(0, s)))}% ${Math.round(Math.min(92, Math.max(8, l)))}%)`;

export function albumArt(mbid: string, color: string): Art {
  const r = rng(hashString(mbid));
  const base = hexToHsl(color);
  // Couleurs trop grises : on garde la teinte mais on remonte la saturation pour un visuel vivant.
  const [h, s0, l0] = base ?? [r() * 360, 60, 45];
  const s = Math.max(s0, 45);
  const l = Math.min(Math.max(l0, 30), 65);
  const shift = 25 + r() * 40;
  const palette = [hsl(h, s, l), hsl(h + shift, s, l + 12), hsl(h - shift, s + 10, l - 15), hsl(h + 180, s * 0.6, l + 25)];
  const c = (k: number) => palette[k % palette.length];
  const shapes: Shape[] = [];
  const style = Math.floor(r() * 6);

  switch (style) {
    case 0: {
      // Vinyle : anneaux concentriques décentrés
      const cx = 30 + r() * 40;
      const cy = 30 + r() * 40;
      for (let k = 0; k < 9; k++) {
        shapes.push({ kind: "ring", cx, cy, r: 8 + k * 7, stroke: c(k), width: 2 + r() * 3, opacity: 0.35 + r() * 0.5 });
      }
      shapes.push({ kind: "circle", cx, cy, r: 6, fill: c(3), opacity: 0.9 });
      break;
    }
    case 1: {
      // Rayures obliques
      const rot = -60 + r() * 120;
      for (let k = 0; k < 10; k++) {
        shapes.push({ kind: "rect", x: -40 + k * 18, y: -40, w: 6 + r() * 8, h: 180, rot, fill: c(k), opacity: 0.4 + r() * 0.5 });
      }
      break;
    }
    case 2: {
      // Trame de points
      const step = 10 + Math.floor(r() * 6);
      for (let x = step / 2; x < ART_SIZE; x += step) {
        for (let y = step / 2; y < ART_SIZE; y += step) {
          shapes.push({ kind: "circle", cx: x, cy: y, r: 1 + r() * (step / 2.2), fill: c(Math.floor(r() * 4)), opacity: 0.5 + r() * 0.5 });
        }
      }
      break;
    }
    case 3: {
      // Bulles qui se chevauchent
      for (let k = 0; k < 7; k++) {
        shapes.push({ kind: "circle", cx: r() * 100, cy: r() * 100, r: 12 + r() * 30, fill: c(k), opacity: 0.35 + r() * 0.45 });
      }
      break;
    }
    case 4: {
      // Ondes
      for (let k = 0; k < 8; k++) {
        const y0 = 8 + k * 12;
        const a = 4 + r() * 10;
        const f = 1 + r() * 3;
        let d = `M -5 ${y0}`;
        for (let x = -5; x <= 105; x += 5) d += ` L ${x} ${(y0 + a * Math.sin((x / 100) * Math.PI * 2 * f + k)).toFixed(1)}`;
        shapes.push({ kind: "path", d, stroke: c(k), width: 2 + r() * 4, opacity: 0.5 + r() * 0.5 });
      }
      break;
    }
    default: {
      // Mosaïque de triangles
      const n = 5;
      const cell = ART_SIZE / n;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const x = i * cell;
          const y = j * cell;
          const pts = r() < 0.5 ? `${x},${y} ${x + cell},${y} ${x},${y + cell}` : `${x + cell},${y} ${x + cell},${y + cell} ${x},${y + cell}`;
          shapes.push({ kind: "poly", points: pts, fill: c(Math.floor(r() * 4)), opacity: 0.45 + r() * 0.5 });
        }
      }
    }
  }
  return { from: palette[0], to: palette[2], shapes };
}
