"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { normalizePath } from "./nav";

/**
 * État de l'interface stocké dans le fragment d'URL (après le #) : période (y, m),
 * tri (by), identifiants (id), jour (d), recherche (q).
 *
 * Le navigateur n'envoie jamais le fragment au serveur : ces valeurs, qui décrivent
 * l'historique d'écoute de la personne, n'apparaissent donc ni dans les requêtes
 * ni dans les logs de l'hébergeur. Le serveur ne voit que le chemin (/artiste/, /jour/…).
 */

const EVENT = "recap:hash";

/**
 * Fragment de la navigation en cours vers une autre page : la nouvelle page s'affiche
 * avant que Next n'ait mis l'URL à jour, elle doit déjà lire les bons paramètres.
 */
let pending: string | null = null;

/** Remonter en haut une fois la nouvelle page affichée (Next chercherait un élément d'id « id=12… »). */
let scrollAfterNav = false;

const isBrowser = () => typeof window !== "undefined";

export const hashOf = (href: string): string => {
  const i = href.indexOf("#");
  return i < 0 ? "" : href.slice(i);
};

export const pathOf = (href: string): string => {
  const i = href.indexOf("#");
  return i < 0 ? href : href.slice(0, i);
};

export function currentHash(): string {
  if (pending !== null) return pending;
  return isBrowser() ? window.location.hash : "";
}

function notify(): void {
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  const onPop = () => {
    pending = null;
    onChange();
  };
  window.addEventListener("popstate", onPop);
  window.addEventListener("hashchange", onPop);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onPop);
    window.removeEventListener("hashchange", onPop);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Paramètres du fragment courant (« #y=2024&m=3 »). */
export function useHashParams(): URLSearchParams {
  const hash = useSyncExternalStore(subscribe, currentHash, () => "");
  return useMemo(() => new URLSearchParams(hash.slice(1)), [hash]);
}

/** À monter une fois : après chaque changement de page, l'URL est à jour, on oublie le fragment en attente. */
export function HashSync(): null {
  const pathname = usePathname();
  useEffect(() => {
    pending = null;
    notify();
    if (scrollAfterNav) {
      scrollAfterNav = false;
      window.scrollTo(0, 0);
    }
  }, [pathname]);
  return null;
}

export interface NavigateOptions {
  replace?: boolean;
  scroll?: boolean;
}

type Router = ReturnType<typeof useRouter>;

/**
 * Navigation interne. Même page → seul le fragment change, sans requête.
 * Autre page → routeur Next (qui ne demande au serveur que le chemin).
 */
export function navigate(router: Router, href: string, { replace = false, scroll = true }: NavigateOptions = {}): void {
  if (normalizePath(pathOf(href)) === normalizePath(window.location.pathname)) {
    pending = null;
    if (replace) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
    notify();
    if (scroll) window.scrollTo(0, 0);
    return;
  }
  pending = hashOf(href);
  scrollAfterNav = scroll;
  if (replace) router.replace(href, { scroll: false });
  else router.push(href, { scroll: false });
}

export function useNavigate(): (href: string, options?: NavigateOptions) => void {
  const router = useRouter();
  return useCallback((href: string, options?: NavigateOptions) => navigate(router, href, options), [router]);
}
