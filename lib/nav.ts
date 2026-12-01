import type { IconName } from "@/components/layout/icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Autres chemins qui activent cet onglet (pages détail). */
  also?: string[];
}

/** Entrées de navigation (complétées au fil des étapes). */
export const NAV: NavItem[] = [
  { href: "/", label: "Accueil", icon: "home", also: ["/jour"] },
  { href: "/top/titres", label: "Titres", icon: "tracks", also: ["/titre"] },
  { href: "/top/artistes", label: "Artistes", icon: "artists", also: ["/artiste"] },
  { href: "/top/albums", label: "Albums", icon: "albums", also: ["/album"] },
];

export function isActive(item: NavItem, pathname: string): boolean {
  const p = pathname.replace(/\/$/, "") || "/";
  return p === item.href || (item.also ?? []).includes(p);
}
