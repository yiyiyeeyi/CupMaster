import { describe, expect, it } from "vitest";
import type { SharedCupDetail } from "@/domain/shared-cup";
import { recipeFromSharedCup } from "@/domain/shared-cup";
import { LocalSavedCupRepository } from "./local-saved-cup-repository";

const memory = () => { const map = new Map<string, string>(); return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } }; };
const detail: SharedCupDetail = {
  cup: { id: "0b5c2a8e-5f1e-4c55-9a43-6c1d1f4a2b11", nickname: "小米", recipeTitle: "Gentle Start", sourceRecipeId: "gentle-start", beanName: "耶加", dripper: "V60 02", doseGrams: 15, waterGrams: 240, temperatureCelsius: 92, ratio: 16, grinder: "C40", grinderSetting: "24", tasteWords: ["甜"], words: "很甜", brewedAt: null, sharedAt: "2026-12-09T00:00:00.000Z" },
  recipe: { title: "Gentle Start", method: "pour_over", doseGrams: 15, totalWaterGrams: 240, temperatureCelsius: 92, grindDescription: "", dripper: "V60 02", expectedTimeSeconds: 165, steps: [{ id: "s1", order: 1, title: "Bloom", targetWaterGrams: 45, durationSeconds: 40, instruction: "" }, { id: "s2", order: 2, title: "Main", targetWaterGrams: 240, instruction: "" }] },
};
describe("saved cups", () => {
  it("keeps a copy that survives later changes and can be removed", () => {
    const repo = new LocalSavedCupRepository(memory(), () => "2026-12-09T01:00:00.000Z");
    expect(repo.save(detail).ok).toBe(true);
    expect(repo.save(detail).ok).toBe(true);
    const list = repo.list();
    expect(list.ok && list.value).toHaveLength(1);
    expect(repo.get(detail.cup.id)?.detail.recipe.title).toBe("Gentle Start");
    expect(repo.remove(detail.cup.id).ok).toBe(true);
    expect(repo.get(detail.cup.id)).toBeNull();
  });
  it("turns a shared cup into a recipe of your own without touching the original", () => {
    const recipe = recipeFromSharedCup(detail, "2026-12-09T00:00:00.000Z");
    recipe.currentVersion.steps[0].targetWaterGrams = 60;
    expect(detail.recipe.steps[0].targetWaterGrams).toBe(45);
    expect(recipe).toMatchObject({ id: `shared-${detail.cup.id}`, type: "forked", currentVersion: { author: "小米", grindDescription: "C40 24", doseGrams: 15 } });
  });
});
