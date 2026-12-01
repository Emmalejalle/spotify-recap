import type { Metadata } from "next";
import { AlbumView } from "@/components/detail/DetailViews";

export const metadata: Metadata = { title: "Album – Recap" };

export default function AlbumPage() {
  return <AlbumView />;
}
