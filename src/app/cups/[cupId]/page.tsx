import type { Metadata } from "next";
import { SharedCupView } from "@/components/shared-cup-view";

export const metadata: Metadata = { title: "大家沖的一杯" };
export default async function SharedCupPage({ params }: { params: Promise<{ cupId: string }> }) {
  return <SharedCupView cupId={(await params).cupId} />;
}
