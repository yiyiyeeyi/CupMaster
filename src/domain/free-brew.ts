import type { Brew } from "./types";

/** 「先沖，之後再補」：沒有配方的一杯。快照裡的粉、水、水溫都是 0，意思是「沒有」，任何地方都不能當成數字顯示或拿去算。 */
export const FREE_BREW_RECIPE_ID = "free-brew";
export const FREE_BREW_TITLE = "自己沖";

export function isFreeBrew(brew: Pick<Brew, "sourceRecipeId">): boolean { return brew.sourceRecipeId === FREE_BREW_RECIPE_ID; }

export interface BrewNumbers { dose: number | null; water: number | null; temperature: number | null; }
/** 這杯的粉、水、水溫：有量到的用量到的；照配方沖的用配方；自己沖的沒填就是 null。 */
export function brewNumbers(brew: Pick<Brew, "sourceRecipeId" | "recipeSnapshot" | "recordDetails">): BrewNumbers {
  const d = brew.recordDetails, s = brew.recipeSnapshot, free = isFreeBrew(brew);
  return {
    dose: d?.actualDoseGrams ?? (free ? null : s.doseGrams.value),
    water: d?.actualWaterGrams ?? (free ? null : s.totalWaterGrams.value),
    temperature: d?.actualTemperatureCelsius ?? (free ? null : s.temperatureCelsius.value),
  };
}

/** 再沖一次要去哪：自己沖的沒有配方可以照，就再自己沖一杯。 */
export function brewAgainHref(brew: Pick<Brew, "id" | "sourceRecipeId">): string {
  return isFreeBrew(brew) ? "/brew/free" : `/brew/prepare?sourceBrewId=${encodeURIComponent(brew.id)}`;
}
