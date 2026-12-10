import { demoPourTrace } from "./demo-pour-traces";
import { effectivePourMethod } from "./pour-method";
import type { PourMethod, PourPathPlaybackProps, RecipeStep } from "./types";

type PlaybackStep = Pick<RecipeStep, "pourMethod" | "pattern" | "pourPath">;

/** 繞著倒的手法（或沒寫手法的一般注水）要放真人描下來的路線；中心定點、硬幣小圈、戳洞、滴濾不是一條路線。 */
const TRACEABLE: ReadonlySet<PourMethod | undefined> = new Set<PourMethod | undefined>(["circle", "outward", "inward", undefined]);

/** 這一段是第幾次倒水（從 0 算，滴濾不算）。 */
export function pourIndexOf(steps: readonly PlaybackStep[], stageIndex: number): number {
  return steps.slice(0, Math.max(0, stageIndex)).filter((step) => effectivePourMethod(step) !== "drain" && step.pattern !== "immersion").length;
}

/**
 * pourIndex 給了，而這一段沒有自己描過的路線時，用示範影片裡同一次倒水的真實路線，
 * 不再退回畫出來的示意圖。
 */
export function createPourPathPlaybackProps(
  step: PlaybackStep | undefined,
  elapsedSeconds: number,
  pourIndex?: number,
): PourPathPlaybackProps {
  const method = step ? effectivePourMethod(step) : undefined;
  const fallback = step && !step.pourPath && pourIndex !== undefined && step.pattern !== "immersion" && TRACEABLE.has(method)
    ? demoPourTrace(pourIndex) : undefined;
  const pourPath = step?.pourPath ?? fallback;
  return {
    method,
    ...(pourPath && { pourPath }),
    elapsedSeconds: Math.max(0, Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0),
  };
}
