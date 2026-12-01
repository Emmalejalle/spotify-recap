"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { normalizePath } from "@/lib/nav";

const SEARCH_PATH = "/recherche";

/** Champ de recherche globale : met à jour /recherche?q=… pendant la frappe. */
export function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const pathname = normalizePath(usePathname());
  const urlQ = useSearchParams()?.get("q") ?? "";
  const onSearch = pathname === SEARCH_PATH;
  const [value, setValue] = useState(onSearch ? urlQ : "");
  const typed = useRef(false);

  // Quitter la page de recherche vide le champ ; y revenir (historique) le remplit.
  useEffect(() => {
    if (!typed.current) setValue(onSearch ? urlQ : "");
    typed.current = false;
  }, [onSearch, urlQ]);

  useEffect(() => {
    if (!typed.current) return;
    const t = setTimeout(() => {
      const q = value.trim();
      if (!q) {
        if (onSearch) router.back();
        return;
      }
      const href = `${SEARCH_PATH}?q=${encodeURIComponent(q)}`;
      // Sur la page de recherche, on remplace l'entrée d'historique au lieu d'en empiler une par lettre.
      if (onSearch) router.replace(href, { scroll: false });
      else router.push(href);
    }, 200);
    return () => clearTimeout(t);
  }, [value, onSearch, router]);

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
        onChange={(e) => {
          typed.current = true;
          setValue(e.target.value);
        }}
        placeholder="Rechercher un titre, un artiste, un album"
        aria-label="Rechercher dans ton historique"
        autoComplete="off"
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
      />
    </label>
  );
}
