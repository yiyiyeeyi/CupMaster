import { JournalHome } from "@/components/journal-home";
import { Suspense } from "react";
export default function JournalPage() { return <Suspense fallback={<main className="route-loading" aria-busy="true" />}><JournalHome /></Suspense>; }
