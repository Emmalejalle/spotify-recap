import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { DataProvider } from "@/lib/store/DataProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spotify Recap – ton historique d’écoute",
  description:
    "Explore ton historique d’écoute Spotify complet. Tout est calculé dans ton navigateur : aucune donnée envoyée.",
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="flex min-h-dvh flex-col">
        <DataProvider>
          <main className="flex-1">{children}</main>
          <Footer />
        </DataProvider>
      </body>
    </html>
  );
}
