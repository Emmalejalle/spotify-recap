"use client";

import { usePathname } from "next/navigation";
import { AppLink } from "@/components/ui/AppLink";
import { normalizePath } from "@/lib/nav";
import { COVER_HOST } from "@/lib/tcg/covers";

const TABS: [string, string][] = [
  ["/tcg", "Boosters"],
  ["/tcg/collection", "Collection"],
  ["/tcg/series", "Séries"],
  ["/tcg/echange", "Échanges"],
];

/** Titre de page + onglets communs aux pages du jeu de cartes. */
export function TcgHeader({ title }: { title: string }) {
  const path = normalizePath(usePathname());
  return (
    <div className="mt-2.5 mb-3.5 flex flex-col gap-2.5">
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      <nav aria-label="Jeu de cartes" className="no-scrollbar flex gap-2 overflow-x-auto">
        {TABS.map(([href, label]) => {
          const on = path === href;
          return (
            <AppLink
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${on ? "bg-text text-bg" : "bg-elev hover:bg-hover"}`}
            >
              {label}
            </AppLink>
          );
        })}
      </nav>
      <p className="text-xs text-dim">Pochettes : Cover Art Archive ({COVER_HOST}, archive.org).</p>
    </div>
  );
}
