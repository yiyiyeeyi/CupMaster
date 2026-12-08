import { synchronizePreparation, type BrewPreparation } from "./brew-preparation";
import { DEFAULT_ICED_ICE_GRAMS, type BrewingHabits } from "./brewing-habits";
import { grindSettingGrinderName } from "./grinders";
import { grinderDefinition } from "./grinders";
import { applyPrepareAmounts } from "./prepare-amount-application";
import { amountRatio } from "./prepare-amounts";

/**
 * Fields the user pinned (勾勾鎖定) on Quick Prepare. A locked field keeps the seed's current value.
 * Precedence for every field: user lock > brewing habit > recipe.
 */
export interface PreparationLocks { dose?: boolean; water?: boolean; grinder?: boolean; setting?: boolean; dripper?: boolean; temperatureMode?: boolean; }

function grinderName(grinderId: string) {
  return grinderId.startsWith("custom:") ? grindSettingGrinderName({ grinderId, format: "number", value: 0 }) : grinderDefinition(grinderId).name;
}

/**
 * Applies 沖煮習慣 as defaults on top of a recipe-derived preparation. Values chosen this way are
 * the user's own choices, so they carry the "user_override" source; nothing is measured or invented.
 * Fields the habits do not set keep the recipe value. Returns a new preparation.
 */
export function applyBrewingHabits<T extends BrewPreparation>(seed: T, habits: BrewingHabits | null | undefined, locks: PreparationLocks = {}): T {
  if (!habits) return seed;
  let result = structuredClone(seed);
  if (habits.doseGrams !== undefined && !locks.dose) {
    const s = result.snapshot, ratio = amountRatio({ dose: s.doseGrams.value, water: s.totalWaterGrams.value });
    if (ratio !== null && habits.doseGrams !== s.doseGrams.value) {
      result = applyPrepareAmounts(result, { dose: habits.doseGrams, water: locks.water ? s.totalWaterGrams.value : Math.round(habits.doseGrams * ratio) });
    }
  }
  const s = result.snapshot;
  if (habits.dripper && !locks.dripper) {
    s.dripper.value = habits.dripper;
    s.dripper.source = habits.dripper === s.dripper.recipeDefault ? "recipe_default" : "user_override";
    s.equipment = { ...s.equipment, dripper: habits.dripper };
  }
  const grinderId = habits.grind?.grinderId ?? habits.grinderId;
  if (grinderId && !locks.grinder) {
    s.equipment = { ...s.equipment, dripper: s.dripper.value, grinderId, grinder: grinderName(grinderId) };
    // A setting that belongs to another grinder cannot survive a grinder change.
    if (s.grind && s.grind.grinderId !== grinderId && !locks.setting) delete s.grind;
  }
  const currentGrinder = s.equipment?.grinderId;
  if (habits.grind && !locks.setting && (!currentGrinder || currentGrinder === habits.grind.grinderId)) {
    s.grind = structuredClone(habits.grind);
    s.equipment = { ...s.equipment, dripper: s.dripper.value, grinderId: habits.grind.grinderId, grinder: grinderName(habits.grind.grinderId) };
  }
  if (habits.brewTemperatureMode && !locks.temperatureMode) {
    s.brewTemperatureMode = habits.brewTemperatureMode;
    if (habits.brewTemperatureMode === "iced") s.iceGrams = habits.iceGrams ?? s.iceGrams ?? DEFAULT_ICED_ICE_GRAMS;
    else delete s.iceGrams;
  }
  return { ...result, ...synchronizePreparation(result) };
}
