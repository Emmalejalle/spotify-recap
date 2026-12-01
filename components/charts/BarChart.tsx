"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export interface BarItem {
  value: number;
  /** Libellé sous la barre (vide = pas de libellé). */
  label?: string;
  /** Détail affiché au survol. */
  tip: string;
  href?: string;
  highlight?: boolean;
}

const UNIT = 10; // largeur d'une barre dans le viewBox
const GAP = 1.5;
const H = 100;

/**
 * Histogramme en SVG. Les barres s'étirent horizontalement (preserveAspectRatio="none") ;
 * les libellés sont en HTML, alignés sur la même grille, pour ne pas être déformés.
 * Le détail de la barre survolée s'affiche au-dessus du graphique.
 */
export function BarChart({ items, height = 170, hint }: { items: BarItem[]; height?: number; hint?: string }) {
  const router = useRouter();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...items.map((x) => x.value));
  const width = items.length * UNIT;
  const hovered = hover !== null ? items[hover] : null;

  return (
    <div>
      <p className="mb-2 h-5 truncate text-[13px] text-muted" aria-live="polite">
        {hovered ? <b className="font-bold text-text">{hovered.tip}</b> : hint}
      </p>
      <svg
        viewBox={`0 0 ${width} ${H}`}
        preserveAspectRatio="none"
        width="100%"
        height={height}
        className="block overflow-visible"
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label={items.map((x) => x.tip).join(" ; ")}
      >
        {items.map((x, i) => {
          const h = x.value > 0 ? Math.max(0.8, (x.value / max) * H) : 0;
          const on = hover === i || x.highlight;
          return (
            <g
              key={i}
              onMouseEnter={() => setHover(i)}
              onClick={x.href ? () => router.push(x.href!) : undefined}
              className={x.href ? "cursor-pointer" : undefined}
            >
              <rect x={i * UNIT} y={0} width={UNIT} height={H} className="fill-transparent" />
              <rect
                x={i * UNIT + GAP / 2}
                y={H - h}
                width={UNIT - GAP}
                height={h}
                className={on ? "fill-text" : "fill-accent opacity-85"}
              />
            </g>
          );
        })}
      </svg>
      <div className="mt-1.5 flex h-4 text-[11px] text-muted" aria-hidden>
        {items.map((x, i) => (
          <span key={i} className="flex flex-1 justify-center overflow-visible whitespace-nowrap">
            {x.label}
          </span>
        ))}
      </div>
    </div>
  );
}
