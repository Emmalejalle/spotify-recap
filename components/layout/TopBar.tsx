"use client";

import { AppLink } from "@/components/ui/AppLink";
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
    <div className="z-10 bg-topbar backdrop-blur-md md:sticky md:top-0 md:rounded-t-panel">
      <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 md:flex-nowrap md:px-6">
        <AppLink href={links.to("/")} className="md:hidden" aria-label="Accueil">
          <Logo className="size-7" />
        </AppLink>
        <button type="button" onClick={() => history.back()} className={`${circle} hidden md:grid`} title="Retour">
          <Icon name="back" className="size-4" />
        </button>
        <button type="button" onClick={() => history.forward()} className={`${circle} hidden md:grid`} title="Suivant">
          <Icon name="forward" className="size-4" />
        </button>
        {/* Un seul champ : seul sur sa ligne en mobile, à côté des flèches en desktop. */}
        <SearchBox className="order-last w-full md:order-none md:w-auto md:max-w-[420px] md:flex-1" />
        {!PERIODLESS_PAGES.includes(normalizePath(pathname)) && (
          <p className="ml-auto truncate font-bold text-muted">
            Période : <b className="text-text">{periodLabel(links.period)}</b>
          </p>
        )}
      </div>

      {/* Navigation mobile : remplace la sidebar */}
      <nav aria-label="Navigation" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 md:hidden">
        {NAV.map((item) => (
          <AppLink
            key={item.href}
            href={links.to(item.href)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              isActive(item, pathname) ? "bg-text text-bg" : "bg-elev hover:bg-hover"
            }`}
          >
            {item.label}
          </AppLink>
        ))}
      </nav>

      <PeriodChips />
    </div>
  );
}
