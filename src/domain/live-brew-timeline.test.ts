import { describe, expect, it } from "vitest";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { createBrewPlan, createQuickPrepareDefaults } from "@/application/brew-factory";
import { adjacentStageStart, buildLiveBrewTimeline, DEFAULT_POUR_SECONDS, formatCountdown, formatElapsed, liveBrewStateAt, pourPathProgress, segmentFillFraction, type TimelineStageInput } from "./live-brew-timeline";
import { actualStageStarts, rhythmDiff } from "./live-brew-rhythm";

// The design's 4:6 run: 5 stages every 45 s, 10 s pours, 60 g steps, 3:30 total.
const design: TimelineStageInput[] = [60, 120, 180, 240, 300].map((grams, index) => ({ id: `s${index + 1}`, order: index + 1, title: `第 ${index + 1} 段`, targetWaterGrams: grams, targetDurationSeconds: index < 4 ? 45 : 30, pourMethod: "circle" }));
const timeline = buildLiveBrewTimeline(design, { expectedTotalSeconds: 210 });

describe("buildLiveBrewTimeline", () => {
  it("derives start, pour, add-grams and totals", () => {
    expect(timeline.stages.map(stage => stage.startSeconds)).toEqual([0, 45, 90, 135, 180]);
    expect(timeline.stages.map(stage => stage.pourSeconds)).toEqual([10, 10, 10, 10, 10]);
    expect(timeline.stages.every(stage => stage.pourSecondsSource === "default")).toBe(true);
    expect(timeline.stages.map(stage => stage.addGrams)).toEqual([60, 60, 60, 60, 60]);
    expect(timeline).toMatchObject({ totalSeconds: 210, lastPourEndSeconds: 190, totalWaterGrams: 300 });
  });
  it("builds proportional segments with the pour sub-portion", () => {
    expect(timeline.segments[0]).toEqual({ stageIndex: 0, startFraction: 0, widthFraction: 45 / 210, pourFraction: 10 / 45 });
    expect(timeline.segments[4]).toEqual({ stageIndex: 4, startFraction: 180 / 210, widthFraction: 30 / 210, pourFraction: 10 / 30 });
    expect(timeline.segments.reduce((sum, segment) => sum + segment.widthFraction, 0)).toBeCloseTo(1, 10);
  });
  it("sorts by order, uses explicit pour seconds and clamps a pour to its stage", () => {
    const built = buildLiveBrewTimeline([
      { id: "b", order: 2, title: "B", targetWaterGrams: 100, targetDurationSeconds: 6 },
      { id: "a", order: 1, title: "A", targetWaterGrams: 40, targetDurationSeconds: 30, pourSeconds: 15 },
    ]);
    expect(built.stages.map(stage => [stage.id, stage.startSeconds, stage.pourSeconds, stage.pourSecondsSource, stage.addGrams])).toEqual([["a", 0, 15, "stage", 40], ["b", 30, 6, "default", 60]]);
    expect(built.totalSeconds).toBe(36);
  });
  it("falls back to a 10 s pour-only stage without durations", () => {
    const built = buildLiveBrewTimeline([{ id: "a", order: 1, title: "A", targetWaterGrams: 50 }, { id: "b", order: 2, title: "B", targetWaterGrams: 100, targetDurationSeconds: Number.NaN }]);
    expect(built.stages.map(stage => [stage.startSeconds, stage.durationSeconds, stage.pourSeconds])).toEqual([[0, DEFAULT_POUR_SECONDS, 10], [10, 10, 10]]);
    expect(built.segments.map(segment => segment.pourFraction)).toEqual([1, 1]);
  });
  it("stretches the last stage to the recipe total but never shrinks below the stages", () => {
    expect(buildLiveBrewTimeline(design, { expectedTotalSeconds: 240 }).stages[4]).toMatchObject({ durationSeconds: 60, endSeconds: 240 });
    expect(buildLiveBrewTimeline(design, { expectedTotalSeconds: 100 }).totalSeconds).toBe(210);
  });
  it("handles an empty plan", () => {
    const empty = buildLiveBrewTimeline([]);
    expect(empty).toEqual({ stages: [], segments: [], totalSeconds: 0, lastPourEndSeconds: 0, totalWaterGrams: 0 });
    expect(liveBrewStateAt(empty, -1).phase).toBe("align");
    expect(liveBrewStateAt(empty, 0)).toMatchObject({ phase: "done", stage: null, playheadFraction: 0 });
  });
  it("works from a real BrewPlan", () => {
    const fourSix = recipeFixtures.find(recipe => recipe.id === "four-six-method")!;
    const { plan } = createBrewPlan(fourSix, createQuickPrepareDefaults(fourSix));
    const built = buildLiveBrewTimeline(plan.stages, { expectedTotalSeconds: plan.expectedTotalTime });
    expect(built.stages.map(stage => stage.startSeconds)).toEqual([0, 40, 90, 130, 160]);
    expect(built.totalSeconds).toBe(210);
    expect(built.stages[0].pourPath).toBeDefined();
  });
});

describe("liveBrewStateAt — the design's nine states", () => {
  it("0 / 0b · aligning before start", () => {
    expect(liveBrewStateAt(timeline, -4)).toMatchObject({ phase: "align", playheadFraction: 0, nextStage: { id: "s1", addGrams: 60 } });
    expect(liveBrewStateAt(timeline, Number.NaN).phase).toBe("align");
  });
  it("1 · first pour: +60 g, countdown to pour end, path progress", () => {
    expect(liveBrewStateAt(timeline, 4)).toMatchObject({ phase: "pour", stageIndex: 0, addGrams: 60, targetWaterGrams: 60, pourSecondsLeft: 6, pourProgress: 0.4, nextStage: { id: "s2" } });
    expect(liveBrewStateAt(timeline, 0)).toMatchObject({ phase: "pour", pourProgress: 0, pourSecondsLeft: 10 });
  });
  it("2 · waiting counts down to the next stage", () => {
    expect(liveBrewStateAt(timeline, 28)).toMatchObject({ phase: "wait", stageIndex: 0, nextStage: { id: "s2", targetWaterGrams: 120 }, nextStageInSeconds: 17, nextAddGrams: 60, precueSecond: null });
    expect(liveBrewStateAt(timeline, 10).phase).toBe("wait");
  });
  it("3 · precue is the last 3 s, ticking 3, 2, 1", () => {
    expect(liveBrewStateAt(timeline, 41.9).phase).toBe("wait");
    expect(liveBrewStateAt(timeline, 42)).toMatchObject({ phase: "precue", precueSecond: 3 });
    expect(liveBrewStateAt(timeline, 42.6)).toMatchObject({ phase: "precue", precueSecond: 3 });
    expect(liveBrewStateAt(timeline, 43.5)).toMatchObject({ phase: "precue", precueSecond: 2 });
    expect(liveBrewStateAt(timeline, 44.99)).toMatchObject({ phase: "precue", precueSecond: 1 });
    expect(liveBrewStateAt(timeline, 45)).toMatchObject({ phase: "pour", stageIndex: 1 });
  });
  it("4 · second pour moves the target from 60 to 120", () => {
    expect(liveBrewStateAt(timeline, 50)).toMatchObject({ phase: "pour", stageIndex: 1, addGrams: 60, targetWaterGrams: 120, pourSecondsLeft: 5, pourProgress: 0.5 });
  });
  it("6 · drain after the last pour until the user says it drained", () => {
    expect(liveBrewStateAt(timeline, 200)).toMatchObject({ phase: "drain", stageIndex: 4, drainingForSeconds: 10 });
    expect(liveBrewStateAt(timeline, 400)).toMatchObject({ phase: "drain", drainingForSeconds: 210, playheadFraction: 1 });
  });
  it("7 · done once completedAt is reached, reporting the brew time", () => {
    expect(liveBrewStateAt(timeline, 220, { completedAtSeconds: 214 })).toMatchObject({ phase: "done", totalElapsedSeconds: 214, stageIndex: 4 });
    expect(liveBrewStateAt(timeline, 200, { completedAtSeconds: 214 }).phase).toBe("drain");
    expect(liveBrewStateAt(timeline, 100, { completedAtSeconds: null }).phase).not.toBe("done");
  });
  it("moves the playhead continuously", () => {
    expect(liveBrewStateAt(timeline, 105).playheadFraction).toBeCloseTo(0.5, 10);
    expect(liveBrewStateAt(timeline, 105.5).playheadFraction).toBeGreaterThan(liveBrewStateAt(timeline, 105).playheadFraction);
  });
});

describe("Helpers", () => {
  it("pour path progress spans exactly pourSeconds", () => {
    const stage = timeline.stages[1];
    expect([44, 45, 47.5, 55, 60].map(t => pourPathProgress(stage, t))).toEqual([0, 0, 0.25, 1, 1]);
    expect(pourPathProgress({ startSeconds: 5, pourSeconds: 0 }, 4)).toBe(0);
    expect(pourPathProgress({ startSeconds: 5, pourSeconds: 0 }, 5)).toBe(1);
  });
  it("segment fill is continuous within the stage", () => {
    expect([0, 22.5, 45, 50].map(t => segmentFillFraction(timeline.stages[0], t))).toEqual([0, 0.5, 1, 1]);
  });
  it("上一段／下一段 jump to stage starts and clamp at the ends", () => {
    expect(adjacentStageStart(timeline, 50, 1)).toBe(90);
    expect(adjacentStageStart(timeline, 50, -1)).toBe(0);
    expect(adjacentStageStart(timeline, 5, -1)).toBe(0);
    expect(adjacentStageStart(timeline, 200, 1)).toBe(180);
    expect(adjacentStageStart(timeline, -3, 1)).toBe(0);
    expect(adjacentStageStart(buildLiveBrewTimeline([]), 3, 1)).toBe(0);
  });
  it("formats countdowns up and elapsed time down", () => {
    expect([formatCountdown(17), formatCountdown(16.2), formatCountdown(0.0000001), formatCountdown(-3), formatCountdown(75)]).toEqual(["0:17", "0:17", "0:00", "0:00", "1:15"]);
    expect([formatElapsed(214.9), formatElapsed(-1), formatElapsed(59.99)]).toEqual(["3:34", "0:00", "0:59"]);
  });
});

describe("rhythmDiff (這一杯)", () => {
  it("classifies late, early and on time with an inclusive ±1 s tolerance", () => {
    const result = rhythmDiff(timeline.stages, { s1: 0, s2: 46, s3: 92.5, s4: 133, s5: null });
    expect(result.stages.map(stage => [stage.status, stage.deltaSeconds])).toEqual([["on_time", 0], ["on_time", 1], ["late", 2.5], ["early", -2], ["missing", null]]);
    expect(result).toMatchObject({ onTime: 2, late: 1, early: 1, missing: 1 });
    expect(rhythmDiff(timeline.stages, { s2: 44 }).stages[1].status).toBe("on_time");
    expect(rhythmDiff(timeline.stages, { s2: 43.9 }).stages[1].status).toBe("early");
  });
  it("accepts a custom tolerance and an empty plan", () => {
    expect(rhythmDiff(timeline.stages, { s3: 92.5 }, 3).stages[2].status).toBe("on_time");
    expect(rhythmDiff([], {})).toEqual({ stages: [], onTime: 0, late: 0, early: 0, missing: 0 });
  });
  it("reads actual starts from saved stage results", () => {
    const startedAt = "2026-11-25T08:00:00.000Z", at = (seconds: number) => new Date(Date.parse(startedAt) + seconds * 1000).toISOString();
    expect(actualStageStarts({ startedAt }, [{ stageId: "s1", actualStartedAt: at(0) }, { stageId: "s2", actualStartedAt: at(47) }])).toEqual({ s1: 0, s2: 47 });
    expect(actualStageStarts({ startedAt: null }, [{ stageId: "s1", actualStartedAt: at(0) }])).toEqual({ s1: null });
    expect(rhythmDiff(timeline.stages, actualStageStarts({ startedAt }, [{ stageId: "s2", actualStartedAt: at(47) }])).stages[1]).toMatchObject({ status: "late", deltaSeconds: 2 });
  });
});
