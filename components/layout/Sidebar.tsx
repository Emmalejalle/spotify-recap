"use client";

import { AppLink } from "@/components/ui/AppLink";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Cover } from "@/components/ui/Cover";
import { fmtDuration, plural } from "@/lib/format";
import { isActive, NAV } from "@/lib/nav";
import { useLinks } from "@/lib/period";
import { useData } from "@/lib/store/DataProvider";
import { Icon, Logo } from "./icons";

export function Sidebar() {
  const pathname = usePathname() ?? "/";
  const { index: ix } = useData();
  const links = useLinks();
  if (!ix) return null;

  let total = 0;
  for (const v of ix.yearMs.values()) total += v;

  const yearRow = (y: number, title: string, sub: string, cover: string) => {
    const on = links.period.y === y;
    return (
      <AppLink
        key={y}
        href={links.withPeriod({ y, m: 0 })}
        className={`flex items-center gap-3 rounded-md p-2 ${on ? "bg-elev" : "hover:bg-hover"}`}
      >
        <Cover name={cover} className="size-12 text-[15px]" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold">{title}</p>
          <p className="truncate text-[13px] text-muted">{sub}</p>
        </div>
      </AppLink>
    );
  };

  return (
    <aside className="sticky top-2 hidden h-[calc(100dvh-100px)] w-[260px] shrink-0 flex-col gap-2 md:flex">
      <div className="rounded-panel bg-panel">
        <AppLink href={links.to("/")} className="flex items-center gap-2.5 px-5 pt-5 pb-2">
          <Logo />
          <span className="leading-tight">
            <span className="block text-xl font-extrabold">Recap</span>
            <span className="block text-xs text-muted">ton historique d’écoute</span>
          </span>
        </AppLink>
        <nav aria-label="Navigation principale" className="px-2.5 pt-2 pb-3.5">
          {NAV.map((item) => (
            <AppLink
              key={item.href}
              href={links.to(item.href)}
              className={`flex items-center gap-3.5 rounded-md px-3 py-2.5 font-bold ${
                isActive(item, pathname) ? "bg-elev text-text" : "text-muted hover:text-text"
              }`}
            >
              <Icon name={item.icon} className="size-[22px]" />
              {item.label}
            </AppLink>
          ))}
        </nav>
      </div>

      <div className="flex min-h-0 flex-1 flex-col rounded-panel bg-panel">
        <h3 className="flex items-center gap-2.5 px-5 pt-4 pb-2.5 text-[15px] font-bold text-muted">
          <Icon name="library" className="size-[22px]" />
          Tes années
        </h3>
        <div className="min-h-0 flex-1 overflow-y-auto px-2">
          {yearRow(0, "Depuis le début", `${fmtDuration(total)} · ${plural(ix.years.length, "an", "ans")}`, "Tout")}
          {[...ix.years]
            .reverse()
            .map((y) => yearRow(y, String(y), fmtDuration(ix.yearMs.get(y) ?? 0), String(y)))}
        </div>
        <DeleteData />
      </div>
    </aside>
  );
}

/** Suppression en deux temps, sans boîte de dialogue native. */
export function DeleteData({ compact }: { compact?: boolean }) {
  const { clear } = useData();
  const [confirm, setConfirm] = useState(false);
  const base = "rounded-full px-3 py-1.5 text-[13px] font-bold";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "border-t border-line px-4 py-3"}`}>
      {confirm ? (
        <>
          <span className="text-[13px] text-muted">Effacer toutes tes données de ce navigateur ?</span>
          <button type="button" onClick={() => clear()} className={`${base} bg-danger text-bg`}>
            Oui, supprimer
          </button>
          <button type="button" onClick={() => setConfirm(false)} className={`${base} text-muted hover:text-text`}>
            Annuler
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className={`${base} flex items-center gap-1.5 text-muted hover:text-text`}
        >
          <Icon name="trash" className="size-4" />
          Supprimer mes données
        </button>
      )}
    </div>
  );
}
