import type { BrewStage } from "./types";

/**
 * Live Brew v2 timing model (design/live-brew-v2). Pure: no clock, no DOM. The UI owns the clock
 * (performance.now(), frozen while paused) and passes elapsed seconds since "開始沖煮".
 *
 * Grams are always targets, never measurements: there is no scale.
 */

/** A pour that has no explicit length lasts this long (4:6 default in the design). */
export const DEFAULT_POUR_SECONDS = 10;
/** The last seconds of a wait are the 預備 cue (warm colour, pulse, vibrate, voice). */
export const PRECUE_SECONDS = 3;

/** BrewStage plus an optional explicit pour length, should the schema gain one later. */
export type TimelineStageInput = Pick<BrewStage, "id" | "order" | "title" | "targetWaterGrams" | "targetDurationSeconds" | "pourMethod" | "pourPath"> & { pourSeconds?: number };

export interface TimelineStage {
  index: number;
  id: string;
  order: number;
  title: string;
  startSeconds: number;
  /** Seconds this stage occupies on the timeline: its pour plus the wait before the next stage. */
  durationSeconds: number;
  endSeconds: number;
  pourSeconds: number;
  /** "stage" when the recipe gave the pour length; "default" when DEFAULT_POUR_SECONDS (clamped) was used. */
  pourSecondsSource: "stage" | "default";
  /** Cumulative target on the scale at the end of this stage. */
  targetWaterGrams: number;
  /** Water added in this stage (cumulative target minus the previous one). */
  addGrams: number;
  pourMethod?: BrewStage["pourMethod"];
  pourPath?: BrewStage["pourPath"];
}

export interface TimelineSegment {
  stageIndex: number;
  /** Left edge and width as fractions (0–1) of the whole timeline. */
  startFraction: number;
  widthFraction: number;
  /** The brighter pour part, as a fraction (0–1) of this segment's width. */
  pourFraction: number;
}

export interface LiveBrewTimeline {
  stages: TimelineStage[];
  segments: TimelineSegment[];
  /** Planned total (recipe time); at least the sum of the stage durations. */
  totalSeconds: number;
  /** When the last pour is planned to finish; draining starts here. */
  lastPourEndSeconds: number;
  totalWaterGrams: number;
}

const finitePositive = (value: number | undefined): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Builds the timeline from a BrewPlan's stages (sorted by order).
 * - Stage length: targetDurationSeconds; without it, the stage is just its pour.
 * - Pour length: explicit pourSeconds; else DEFAULT_POUR_SECONDS; never longer than the stage.
 * - startSeconds: running sum of the previous stage lengths.
 */
export function buildLiveBrewTimeline(input: readonly TimelineStageInput[], options: { expectedTotalSeconds?: number; defaultPourSeconds?: number } = {}): LiveBrewTimeline {
  const fallbackPour = finitePositive(options.defaultPourSeconds) ? options.defaultPourSeconds : DEFAULT_POUR_SECONDS;
  const ordered = [...input].sort((a, b) => a.order - b.order);
  let cursor = 0, previousGrams = 0;
  const stages = ordered.map((stage, index): TimelineStage => {
    const explicitPour = finitePositive(stage.pourSeconds);
    const durationSeconds = finitePositive(stage.targetDurationSeconds) ? stage.targetDurationSeconds : explicitPour ? stage.pourSeconds! : fallbackPour;
    const pourSeconds = Math.min(durationSeconds, explicitPour ? stage.pourSeconds! : fallbackPour);
    const timelineStage: TimelineStage = {
      index, id: stage.id, order: stage.order, title: stage.title,
      startSeconds: cursor, durationSeconds, endSeconds: cursor + durationSeconds,
      pourSeconds, pourSecondsSource: explicitPour ? "stage" : "default",
      targetWaterGrams: stage.targetWaterGrams, addGrams: stage.targetWaterGrams - previousGrams,
      ...(stage.pourMethod && { pourMethod: stage.pourMethod }), ...(stage.pourPath && { pourPath: stage.pourPath }),
    };
    cursor += durationSeconds; previousGrams = stage.targetWaterGrams;
    return timelineStage;
  });
  const totalSeconds = Math.max(cursor, finitePositive(options.expectedTotalSeconds) ? options.expectedTotalSeconds : 0);
  // The last stage stretches to the planned total so the bar has no gap.
  const last = stages.at(-1);
  if (last && totalSeconds > last.endSeconds) { last.durationSeconds = totalSeconds - last.startSeconds; last.endSeconds = totalSeconds; }
  const segments = stages.map((stage): TimelineSegment => ({
    stageIndex: stage.index,
    startFraction: totalSeconds > 0 ? stage.startSeconds / totalSeconds : 0,
    widthFraction: totalSeconds > 0 ? stage.durationSeconds / totalSeconds : 0,
    pourFraction: stage.durationSeconds > 0 ? stage.pourSeconds / stage.durationSeconds : 0,
  }));
  return { stages, segments, totalSeconds, lastPourEndSeconds: last ? last.startSeconds + last.pourSeconds : 0, totalWaterGrams: last?.targetWaterGrams ?? 0 };
}

export type LiveBrewPhase = "align" | "pour" | "wait" | "precue" | "drain" | "done";

interface StateBase { elapsedSeconds: number; playheadFraction: number; }
export type LiveBrewState =
  | (StateBase & { phase: "align"; nextStage: TimelineStage | null })
  | (StateBase & { phase: "pour"; stageIndex: number; stage: TimelineStage; addGrams: number; targetWaterGrams: number; pourSecondsLeft: number; pourProgress: number; nextStage: TimelineStage | null })
  | (StateBase & { phase: "wait" | "precue"; stageIndex: number; stage: TimelineStage; nextStage: TimelineStage; nextStageInSeconds: number; nextAddGrams: number; precueSecond: number | null })
  | (StateBase & { phase: "drain"; stageIndex: number; stage: TimelineStage; drainingForSeconds: number })
  | (StateBase & { phase: "done"; stageIndex: number; stage: TimelineStage | null; totalElapsedSeconds: number });

/**
 * State at `elapsedSeconds` since 開始沖煮. Negative or non-finite elapsed = still aligning.
 * There is no sensor for "drained": the brew is done only when the user says so, so pass
 * `completedAtSeconds` (elapsed at that tap); until then the model stays in "drain".
 */
export function liveBrewStateAt(timeline: LiveBrewTimeline, elapsedSeconds: number, options: { completedAtSeconds?: number | null } = {}): LiveBrewState {
  const t = Number.isFinite(elapsedSeconds) ? elapsedSeconds : -1;
  const playheadFraction = timeline.totalSeconds > 0 ? clamp01(t / timeline.totalSeconds) : 0;
  const stages = timeline.stages;
  if (t < 0) return { phase: "align", elapsedSeconds: t, playheadFraction: 0, nextStage: stages[0] ?? null };
  const completedAt = options.completedAtSeconds;
  if (!stages.length || (typeof completedAt === "number" && Number.isFinite(completedAt) && t >= completedAt)) {
    const end = typeof completedAt === "number" && Number.isFinite(completedAt) ? Math.min(t, completedAt) : t;
    return { phase: "done", elapsedSeconds: t, playheadFraction, stageIndex: Math.max(0, stages.length - 1), stage: stages.at(-1) ?? null, totalElapsedSeconds: end };
  }
  let index = stages.length - 1;
  while (index > 0 && t < stages[index].startSeconds) index--;
  const stage = stages[index], into = t - stage.startSeconds, next = stages[index + 1] ?? null;
  if (into < stage.pourSeconds) {
    return { phase: "pour", elapsedSeconds: t, playheadFraction, stageIndex: index, stage, addGrams: stage.addGrams, targetWaterGrams: stage.targetWaterGrams, pourSecondsLeft: stage.pourSeconds - into, pourProgress: pourPathProgress(stage, t), nextStage: next };
  }
  if (next) {
    const left = next.startSeconds - t, precue = left <= PRECUE_SECONDS;
    return { phase: precue ? "precue" : "wait", elapsedSeconds: t, playheadFraction, stageIndex: index, stage, nextStage: next, nextStageInSeconds: left, nextAddGrams: next.addGrams, precueSecond: precue ? Math.max(1, Math.ceil(left - 1e-9)) : null };
  }
  return { phase: "drain", elapsedSeconds: t, playheadFraction, stageIndex: index, stage, drainingForSeconds: t - (stage.startSeconds + stage.pourSeconds) };
}

/** 0–1 along this stage's pour path: the whole path takes exactly pourSeconds. */
export function pourPathProgress(stage: Pick<TimelineStage, "startSeconds" | "pourSeconds">, elapsedSeconds: number): number {
  if (!(stage.pourSeconds > 0)) return elapsedSeconds >= stage.startSeconds ? 1 : 0;
  return clamp01((elapsedSeconds - stage.startSeconds) / stage.pourSeconds);
}

/** 0–1 fill of one timeline segment at `elapsedSeconds` (continuous, not stepped). */
export function segmentFillFraction(stage: Pick<TimelineStage, "startSeconds" | "durationSeconds">, elapsedSeconds: number): number {
  return stage.durationSeconds > 0 ? clamp01((elapsedSeconds - stage.startSeconds) / stage.durationSeconds) : elapsedSeconds >= stage.startSeconds ? 1 : 0;
}

/** Start of the stage before/after the current one, for the 上一段／下一段 buttons (clamped to the ends). */
export function adjacentStageStart(timeline: LiveBrewTimeline, elapsedSeconds: number, direction: -1 | 1): number {
  const stages = timeline.stages;
  if (!stages.length) return 0;
  let index = stages.length - 1;
  while (index > 0 && elapsedSeconds < stages[index].startSeconds) index--;
  if (elapsedSeconds < 0) index = direction > 0 ? -1 : 0;
  const target = Math.min(stages.length - 1, Math.max(0, index + direction));
  return stages[target].startSeconds;
}

/** m:ss rounding up — for countdowns, so "0:01" shows until the moment it hits zero. */
export function formatCountdown(seconds: number): string {
  const value = Math.max(0, Math.ceil(seconds - 1e-6));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}
/** m:ss rounding down — for elapsed times. */
export function formatElapsed(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}
