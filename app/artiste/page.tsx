import type { Metadata } from "next";
import { ArtistView } from "@/components/detail/DetailViews";

export const metadata: Metadata = { title: "Artiste – Recap" };

export default function ArtistePage() {
  return <ArtistView />;
}
