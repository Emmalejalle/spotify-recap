import type { Metadata } from "next";
import { CompareView } from "@/components/friends/CompareView";

export const metadata: Metadata = { title: "Comparer – Recap" };

export default function ComparerPage() {
  return <CompareView />;
}
