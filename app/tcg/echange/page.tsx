import type { Metadata } from "next";
import { TradeView } from "@/components/tcg/TradeView";

export const metadata: Metadata = { title: "Échanges – Recap" };

export default function TradePage() {
  return <TradeView />;
}
