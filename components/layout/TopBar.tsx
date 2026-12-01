"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { periodLabel } from "@/lib/format";
import { isActive, NAV, normalizePath, PERIODLESS_PAGES } from "@/lib/nav";
import { useLinks } from "@/lib/period";
import { Icon, Logo } from "./icons";
import { PeriodChips } from "./PeriodChips";
import { SearchBox } from "./SearchBox";

export function TopBar() {
  const pathname = usePathname() ?? "/";
  const links = useLinks();
  const circle = "grid size-[34px] shrink-0 place-items-center rounded-full bg-scrim hover:bg-elev";

  return (
    <div className="sticky top-0 z-10 rounded-t-panel bg-topbar backdrop-blur-md">
      <div className="flex items-center gap-2.5 px-4 py-3 md:px-6">
        <Link href={links.to("/")} className="md:hidden" aria-label="Accueil">
          <Logo className="size-7" />
        </Link>
        <button type="button" onClick={() => history.back()} className={`${circle} hidden md:grid`} title="Retour">
          <Icon name="back" className="size-4" />
        </button>
        <button type="button" onClick={() => history.forward()} className={`${circle} hidden md:grid`} title="Suivant">
          <Icon name="forward" className="size-4" />
        </button>
        <SearchBox className="hidden max-w-[420px] flex-1 md:flex" />
        {!PERIODLESS_PAGES.includes(normalizePath(pathname)) && (
          <p className="ml-auto truncate font-bold text-muted">
            Période : <b className="text-text">{periodLabel(links.period)}</b>
          </p>
        )}
      </div>

      <div className="px-4 pb-2 md:hidden">
        <SearchBox />
      </div>

      {/* Navigation mobile : remplace la sidebar */}
      <nav className="flex gap-2 overflow-x-auto px-4 pb-2 md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={links.to(item.href)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              isActive(item, pathname) ? "bg-text text-bg" : "bg-elev hover:bg-hover"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <PeriodChips />
    </div>
  );
}
