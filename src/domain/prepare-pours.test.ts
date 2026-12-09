import { describe, expect, it } from "vitest";
import type { RecipeStep } from "./types";
import { addPour, poursMatch, removePour, restorePours } from "./prepare-pours";

const step = (id: string, order: number, water: number, duration?: number): RecipeStep => ({ id, order, title: id, targetWaterGrams: water, instruction: "", ...(duration !== undefined && { durationSeconds: duration }) });
const two = [step("bloom", 0, 45, 40), step("main", 1, 240, 90)];

describe("prepare pours", () => {
  it("adds a pour before the last one at the midpoint, splitting the last duration", () => {
    const next = addPour(two, "p1");
    expect(next.map(s => [s.id, s.order, s.targetWaterGrams, s.durationSeconds])).toEqual([["bloom", 0, 45, 40], ["p1", 1, 145, 45], ["main", 2, 240, 45]]);
  });
  it("removes the second-to-last pour but keeps at least two", () => {
    const three = addPour(two, "p1");
    expect(removePour(three).map(s => [s.id, s.targetWaterGrams, s.durationSeconds])).toEqual([["bloom", 45, 40], ["main", 240, 90]]);
    expect(removePour(two)).toBe(two);
  });
  it("restores the recipe's pours scaled to the current water", () => {
    const restored = restorePours(two, 240, 300);
    expect(restored.map(s => s.targetWaterGrams)).toEqual([56.25, 300]);
    expect(poursMatch(restored, restorePours(two, 240, 300))).toBe(true);
    expect(poursMatch(addPour(restored, "x"), restored)).toBe(false);
  });
});
