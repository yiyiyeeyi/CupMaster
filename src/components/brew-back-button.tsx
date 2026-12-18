"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BrewService } from "@/application/brew-service";
import { SuggestedPlanService } from "@/application/suggested-plan-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalSuggestedPlanRepository } from "@/repositories/local-suggested-plan-repository";
import { guidedBrewCopy as copy } from "./guided-brew-copy";
import styles from "./brew-return-dialog.module.css";

export function BrewBackButton({ brewId, onLeaving, backTo }: { brewId: string; onLeaving?: () => void; backTo?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (confirming) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirming]);

  function leave(clearExecution: boolean) {
    if (lock.current) return;
    lock.current = true;
    const repository = new LocalBrewRepository();
    const read = repository.getById(brewId);
    if (!read.ok || !read.value) {
      setError(copy.returnFailed);
      lock.current = false;
      return;
    }
    const brew = read.value;
    if (brew.executionStatus === "in_progress" || brew.executionStatus === "paused") {
      if (!clearExecution) { setConfirming(true); lock.current = false; return; }
      const reset = new BrewService(repository).restartBrewSession(brewId, brew.executionRun ?? 1);
      if (!reset.ok) { setError(`${copy.returnFailed} ${reset.message}`); lock.current = false; return; }
      onLeaving?.();
      if (brew.sourceSuggestedPlanId) {
        const sync = new SuggestedPlanService(repository, new LocalSuggestedPlanRepository())
          .repairSuggestedPlanState(brew.sourceSuggestedPlanId);
        if (!sync.ok) { setError(copy.planResetSyncFailed); lock.current = false; return; }
      }
    } else if (brew.executionStatus !== "not_started") {
      setConfirming(false);
      router.push(`/brew/${brewId}/complete`);
      lock.current = false;
      return;
    }
    if (brew.executionStatus === "not_started") onLeaving?.();
    router.push(backTo ?? `/brew/${brewId}/prepare`);
  }

  return <>
    <button aria-label={copy.backToPrepare} className="back-link" onClick={() => { setError(null); leave(false); }} type="button">←</button>
    {/* 跟暫停時的選單同一個樣子：從下面上來，深色玻璃，兩行選項，不用黑白兩顆按鈕 */}
    <dialog className={styles.dialog} ref={dialog} onCancel={() => setConfirming(false)} onClose={() => setConfirming(false)} onClick={(event) => { if (event.target === event.currentTarget) setConfirming(false); }} aria-labelledby="brew-return-question">
      <div className={styles.sheet}>
        <h2 id="brew-return-question">{copy.returnQuestion}</h2>
        {error && <p role="alert">{error}</p>}
        <button className={styles.first} onClick={() => { setConfirming(false); setError(null); }} type="button" autoFocus>{copy.returnNo}<span aria-hidden="true">›</span></button>
        <button onClick={() => leave(true)} type="button">{copy.returnYes}<span>{copy.returnYesNote}</span></button>
      </div>
    </dialog>
    {!confirming && error && <span role="alert">{error}</span>}
  </>;
}
