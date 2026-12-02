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
  { href: "/", label: "Accueil", icon: "home" },
  { href: "/top/titres", label: "Titres", icon: "tracks", also: ["/titre"] },
  { href: "/top/artistes", label: "Artistes", icon: "artists", also: ["/artiste"] },
  { href: "/top/albums", label: "Albums", icon: "albums", also: ["/album"] },
  { href: "/historique", label: "Historique", icon: "history", also: ["/jour"] },
  { href: "/habitudes", label: "Habitudes", icon: "habits" },
  { href: "/annees", label: "Années & évolution", icon: "years" },
  { href: "/badges", label: "Badges", icon: "badge" },
  { href: "/comparer", label: "Amis", icon: "friends", also: ["/partager"] },
  { href: "/tcg", label: "Cartes", icon: "cards", also: ["/tcg/collection", "/tcg/series", "/tcg/echange"] },
  { href: "/podcasts", label: "Podcasts", icon: "podcasts" },
];

export function isActive(item: NavItem, pathname: string): boolean {
  const p = pathname.replace(/\/$/, "") || "/";
  return p === item.href || (item.also ?? []).includes(p);
}

/** Pages indépendantes de la période : ni chips ni libellé de période. */
export const PERIODLESS_PAGES = ["/jour", "/recherche", "/annees", "/badges", "/comparer", "/partager", "/tcg", "/tcg/collection", "/tcg/series", "/tcg/echange"];

export const normalizePath = (pathname: string | null): string => (pathname ?? "/").replace(/(.)\/$/, "$1");
