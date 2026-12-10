import { describe, expect, it } from "vitest";
import { DEMO_POUR_TRACES } from "./demo-pour-traces";
import { createPourPathPlaybackProps, pourIndexOf } from "./pour-path";
import type { RecipeStep } from "./types";

const step = (pourMethod: RecipeStep["pourMethod"]): RecipeStep => ({ id: "s", order: 0, title: "Pour", targetWaterGrams: 100, instruction: "", ...(pourMethod && { pourMethod }) });

describe("pour path playback", () => {
  it("uses the real traced pour for that pour number when the step has none", () => {
    expect(createPourPathPlaybackProps(step("circle"), 1, 0).pourPath).toBe(DEMO_POUR_TRACES[0]);
    expect(createPourPathPlaybackProps(step(undefined), 1, 2).pourPath).toBe(DEMO_POUR_TRACES[2]);
    expect(createPourPathPlaybackProps(step("circle"), 1, 99).pourPath).toBe(DEMO_POUR_TRACES[DEMO_POUR_TRACES.length - 1]);
  });

  it("keeps a step's own trace, and draws no route for point pours or drain", () => {
    const own = { version: 1 as const, points: [{ t: 0, x: 0, y: 0 }] };
    expect(createPourPathPlaybackProps({ ...step("circle"), pourPath: own }, 1, 0).pourPath).toBe(own);
    for (const method of ["center", "coin", "excavate", "drain"] as const) expect(createPourPathPlaybackProps(step(method), 1, 0).pourPath).toBeUndefined();
    expect(createPourPathPlaybackProps(step("circle"), 1).pourPath).toBeUndefined();
  });

  it("counts pours without the drain steps", () => {
    const steps = [step("circle"), step("drain"), step("circle"), step("circle")];
    expect(pourIndexOf(steps, 0)).toBe(0);
    expect(pourIndexOf(steps, 2)).toBe(1);
    expect(pourIndexOf(steps, 3)).toBe(2);
  });

  it("keeps every traced point inside the filter", () => {
    for (const trace of DEMO_POUR_TRACES) for (const p of trace.points) expect(Math.hypot(p.x, p.y)).toBeLessThan(0.8);
  });
});
