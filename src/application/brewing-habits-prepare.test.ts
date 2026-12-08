import { describe, expect, it } from "vitest";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { brewPlanSchema, brewRecipeSnapshotSchema } from "@/data/local-brew-schema";
import { createFullDemoFixtures } from "@/dev/demo-fixtures";
import type { BrewingHabits } from "@/domain/brewing-habits";
import { applyBrewingHabits } from "@/domain/brewing-habits-preparation";
import { preparationFromRecipe, resolveQuickPreparation, switchPreparationRecipe } from "./quick-preparation";

const at = "2026-11-25T00:00:00.000Z";
const recipe = (id: string) => recipeFixtures.find(item => item.id === id)!;
const gentle = recipe("gentle-start"), fourSix = recipe("four-six-method");
const habits: BrewingHabits = { grinderId: "comandante-c40", grind: { grinderId: "comandante-c40", format: "single", value: 24 }, dripper: "Kalita Wave 155", brewTemperatureMode: "iced", doseGrams: 18, updatedAt: at };

describe("Quick Prepare defaults from 沖煮習慣", () => {
  it("uses the recipe unchanged without habits", () => {
    const { createdAt: _a, ...withNull } = preparationFromRecipe(gentle, null).snapshot, { createdAt: _b, ...plain } = preparationFromRecipe(gentle).snapshot;
    void _a; void _b; expect(withNull).toEqual(plain);
    const { createdAt: _c, ...empty } = preparationFromRecipe(gentle, { updatedAt: at }).snapshot; void _c; expect(empty).toEqual(plain);
  });
  it("prefers habits over the recipe and keeps the recipe ratio", () => {
    const seed = preparationFromRecipe(gentle, habits), s = seed.snapshot;
    expect(s.doseGrams).toMatchObject({ value: 18, recipeDefault: 15, source: "user_override" });
    expect(s.totalWaterGrams.value).toBe(288);
    expect(s.dripper).toMatchObject({ value: "Kalita Wave 155", recipeDefault: "V60 02", source: "user_override" });
    expect(s.grind).toEqual(habits.grind);
    expect(s.equipment).toMatchObject({ grinderId: "comandante-c40", grinder: "Comandante C40", dripper: "Kalita Wave 155", grinderSetting: "24" });
    expect(s).toMatchObject({ brewTemperatureMode: "iced", iceGrams: 100 });
    expect(seed.plan).toMatchObject({ coffeeDose: { value: 18 }, dripper: { value: "Kalita Wave 155" }, grind: habits.grind, brewTemperatureMode: "iced", iceGrams: 100 });
    expect(s.steps.at(-1)?.targetWaterGrams).toBe(288);
    expect(brewRecipeSnapshotSchema.safeParse(s).success).toBe(true);
    expect(brewPlanSchema.safeParse(seed.plan).success).toBe(true);
  });
  it("applies a grinder without a setting, a custom grinder name, a stored ice amount and hot", () => {
    const grinderOnly = preparationFromRecipe(gentle, { grinderId: "timemore-c3", updatedAt: at }).snapshot;
    expect(grinderOnly.grind).toBeUndefined();
    expect(grinderOnly.equipment).toMatchObject({ grinderId: "timemore-c3", grinder: "Timemore C3" });
    const custom = preparationFromRecipe(gentle, { grind: { grinderId: "custom:My%20mill", format: "number", value: 3.5 }, updatedAt: at }).snapshot;
    expect(custom.equipment).toMatchObject({ grinderId: "custom:My%20mill", grinder: "My mill" });
    expect(preparationFromRecipe(gentle, { brewTemperatureMode: "iced", iceGrams: 60, updatedAt: at }).snapshot.iceGrams).toBe(60);
    const hot = preparationFromRecipe(gentle, { brewTemperatureMode: "hot", updatedAt: at }).snapshot;
    expect(hot.brewTemperatureMode).toBe("hot"); expect(hot.iceGrams).toBeUndefined();
  });
  it("a dose habit equal to the recipe keeps the recipe source", () => {
    expect(preparationFromRecipe(gentle, { doseGrams: 15, updatedAt: at }).snapshot.doseGrams.source).toBe("recipe_default");
  });
  it("user locks win over habits", () => {
    const seed = preparationFromRecipe(gentle);
    const locked = applyBrewingHabits(seed, habits, { dose: true, dripper: true, grinder: true, setting: true, temperatureMode: true });
    expect(locked.snapshot).toEqual(seed.snapshot);
    const waterLocked = applyBrewingHabits(seed, { doseGrams: 16, updatedAt: at }, { water: true }).snapshot;
    expect([waterLocked.doseGrams.value, waterLocked.totalWaterGrams.value]).toEqual([16, 240]);
  });
  it("does not apply a setting for a different locked grinder", () => {
    const seed = applyBrewingHabits(preparationFromRecipe(gentle), { grinderId: "timemore-c3", updatedAt: at });
    const result = applyBrewingHabits(seed, habits, { grinder: true }).snapshot;
    expect(result.equipment?.grinderId).toBe("timemore-c3"); expect(result.grind).toBeUndefined();
  });
  it("does not mutate its input", () => {
    const seed = preparationFromRecipe(gentle), before = structuredClone(seed);
    applyBrewingHabits(seed, habits);
    expect(seed).toEqual(before);
  });
  it("reuses a previous cup as it was; habits only fill a fresh recipe start", () => {
    const brew = { ...createFullDemoFixtures().brews[0], executionStatus: "completed" as const };
    expect(resolveQuickPreparation([brew], recipeFixtures, habits)?.snapshot).toEqual(brew.recipeSnapshot);
    expect(resolveQuickPreparation([], recipeFixtures, habits)?.snapshot.dripper.value).toBe("Kalita Wave 155");
  });
});

describe("Switching recipe: user lock > preference > recipe", () => {
  it("takes the new recipe plus habits when nothing is locked", () => {
    const next = switchPreparationRecipe(preparationFromRecipe(gentle), fourSix, { doseGrams: 22, updatedAt: at }).snapshot;
    expect([next.doseGrams.value, next.totalWaterGrams.value]).toEqual([22, 330]);
  });
  it("falls back to the recipe without habits", () => {
    const next = switchPreparationRecipe(preparationFromRecipe(gentle), fourSix).snapshot;
    expect([next.doseGrams.value, next.totalWaterGrams.value, next.dripper.value]).toEqual([20, 300, "V60 02"]);
  });
  it("keeps locked dose, water, dripper and hot/iced over habits and recipe", () => {
    const current = applyBrewingHabits(preparationFromRecipe(gentle), { doseGrams: 16, dripper: "Origami", brewTemperatureMode: "iced", iceGrams: 70, updatedAt: at });
    const next = switchPreparationRecipe(current, fourSix, habits, { dose: true, dripper: true, temperatureMode: true }).snapshot;
    expect(next.doseGrams.value).toBe(16);
    expect(next.totalWaterGrams.value).toBe(240); // 4:6's 1:15 ratio on the locked dose
    expect(next.dripper.value).toBe("Origami"); expect(next.equipment?.dripper).toBe("Origami");
    expect([next.brewTemperatureMode, next.iceGrams]).toEqual(["iced", 70]);
    const water = switchPreparationRecipe(current, fourSix, habits, { water: true }).snapshot;
    expect([water.doseGrams.value, water.totalWaterGrams.value]).toEqual([17.1, 256]);
  });
  it("keeps the on-screen grinder and setting, as before", () => {
    const current = applyBrewingHabits(preparationFromRecipe(gentle), { grind: { grinderId: "timemore-c3", format: "single", value: 15 }, updatedAt: at });
    const next = switchPreparationRecipe(current, fourSix, habits).snapshot;
    expect(next.grind).toEqual({ grinderId: "timemore-c3", format: "single", value: 15 });
    expect(next.equipment?.grinderId).toBe("timemore-c3");
  });
});
