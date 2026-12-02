import type { Metadata } from "next";
import { BadgesView } from "@/components/badges/BadgesView";

export const metadata: Metadata = { title: "Badges – Recap" };

export default function BadgesPage() {
  return <BadgesView />;
}
