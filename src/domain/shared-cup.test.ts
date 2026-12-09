import { describe, expect, it } from "vitest";
import { toSharedCup } from "./shared-cup";

const base = { brewId: "b1", nickname: "小米", sharedAt: "2026-12-09T00:00:00.000Z", completedAt: "2026-12-08T00:00:00.000Z" };
describe("shared cup", () => {
  it("keeps only public fields from a saved cup", () => {
    const card = toSharedCup({ ...base,
      recipeSnapshot: { title: "Gentle Start", sourceRecipeId: "gentle-start", ratio: 16, doseGrams: { value: 15, source: "recipe" }, totalWaterGrams: { value: 240 }, temperatureCelsius: { value: 92 }, dripper: { value: "V60 02" }, equipment: { grinder: "secret grinder" } },
      flavorFeedback: { stars: 4, tasteTags: ["sweet", "clean"], freeformNotes: "  像水蜜桃  " },
      recordDetails: { bean: { name: "哥倫比亞 紅蜜" }, notes: "私人筆記" } });
    expect(card).toEqual({ id: "b1", nickname: "小米", recipeTitle: "Gentle Start", sourceRecipeId: "gentle-start", beanName: "哥倫比亞 紅蜜", dripper: "V60 02", doseGrams: 15, waterGrams: 240, temperatureCelsius: 92, ratio: 16, stars: 4, tasteTags: ["sweet", "clean"], words: "像水蜜桃", brewedAt: base.completedAt, sharedAt: base.sharedAt });
    expect(JSON.stringify(card)).not.toContain("私人筆記");
    expect(JSON.stringify(card)).not.toContain("secret grinder");
  });
  it("leaves missing values empty instead of inventing them", () => {
    const card = toSharedCup({ ...base, recipeSnapshot: { title: "Manual" }, flavorFeedback: null, recordDetails: null });
    expect(card).toMatchObject({ beanName: null, doseGrams: null, stars: null, tasteTags: [], words: null });
  });
  it("drops a cup without a recipe title", () => {
    expect(toSharedCup({ ...base, recipeSnapshot: "broken", flavorFeedback: null, recordDetails: null })).toBeNull();
  });
});
