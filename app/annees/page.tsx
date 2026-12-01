import type { Metadata } from "next";
import { YearsView } from "@/components/years/YearsView";

export const metadata: Metadata = { title: "Années – Recap" };

export default function AnneesPage() {
  return <YearsView />;
}
