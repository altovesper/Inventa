import type { Metadata } from "next";
import { TodayScreen } from "@/components/today";

export const metadata: Metadata = { title: "Hari ini" };

export default function Page() {
  return <TodayScreen />;
}
