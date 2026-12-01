"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOIS_COURT } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { useData } from "@/lib/store/DataProvider";

/** Pages qui ne dépendent pas de la période : pas de chips. */
const NO_CHIPS = ["/jour", "/recherche", "/annees"];

const chip = (on: boolean, small = false) =>
  `shrink-0 whitespace-nowrap rounded-full font-semibold ${small ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]"} ${
    on ? "bg-text text-bg" : "bg-elev hover:bg-hover"
  }`;

/** Filtre global de période : Tout / année / mois. Stocké dans l'URL (?y=&m=). */
export function PeriodChips() {
  const pathname = (usePathname() ?? "/").replace(/(.)\/$/, "$1");
  const { index: ix } = useData();
  const { period, withPeriod } = useLinks();
  if (!ix || NO_CHIPS.includes(pathname)) return null;
  const months = period.y ? ix.monthsByYear.get(period.y) : undefined;

  return (
    <div className="flex flex-col gap-1 px-4 pb-2.5 md:px-6">
      <div className="flex gap-2 overflow-x-auto md:flex-wrap">
        <Link href={withPeriod({ y: 0, m: 0 })} className={chip(!period.y)}>
          Tout
        </Link>
        {ix.years.map((y) => (
          <Link key={y} href={withPeriod({ y, m: 0 })} className={chip(period.y === y)}>
            {y}
          </Link>
        ))}
      </div>
      {months && (
        <div className="flex gap-2 overflow-x-auto pt-1 md:flex-wrap">
          <Link href={withPeriod({ y: period.y, m: 0 })} className={chip(!period.m, true)}>
            Toute l’année
          </Link>
          {MOIS_COURT.map((label, i) =>
            months.has(i + 1) ? (
              <Link
                key={i}
                href={withPeriod({ y: period.y, m: i + 1 })}
               
                className={chip(period.m === i + 1, true)}
              >
                {label}
              </Link>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
