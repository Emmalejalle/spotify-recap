import type { Metadata } from "next";
import { TopView } from "@/components/top/TopView";

export const metadata: Metadata = { title: "Top titres – Recap" };

export default function TopTitresPage() {
  return <TopView kind="track" />;
}
