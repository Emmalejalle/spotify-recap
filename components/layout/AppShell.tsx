"use client";

import type { ReactNode } from "react";
import { ImportScreen } from "@/components/import/ImportScreen";
import { usePathname } from "next/navigation";
import { HashSync, useHashParams } from "@/lib/hashState";
import { normalizePath } from "@/lib/nav";
import { useData } from "@/lib/store/DataProvider";
import { Footer } from "./Footer";
import { PlayerBar } from "./PlayerBar";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/**
 * Sans données : écran d'import, quelle que soit l'URL.
 * Avec données : sidebar + contenu + barre lecteur. La page entière défile
 * (sidebar et lecteur restent fixes), ce qui garde le scroll natif du navigateur.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { status, persistFailed } = useData();
  const pathname = normalizePath(usePathname());
  const hashParams = useHashParams();
  const receivedCard = pathname === "/comparer" && hashParams.has("c");
  const receivedGift = pathname === "/tcg/echange" && hashParams.has("g");

  if (status === "loading") {
    return <p className="p-10 text-center text-muted">Chargement…</p>;
  }
  if (status !== "ready") {
    return (
      <div className="flex min-h-dvh flex-col">
        <main className="flex-1">
          <ImportScreen
            notice={
              receivedCard
                ? "Quelqu’un t’a envoyé sa carte Recap ! Dépose ton propre export Spotify pour vous comparer : rien n’est envoyé, la comparaison se fait dans ton navigateur."
                : receivedGift
                  ? "Quelqu’un t’a offert des cartes d’albums ! Dépose ton export Spotify pour ouvrir ton cadeau et commencer ta collection : tout reste dans ton navigateur."
                  : undefined
            }
          />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <>
      <HashSync />
      {/* Bouton et non lien « #contenu » : le fragment d'URL porte les paramètres de l'appli. */}
      <button
        type="button"
        onClick={() => document.getElementById("contenu")?.focus()}
        className="sr-only z-50 rounded-full bg-accent px-4 py-2 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </button>
      <div className="flex gap-2 pb-16 md:p-2 md:pb-[92px]">
        <Sidebar />
        <main className="min-h-[calc(100dvh-64px)] min-w-0 flex-1 bg-panel md:min-h-[calc(100dvh-100px)] md:rounded-panel">
          <TopBar />
          {persistFailed && (
            <p className="mx-4 mt-2 rounded-md bg-elev px-3 py-2 text-[13px] text-danger md:mx-6">
              Tes données n’ont pas pu être enregistrées dans ce navigateur (navigation privée ?) : il faudra
              re-déposer le fichier au prochain chargement.
            </p>
          )}
          <div id="contenu" tabIndex={-1} className="px-4 pt-2 pb-10 outline-none md:px-6">
            {children}
          </div>
          <Footer />
        </main>
      </div>
      <PlayerBar />
    </>
  );
}
