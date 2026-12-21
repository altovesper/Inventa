import type { Metadata } from "next";
import { GuideScreen } from "@/components/guide";

export const metadata: Metadata = { title: "Panduan" };

export default function Page() {
  return <GuideScreen />;
}
