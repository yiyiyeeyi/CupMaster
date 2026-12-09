"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { preparationCopy as copy } from "./brew-preparation-copy";
import "@/app/not-found.css";

export function PreparationMigration() {
  const pathname = usePathname();
  const [message, setMessage] = useState<string | null>(null);
  function migrate() { const result = new LocalBrewPreparationRepository().migrate(); setMessage(result.ok ? null : result.message); }
  useEffect(() => { const timer = window.setTimeout(migrate, 0); return () => window.clearTimeout(timer); }, []);
  return message && pathname !== "/journal" ? <aside className="notice" role="status">{message}<button type="button" onClick={migrate}>{copy.retry}</button></aside> : null;
}
export function LegacyPreparationGate({ brewId, planId, children }: { brewId?: string; planId?: string; children?: React.ReactNode }) {
  const router = useRouter(), [ready, setReady] = useState(false), [error, setError] = useState<string | null>(null);
  useEffect(() => { const timer = window.setTimeout(() => {
    const result = new LocalBrewPreparationRepository().migrate();
    if (!result.ok) { setError(result.message); return; }
    const entryId = brewId ? result.value.redirects[brewId] : result.value.entries.find(entry => entry.legacyPlanId === planId)?.id;
    if (entryId) { router.replace(`/brew/prepare?preparationId=${encodeURIComponent(entryId)}`); return; }
    if (planId) {
      const resultId = new LocalBrewPreparationRepository().legacyResult(planId);
      if (resultId) { router.replace(`/journal/${encodeURIComponent(resultId)}`); return; }
      setError(copy.legacyMissing); return;
    }
    const brew = brewId ? new LocalBrewRepository().getById(brewId) : null;
    if (brew?.value?.sourceSuggestedPlanId && brew.value.executionStatus === "not_started") { setError(copy.legacyMissing); return; }
    setReady(true);
  }, 0); return () => window.clearTimeout(timer); }, [brewId, planId, router]);
  if (!ready) return error
    ? <main className="cm-nf"><p className="cm-nf-k">舊紀錄</p><h1>這份舊紀錄打不開。</h1><p className="cm-nf-s" role="status">{error}</p><Link className="cm-nf-go" href="/journal">回日誌</Link></main>
    : <main className="cm-nf"><p className="cm-nf-k" role="status">{copy.loading}</p></main>;
  return children;
}
