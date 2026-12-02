"use client";

import { usePathname } from "next/navigation";
import { AppLink } from "@/components/ui/AppLink";
import { normalizePath } from "@/lib/nav";
import { COVER_HOST, setCovers, useCovers } from "@/lib/tcg/covers";

const TABS: [string, string][] = [
  ["/tcg", "Boosters"],
  ["/tcg/collection", "Collection"],
  ["/tcg/series", "Séries"],
  ["/tcg/echange", "Échanges"],
];

/** Titre de page + onglets communs aux pages du jeu de cartes. */
export function TcgHeader({ title }: { title: string }) {
  const path = normalizePath(usePathname());
  const covers = useCovers();
  return (
    <div className="mt-2.5 mb-3.5 flex flex-col gap-2.5">
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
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
        <button
          type="button"
          role="switch"
          aria-checked={covers}
          onClick={() => setCovers(!covers)}
          className="ml-auto flex items-center gap-2 text-[13px] font-semibold text-muted hover:text-text"
        >
          <svg viewBox="0 0 36 20" className="h-5 w-9" aria-hidden>
            <rect width="36" height="20" rx="10" className={covers ? "fill-accent" : "fill-elev"} />
            <circle cx={covers ? 26 : 10} cy="10" r="7" className="fill-text transition-all" />
          </svg>
          Vraies pochettes
        </button>
      </div>
      <p className="text-xs text-dim">
        {covers
          ? `Pochettes chargées depuis ${COVER_HOST} (archive.org) : ce site voit ton adresse IP et les albums affichés. Désactive l’option pour revenir aux visuels générés, sans aucune requête.`
          : "Visuels générés dans ton navigateur. Active « Vraies pochettes » pour les charger depuis Cover Art Archive (archive.org, qui verra alors ton adresse IP)."}
      </p>
    </div>
  );
}
