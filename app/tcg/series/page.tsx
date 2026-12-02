import type { Metadata } from "next";
import { SeriesView } from "@/components/tcg/SeriesView";

export const metadata: Metadata = { title: "Séries – Recap" };

export default function SeriesPage() {
  return <SeriesView />;
}
