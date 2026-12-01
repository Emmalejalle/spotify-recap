"use client";

import { useState } from "react";
import { capitalize, JOURS } from "@/lib/format";
import { HEAT_FILL, HeatLegend, heatLevel } from "./heat";

const LABEL_W = 34;
const TOP = 14;
const CELL_W = 22;
const CELL_H = 15;
const GAP = 3;
const SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** Heatmap jour de la semaine × heure (grid[w * 24 + h]). */
export function DayHourHeatmap({ grid, format }: { grid: Float64Array; format: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  let max = 0;
  for (const v of grid) max = Math.max(max, v);
  const width = LABEL_W + 24 * (CELL_W + GAP);
  const height = TOP + 7 * (CELL_H + GAP);

  return (
    <div>
      <p className="mb-2 h-5 truncate text-[13px] text-muted" aria-live="polite">
        {hover !== null ? (
          <b className="font-bold text-text">
            {capitalize(JOURS[Math.floor(hover / 24)])} {hover % 24}h – {(hover % 24) + 1}h · {format(grid[hover])} au
            total
          </b>
        ) : (
          "Survole une case"
        )}
      </p>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          className="block min-w-[480px]"
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label="Temps d’écoute par jour de la semaine et par heure"
        >
          {Array.from({ length: 24 }, (_, h) =>
            h % 3 ? null : (
              <text key={h} x={LABEL_W + h * (CELL_W + GAP)} y={10} className="fill-muted text-[10px]">
                {h}h
              </text>
            ),
          )}
          {SHORT.map((label, w) => (
            <g key={w}>
              <text x={0} y={TOP + w * (CELL_H + GAP) + 11} className="fill-muted text-[10.5px]">
                {label}
              </text>
              {Array.from({ length: 24 }, (_, h) => {
                const idx = w * 24 + h;
                return (
                  <rect
                    key={h}
                    x={LABEL_W + h * (CELL_W + GAP)}
                    y={TOP + w * (CELL_H + GAP)}
                    width={CELL_W}
                    height={CELL_H}
                    rx={3}
                    className={`${HEAT_FILL[heatLevel(grid[idx], max)]} hover:stroke-text`}
                    onMouseEnter={() => setHover(idx)}
                  />
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <HeatLegend />
    </div>
  );
}
