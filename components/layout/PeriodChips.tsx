"use client";

import { AppLink } from "@/components/ui/AppLink";
import { usePathname } from "next/navigation";
import { MOIS_COURT } from "@/lib/format";
import { normalizePath, PERIODLESS_PAGES } from "@/lib/nav";
import { useLinks } from "@/lib/period";
import { useData } from "@/lib/store/DataProvider";


const chip = (on: boolean, small = false) =>
  `shrink-0 whitespace-nowrap rounded-full font-semibold ${small ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]"} ${
    on ? "bg-text text-bg" : "bg-elev hover:bg-hover"
  }`;

/** Filtre global de période : Tout / année / mois. Stocké dans le fragment d'URL (#y=…&m=…). */
export function PeriodChips() {
  const pathname = normalizePath(usePathname());
  const { index: ix } = useData();
  const { period, withPeriod } = useLinks();
  if (!ix || PERIODLESS_PAGES.includes(pathname)) return null;
  const months = period.y ? ix.monthsByYear.get(period.y) : undefined;

  return (
    <div className="flex flex-col gap-1 px-4 pb-2.5 md:px-6">
      <div className="no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap">
        <AppLink href={withPeriod({ y: 0, m: 0 })} className={chip(!period.y)}>
          Tout
        </AppLink>
        {ix.years.map((y) => (
          <AppLink key={y} href={withPeriod({ y, m: 0 })} className={chip(period.y === y)}>
            {y}
          </AppLink>
        ))}
      </div>
      {months && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pt-1 md:flex-wrap">
          <AppLink href={withPeriod({ y: period.y, m: 0 })} className={chip(!period.m, true)}>
            Toute l’année
          </AppLink>
          {MOIS_COURT.map((label, i) =>
            months.has(i + 1) ? (
              <AppLink
                key={i}
                href={withPeriod({ y: period.y, m: i + 1 })}
               
                className={chip(period.m === i + 1, true)}
              >
                {label}
              </AppLink>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
