"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useNavigate } from "@/lib/hashState";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/**
 * Lien interne : garde le préchargement et l'accessibilité de <Link>, mais navigue
 * via `navigate()` pour que les paramètres du fragment (#y=…&id=…) restent côté navigateur.
 * Ctrl/Cmd+clic et clic milieu gardent le comportement natif (nouvel onglet).
 */
export function AppLink({ href, scroll = true, replace, onClick, ...rest }: Props) {
  const nav = useNavigate();
  return (
    <Link
      href={href}
      scroll={scroll}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        nav(href, { scroll: scroll ?? true, replace: replace ?? false });
      }}
    />
  );
}
