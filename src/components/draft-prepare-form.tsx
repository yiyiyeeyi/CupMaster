"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Brew, Recipe } from "@/domain";
import { BrewPreparationService } from "@/application/brew-preparation-service";
import { switchPreparationRecipe, type PreparationSeed } from "@/application/quick-preparation";
import { isFreeBrew } from "@/domain/free-brew";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { PreparationControls } from "./preparation-controls";
import { PrepareTopBar } from "./brew-preparation-form";
import { Button } from "../../design/base-ui/components/Button";
import "./prepare-v46.css";
import "./draft-prepare-v46.css";

type State = { status: "loading" } | { status: "missing" } | { status: "ready"; brew: Brew; seed: PreparationSeed; error?: string };

/** 還沒開始的這杯：回到同一個準備畫面（原型 v46 從沖煮往回滑就是準備頁），改好再開始。 */
export function DraftPrepareForm({ brewId, recipes = [] }: { brewId: string; recipes?: Recipe[] }) {
  const router = useRouter(), lock = useRef(false);
  const [service] = useState(() => new BrewPreparationService(new LocalBrewRepository(), new LocalBrewPreparationRepository()));
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const read = service.loadDraft(brewId);
      if (read.ok && isFreeBrew(read.brew)) { router.replace("/brew/free"); return; }
      setState(read.ok ? { status: "ready", brew: read.brew, seed: read.seed } : { status: "missing" });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [brewId, router, service]);

  if (state.status === "loading") return <main className="cm-draft"><p role="status" className="cm-draft-sub">正在讀取這杯…</p></main>;
  if (state.status === "missing") return <main className="cm-draft"><h1 className="cm-draft-title">找不到這杯</h1><Link className="cm-draft-link" href="/brew/prepare">回到準備 →</Link></main>;
  const { brew, seed } = state;
  if (brew.executionStatus !== "not_started") return <main className="cm-draft"><h1 className="cm-draft-title">{brew.executionStatus === "completed" ? "這杯已經沖完了" : "這杯已經開始了"}</h1>
    <Link className="cm-draft-link" href={brew.executionStatus === "completed" ? `/journal/${encodeURIComponent(brew.id)}` : `/brew/${encodeURIComponent(brew.id)}`}>{brew.executionStatus === "completed" ? "看這一杯 →" : "回去繼續沖 →"}</Link></main>;

  const setSeed = (next: PreparationSeed) => setState(current => current.status === "ready" ? { ...current, seed: next, error: undefined } : current);
  const available = recipes.length ? recipes : [];
  function restart() {
    if (lock.current) return; lock.current = true;
    const result = service.updateDraft(brew.id, seed);
    if (result.ok) { router.push(`/brew/${encodeURIComponent(brew.id)}`); return; }
    setState(current => current.status === "ready" ? { ...current, error: result.message } : current); lock.current = false;
  }
  return <main className="cm-prep">
    <PrepareTopBar back="/brew/prepare" title={seed.snapshot.bean?.name ?? seed.snapshot.title} />
    <form onSubmit={event => { event.preventDefault(); restart(); }}>
      <PreparationControls key={seed.plan.sourceRecipeId + ":" + seed.snapshot.sourceRecipeVersion} seed={seed} onChange={setSeed} recipes={available} onRecipe={selected => setSeed(switchPreparationRecipe(seed, selected))} />
      <div className="cm-prep-pad cm-prep-notes-area">
        {state.error && <p className="cm-prep-error" role="alert">{state.error}</p>}
      </div>
      <div className="cm-prep-fade" aria-hidden="true" />
      <Button type="submit" size="lg" block className="cm-prep-cta">再開始<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5" /></svg></Button>
    </form>
  </main>;
}
