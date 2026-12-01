import type { Metadata } from "next";
import { HistoryView } from "@/components/history/HistoryView";

export const metadata: Metadata = { title: "Historique – Recap" };

export default function HistoriquePage() {
  return <HistoryView />;
}
