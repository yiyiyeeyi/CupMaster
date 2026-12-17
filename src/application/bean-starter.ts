import type { BrewPreparation } from "@/domain/brew-preparation";
import { synchronizePreparation } from "@/domain/brew-preparation";
import { applyPrepareAmounts } from "@/domain/prepare-amount-application";
import { deriveGrind } from "@/domain/grinders";
import { beanBrews, roastAgeDays, type BeanRecord } from "@/domain/beans";
import { beanStarter, type BeanStarter } from "@/domain/bean-starter";
import type { Brew } from "@/domain/types";

/** 把起手配方套進準備：水溫、粉水比（粉不動，水跟著算）、同一台磨豆機時的刻度。 */
export function applyBeanStarter<T extends BrewPreparation>(seed: T, starter: BeanStarter): T {
  let next = structuredClone(seed);
  const t = next.snapshot.temperatureCelsius;
  if (t.value !== starter.temperature) { t.value = starter.temperature; t.source = starter.temperature === t.recipeDefault ? "recipe_default" : "user_override"; }
  if (starter.grind) next.snapshot = deriveGrind({ ...next.snapshot, grind: starter.grind });
  next = { ...next, ...synchronizePreparation(next) };
  const dose = next.snapshot.doseGrams.value;
  if (starter.ratio !== null && dose > 0) {
    const water = Math.round(dose * starter.ratio);
    if (water !== next.snapshot.totalWaterGrams.value) next = applyPrepareAmounts(next, { dose, water });
  }
  return next;
}

/** 選了這包豆子：算出起手配方並套上；看不出來就原樣不動。 */
export function startWithBean<T extends BrewPreparation>(seed: T, bean: BeanRecord, allBeans: readonly BeanRecord[], brews: readonly Brew[], today = new Date()): { seed: T; starter: BeanStarter | null } {
  const starter = beanStarter(bean, beanBrews(bean, allBeans, brews), seed.snapshot, roastAgeDays(bean.roastDate, today));
  return starter ? { seed: applyBeanStarter(seed, starter), starter } : { seed, starter: null };
}
