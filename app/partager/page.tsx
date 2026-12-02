import type { Metadata } from "next";
import { ShareView } from "@/components/friends/ShareView";

export const metadata: Metadata = { title: "Partager – Recap" };

export default function PartagerPage() {
  return <ShareView />;
}
