"use client";

import { usePathname, useRouter } from "next/navigation";
import { useNavigate } from "@/lib/hashState";
import { useEffect, useState } from "react";
import { normalizePath } from "@/lib/nav";
import { readSearchQuery, SEARCH_PATH, searchHref } from "@/lib/searchQuery";

/**
 * Champ de recherche globale : met à jour /recherche#q=… pendant la frappe.
 * L'URL n'est relue qu'en arrivant sur la page de recherche (ou via retour / avance).
 */
export function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const nav = useNavigate();
  const onSearch = normalizePath(usePathname()) === SEARCH_PATH;
  const [value, setValue] = useState("");

  // Arrivée sur la page de recherche : reprendre la requête de l'URL. Départ : vider.
  useEffect(() => {
    if (!onSearch) setValue("");
    else setValue((v) => v || readSearchQuery());
  }, [onSearch]);

  // Retour / avance dans l'historique alors qu'on reste sur la recherche.
  useEffect(() => {
    if (!onSearch) return;
    const sync = () => setValue(readSearchQuery());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, [onSearch]);

  // Frappe : on n'envoie que si le texte diffère de la requête déjà dans l'URL.
  useEffect(() => {
    const t = setTimeout(() => {
      const q = value.trim();
      if (onSearch) {
        if (q === readSearchQuery()) return;
        if (!q) router.back();
        // Sur la page de recherche, on remplace l'entrée d'historique au lieu d'en empiler une par lettre.
        else nav(searchHref(q), { replace: true, scroll: false });
      } else if (q) {
        nav(searchHref(q));
      }
    }, 200);
    return () => clearTimeout(t);
  }, [value, onSearch, router, nav]);

  return (
    <label
      className={`flex h-11 min-w-0 items-center gap-2.5 rounded-full border border-transparent bg-elev px-4 focus-within:border-text focus-within:bg-hover ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 fill-muted" aria-hidden>
        <path d="M10.53 3.5a7.03 7.03 0 1 0 0 14.06 7.03 7.03 0 0 0 0-14.06zm-9.03 7.03a9.03 9.03 0 1 1 16.13 5.58l4.65 4.66a1 1 0 0 1-1.41 1.41l-4.66-4.65A9.03 9.03 0 0 1 1.5 10.53z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Rechercher un titre, un artiste, un album"
        aria-label="Rechercher dans ton historique"
        autoComplete="off"
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
      />
    </label>
  );
}
