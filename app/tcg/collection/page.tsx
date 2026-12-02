import type { Metadata } from "next";
import { CollectionView } from "@/components/tcg/CollectionView";

export const metadata: Metadata = { title: "Ma collection – Recap" };

export default function CollectionPage() {
  return <CollectionView />;
}
