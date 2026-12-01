/** Classes de remplissage SVG par niveau d'intensité (0 = rien). */
export const HEAT_FILL = ["fill-elev", "fill-heat-1", "fill-heat-2", "fill-heat-3", "fill-accent"] as const;
export const HEAT_BG = ["bg-elev", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-accent"] as const;

/** Niveau 0-4, en racine carrée pour lisser les gros écarts. */
export function heatLevel(value: number, max: number): number {
  if (!value || !max) return 0;
  const r = Math.sqrt(value / max);
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
}

export function HeatLegend() {
  return (
    <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-muted">
      Moins
      {HEAT_BG.map((c) => (
        <i key={c} className={`inline-block size-[11px] rounded-xs ${c}`} />
      ))}
      Plus
    </div>
  );
}
