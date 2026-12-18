import type { Brew, Recipe } from "@/domain";
import { synchronizePreparation, type BrewPreparation } from "@/domain/brew-preparation";
import { sortRecipesForExperience } from "@/domain/recipe-utils";
import type { BrewRepository } from "@/repositories/brew-repository";
import { createBrewPlan, createQuickPrepareDefaults } from "./brew-factory";
import type { BrewingHabits } from "@/domain/brewing-habits";
import { applyBrewingHabits, type PreparationLocks } from "@/domain/brewing-habits-preparation";
import { applyPrepareAmounts } from "@/domain/prepare-amount-application";
import { isFreeBrew } from "@/domain/free-brew";
import { amountRatio } from "@/domain/prepare-amounts";

export interface PreparationSeed extends BrewPreparation { sourcePreparationId?: string; }
export function beginnerRecipe(recipes: Recipe[]) {
  return recipes.find(recipe => recipe.id === "gentle-start") ?? sortRecipesForExperience(recipes, "beginner")[0] ?? null;
}
/** Recipe values, overridden by the user's 沖煮習慣 when given (preference > recipe). */
export function preparationFromRecipe(recipe: Recipe, habits?: BrewingHabits | null): PreparationSeed {
  return applyBrewingHabits({ ...createBrewPlan(recipe, createQuickPrepareDefaults(recipe)), sourceBrewId: null, appliedAdjustment: null }, habits);
}
/**
 * Switching recipe: user lock > preference > recipe. Grinder, setting, bean and goal already carry
 * over from the current seed (the user's on-screen choice); `locks` additionally keeps the pinned
 * dose / water / dripper / hot-iced values.
 */
export function switchPreparationRecipe(seed: PreparationSeed, recipe: Recipe, habits?: BrewingHabits | null, locks: PreparationLocks = {}): PreparationSeed {
  let next = preparationFromRecipe(recipe, habits);
  if (locks.dose || locks.water) {
    const current = seed.snapshot, ratio = amountRatio({ dose: next.snapshot.doseGrams.value, water: next.snapshot.totalWaterGrams.value }) ?? current.ratio;
    const dose = locks.dose ? current.doseGrams.value : locks.water ? Math.round(current.totalWaterGrams.value / ratio * 10) / 10 : next.snapshot.doseGrams.value;
    const water = locks.water ? current.totalWaterGrams.value : Math.round(dose * ratio);
    next = applyPrepareAmounts(next, { dose, water });
  }
  if (locks.dripper) {
    const dripper = seed.snapshot.dripper.value;
    next.snapshot.dripper = { ...next.snapshot.dripper, value: dripper, source: dripper === next.snapshot.dripper.recipeDefault ? "recipe_default" : "user_override" };
  }
  if (locks.temperatureMode) {
    if (seed.snapshot.brewTemperatureMode) next.snapshot.brewTemperatureMode = seed.snapshot.brewTemperatureMode; else delete next.snapshot.brewTemperatureMode;
    if (seed.snapshot.iceGrams !== undefined) next.snapshot.iceGrams = seed.snapshot.iceGrams; else delete next.snapshot.iceGrams;
  }
  if (seed.beanId) next.beanId=seed.beanId;
  if (seed.snapshot.grind) next.snapshot.grind=structuredClone(seed.snapshot.grind);
  if (seed.snapshot.bean) next.snapshot.bean = structuredClone(seed.snapshot.bean);
  if (seed.snapshot.equipment) next.snapshot.equipment = { ...structuredClone(seed.snapshot.equipment), dripper: next.snapshot.dripper.value };
  if (seed.snapshot.equipment?.grinderSetting) next.snapshot.grindDescription = { value:seed.snapshot.equipment.grinderSetting, recipeDefault:next.snapshot.grindDescription?.recipeDefault ?? "", source:"user_override" };
  if (seed.snapshot.userGoal) next.snapshot.userGoal = seed.snapshot.userGoal;
  // Return a fresh seed: sourcePreparationId and old recommendation/lineage cannot cross recipes.
  return synchronizePreparation(next);
}
/** A previous cup is reused as it was; habits only fill a fresh recipe-based start. */
export function resolveQuickPreparation(brews: Brew[], recipes: Recipe[], habits?: BrewingHabits | null): PreparationSeed | null {
  const last = brews.filter(brew => !brew.legacyPreparationId && !isFreeBrew(brew) && ["completed", "abandoned"].includes(brew.executionStatus))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))[0];
  if (last) return { ...(last.beanId && {beanId:last.beanId}), snapshot: structuredClone(last.recipeSnapshot), plan: structuredClone(last.brewPlan), sourceBrewId: last.id, appliedAdjustment: null };
  const recipe = beginnerRecipe(recipes);
  return recipe ? preparationFromRecipe(recipe, habits) : null;
}
export function loadQuickPreparation(repository: BrewRepository, recipes: Recipe[], habits?: BrewingHabits | null) {
  const read = repository.listAll();
  if (!read.ok && read.value.length === 0) return { ok: false as const, message: read.message };
  const seed = resolveQuickPreparation(read.value, recipes, habits);
  return seed ? { ok: true as const, value: seed, notice: read.ok ? read.notice : read.message } : { ok: false as const, message: "目前沒有可用食譜，請返回 Discover。" };
}
