import type { Metadata } from "next";
import { DayView } from "@/components/history/DayView";

export const metadata: Metadata = { title: "Journée – Recap" };

export default function JourPage() {
  return <DayView />;
}
