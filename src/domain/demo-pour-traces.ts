import fourSixMethodTrace from "../../tools/pour-trace/samples/4-6-method.json";
import type { PourPath } from "./types";

/**
 * 從示範影片逐 0.1 秒描下來的真實注水落點（tools/pour-trace/samples，4:6 的五次倒水；原型 v46 live.js 的 TR 也是這份）。
 * 配方的某一段自己沒有描過的路線時，用這裡同一次序的那一條（超過五次就用最後一條），
 * 讓沖煮畫面上的光點走的是真人倒過的路，不是畫出來的示意圖。
 */
export const DEMO_POUR_TRACES: readonly PourPath[] = fourSixMethodTrace.steps.map(({ pourPath }) => ({
  version: 1,
  points: pourPath.points.map(({ t, x, y }) => ({ t, x, y })),
}));

/** 第 pourIndex 次倒水（從 0 算）要用的示範路線。 */
export function demoPourTrace(pourIndex: number): PourPath | undefined {
  if (pourIndex < 0 || DEMO_POUR_TRACES.length === 0) return undefined;
  return DEMO_POUR_TRACES[Math.min(pourIndex, DEMO_POUR_TRACES.length - 1)];
}
