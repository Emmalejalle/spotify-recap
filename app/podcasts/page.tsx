import type { Metadata } from "next";
import { PodcastsView } from "@/components/podcasts/PodcastsView";

export const metadata: Metadata = { title: "Podcasts – Recap" };

export default function PodcastsPage() {
  return <PodcastsView />;
}
