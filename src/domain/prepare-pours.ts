import type { RecipeStep } from "./types";

/** 準備頁「每段注水」：加一段／少一段／照沖法還原（原型 v46 index.html pAdd / pDel / pRst）。
 *  targetWaterGrams 是累計到這一段的水量；durationSeconds 是這一段自己的時間。 */
const round5 = (value: number) => Math.round(value / 5) * 5;
const renumber = (steps: RecipeStep[]) => steps.map((step, order) => ({ ...step, order }));

/** 在最後一段前面插一段：水量取前後兩段中間，最後一段的時間對半分。 */
export function addPour(steps: RecipeStep[], id: string): RecipeStep[] {
  if (steps.length < 2) return steps;
  const n = steps.length, a = steps[n - 2], b = steps[n - 1];
  const water = round5((a.targetWaterGrams + b.targetWaterGrams) / 2);
  if (water <= a.targetWaterGrams || water >= b.targetWaterGrams) return steps;
  const half = b.durationSeconds === undefined ? undefined : Math.max(5, round5(b.durationSeconds / 2));
  const added: RecipeStep = { id, order: n - 1, title: `Pour ${n}`, targetWaterGrams: water, instruction: "", ...(b.pourMethod && { pourMethod: b.pourMethod }), ...(half !== undefined && { durationSeconds: half }) };
  const last: RecipeStep = { ...b, ...(b.durationSeconds !== undefined && half !== undefined && { durationSeconds: Math.max(5, b.durationSeconds - half) }) };
  return renumber([...steps.slice(0, n - 1), added, last]);
}

/** 拿掉倒數第二段（至少留兩段），它的時間併進最後一段。 */
export function removePour(steps: RecipeStep[]): RecipeStep[] {
  if (steps.length <= 2) return steps;
  const n = steps.length, removed = steps[n - 2], last = steps[n - 1];
  const merged: RecipeStep = { ...last, ...(last.durationSeconds !== undefined && { durationSeconds: last.durationSeconds + (removed.durationSeconds ?? 0) }) };
  return renumber([...steps.slice(0, n - 2), merged]);
}

/** 照沖法還原：拿配方原本的段落，依現在的總水量等比例換算。 */
export function restorePours(recipeSteps: RecipeStep[], recipeWater: number, water: number): RecipeStep[] {
  const scale = recipeWater > 0 ? water / recipeWater : 1;
  return renumber(recipeSteps.map(step => ({ ...structuredClone(step), targetWaterGrams: Math.round(step.targetWaterGrams * scale * 100) / 100 })));
}

/** 段落跟配方換算後是否一樣（用來決定要不要顯示「照沖法還原」）。 */
export function poursMatch(steps: RecipeStep[], restored: RecipeStep[]): boolean {
  return steps.length === restored.length && steps.every((step, index) => Math.abs(step.targetWaterGrams - restored[index].targetWaterGrams) < 0.5 && step.durationSeconds === restored[index].durationSeconds);
}
