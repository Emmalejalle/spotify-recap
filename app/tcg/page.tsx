import type { Metadata } from "next";
import { BoosterView } from "@/components/tcg/BoosterView";

export const metadata: Metadata = { title: "Boosters – Recap" };

export default function TcgPage() {
  return <BoosterView />;
}
