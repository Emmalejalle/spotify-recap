import type { Metadata } from "next";
import { SearchView } from "@/components/search/SearchView";

export const metadata: Metadata = { title: "Recherche – Recap" };

export default function RecherchePage() {
  return <SearchView />;
}
