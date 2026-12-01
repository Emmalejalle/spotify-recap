import type { IconName } from "@/components/layout/icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Autres chemins qui activent cet onglet (pages détail). */
  also?: string[];
}

/** Entrées de navigation (complétées au fil des étapes). */
export const NAV: NavItem[] = [{ href: "/", label: "Accueil", icon: "home", also: ["/jour"] }];

export function isActive(item: NavItem, pathname: string): boolean {
  const p = pathname.replace(/\/$/, "") || "/";
  return p === item.href || (item.also ?? []).includes(p);
}
