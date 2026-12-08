import type { Metadata } from "next";
import { MeSettings } from "@/components/me-settings";
export const metadata: Metadata = { title: "設定" };
export default function MeSettingsPage() { return <MeSettings />; }
