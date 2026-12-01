import type { Metadata } from "next";
import { HabitsView } from "@/components/habits/HabitsView";

export const metadata: Metadata = { title: "Habitudes – Recap" };

export default function HabitudesPage() {
  return <HabitsView />;
}
