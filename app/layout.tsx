import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DataProvider } from "@/lib/store/DataProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recap – ton historique d’écoute Spotify",
  description:
    "Explore ton historique d’écoute Spotify complet. Tout est calculé dans ton navigateur : aucune donnée envoyée.",
};

export const viewport: Viewport = { themeColor: "black" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <DataProvider>
          {/* useSearchParams (période dans l'URL) exige une frontière Suspense en export statique */}
          <Suspense fallback={<p className="p-10 text-center text-muted">Chargement…</p>}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </DataProvider>
      </body>
    </html>
  );
}
