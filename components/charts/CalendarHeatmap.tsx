"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmtDay, MOIS_COURT } from "@/lib/format";
import { DAY_SEC } from "@/lib/stats/derive";
import { HEAT_FILL, HeatLegend, heatLevel } from "./heat";

const CELL = 12;
const STEP = 15;
const TOP = 16; // place pour les noms de mois

interface Props {
  year: number;
  /** Valeur (ms) du jour `day`, ou 0. */
  valueOf: (day: number) => number;
  format: (v: number) => string;
  hrefOf: (day: number) => string;
}

/** Calendrier façon « contributions » : une colonne par semaine, lundi en haut. */
export function CalendarHeatmap({ year, valueOf, format, hrefOf }: Props) {
  const router = useRouter();
  const [hover, setHover] = useState<number | null>(null);

  const start = Date.UTC(year, 0, 1) / 1000 / DAY_SEC;
  const end = Date.UTC(year + 1, 0, 1) / 1000 / DAY_SEC;
  const offset = (start + 3) % 7; // 1970-01-01 était un jeudi → lundi = 0
  const cols = Math.ceil((offset + end - start) / 7);
  let max = 0;
  for (let d = start; d < end; d++) max = Math.max(max, valueOf(d));

  const cells = [];
  for (let d = start; d < end; d++) {
    const v = valueOf(d);
    const pos = offset + d - start;
    cells.push(
      <rect
        key={d}
        x={Math.floor(pos / 7) * STEP}
        y={TOP + (pos % 7) * STEP}
        width={CELL}
        height={CELL}
        rx={2}
        className={`${HEAT_FILL[heatLevel(v, max)]} ${v ? "cursor-pointer hover:stroke-text" : ""}`}
        onMouseEnter={() => setHover(d)}
        onClick={v ? () => router.push(hrefOf(d)) : undefined}
      />,
    );
  }
  const months = MOIS_COURT.map((label, m) => {
    const d = Date.UTC(year, m, 1) / 1000 / DAY_SEC;
    return (
      <text key={m} x={Math.floor((offset + d - start) / 7) * STEP} y={10} className="fill-muted text-[10px]">
        {label}
      </text>
    );
  });

  const hv = hover !== null ? valueOf(hover) : 0;
  return (
    <div>
      <p className="mb-2 h-5 truncate text-[13px] text-muted" aria-live="polite">
        {hover !== null ? (
          <b className="font-bold text-text">
            {fmtDay(hover, true)} · {hv ? format(hv) : "aucune écoute"}
          </b>
        ) : (
          "Clique un jour pour voir tout ce que tu as écouté"
        )}
      </p>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${cols * STEP} ${TOP + 7 * STEP}`}
          width="100%"
          className="block min-w-[480px]"
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label={`Écoute jour par jour en ${year}`}
        >
          {months}
          {cells}
        </svg>
      </div>
      <HeatLegend />
    </div>
  );
}
