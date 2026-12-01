import type { Metadata } from "next";
import { TrackView } from "@/components/detail/DetailViews";

export const metadata: Metadata = { title: "Titre – Recap" };

export default function TitrePage() {
  return <TrackView />;
}
