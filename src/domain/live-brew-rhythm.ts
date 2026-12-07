import type { Brew, BrewStageResult } from "./types";
import type { TimelineStage } from "./live-brew-timeline";

/** Within ±1 s of the plan counts as on time. */
export const RHYTHM_TOLERANCE_SECONDS = 1;

export type RhythmStatus = "on_time" | "late" | "early" | "missing";
export interface StageRhythm {
  stageIndex: number;
  stageId: string;
  title: string;
  plannedStartSeconds: number;
  /** null when this stage has no recorded start (skipped, or the brew ended before it). */
  actualStartSeconds: number | null;
  /** actual − planned; positive = late. null when missing. */
  deltaSeconds: number | null;
  status: RhythmStatus;
}
export interface RhythmSummary { stages: StageRhythm[]; onTime: number; late: number; early: number; missing: number; }

/**
 * 這一杯 rhythm: per stage, planned vs actual start. Pure; pass actual starts in seconds since
 * 開始沖煮, indexed by stage id. Tolerance is inclusive (|Δ| ≤ 1 s is on time).
 */
export function rhythmDiff(planned: readonly Pick<TimelineStage, "index" | "id" | "title" | "startSeconds">[], actualStartById: Readonly<Record<string, number | null | undefined>>, toleranceSeconds = RHYTHM_TOLERANCE_SECONDS): RhythmSummary {
  const stages = planned.map((stage): StageRhythm => {
    const actual = actualStartById[stage.id];
    if (typeof actual !== "number" || !Number.isFinite(actual)) return { stageIndex: stage.index, stageId: stage.id, title: stage.title, plannedStartSeconds: stage.startSeconds, actualStartSeconds: null, deltaSeconds: null, status: "missing" };
    const delta = actual - stage.startSeconds;
    return { stageIndex: stage.index, stageId: stage.id, title: stage.title, plannedStartSeconds: stage.startSeconds, actualStartSeconds: actual, deltaSeconds: delta, status: delta > toleranceSeconds ? "late" : delta < -toleranceSeconds ? "early" : "on_time" };
  });
  const count = (status: RhythmStatus) => stages.filter(stage => stage.status === status).length;
  return { stages, onTime: count("on_time"), late: count("late"), early: count("early"), missing: count("missing") };
}

/**
 * Actual stage starts from a saved Brew, in seconds since its startedAt (wall clock).
 * Limitation: pauses are only stored as one total, so a stage after a pause reads late by the
 * pause length; returns null for every stage when the brew never started.
 */
export function actualStageStarts(brew: Pick<Brew, "startedAt">, results: readonly Pick<BrewStageResult, "stageId" | "actualStartedAt">[]): Record<string, number | null> {
  const started = brew.startedAt ? Date.parse(brew.startedAt) : Number.NaN;
  const starts: Record<string, number | null> = {};
  for (const result of results) {
    const at = Date.parse(result.actualStartedAt);
    starts[result.stageId] = Number.isFinite(started) && Number.isFinite(at) ? (at - started) / 1000 : null;
  }
  return starts;
}
