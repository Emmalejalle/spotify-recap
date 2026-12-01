import { AppLink } from "@/components/ui/AppLink";

export interface HBarItem {
  label: string;
  value: number;
  /** Texte affiché à droite (sinon la valeur brute). */
  display?: string;
  href?: string;
}

/** Barres horizontales (classements : artistes, appareils, pays…). Largeurs en attributs SVG. */
export function HBarList({ items }: { items: HBarItem[] }) {
  const max = Math.max(1, ...items.map((x) => x.value));
  return (
    <ul className="flex flex-col gap-1">
      {items.map((x) => {
        const row = (
          <>
            <span className="truncate" title={x.label}>
              {x.label}
            </span>
            <svg viewBox="0 0 100 8" preserveAspectRatio="none" width="100%" height="8" aria-hidden>
              <rect x="0" y="0" width="100" height="8" rx="2" className="fill-elev" />
              <rect x="0" y="0" width={(x.value / max) * 100} height="8" rx="2" className="fill-accent" />
            </svg>
            <span className="text-right text-[12.5px] text-muted tabular-nums">{x.display ?? x.value}</span>
          </>
        );
        const cls = "grid grid-cols-[minmax(90px,170px)_1fr_72px] items-center gap-2.5 py-1 text-[13px]";
        return (
          <li key={x.label}>
            {x.href ? (
              <AppLink href={x.href} className={`${cls} rounded hover:text-accent`}>
                {row}
              </AppLink>
            ) : (
              <div className={cls}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
