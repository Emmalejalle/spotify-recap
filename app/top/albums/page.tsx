import type { Metadata } from "next";
import { TopView } from "@/components/top/TopView";

export const metadata: Metadata = { title: "Top albums – Recap" };

export default function TopAlbumsPage() {
  return <TopView kind="album" />;
}
