import type { Metadata } from "next";
import { TopView } from "@/components/top/TopView";

export const metadata: Metadata = { title: "Top artistes – Recap" };

export default function TopArtistesPage() {
  return <TopView kind="artist" />;
}
