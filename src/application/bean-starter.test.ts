import { describe, expect, it } from "vitest";
import { applyBeanStarter } from "./bean-starter";
import { preparationFromRecipe } from "./quick-preparation";
import { recipeFixtures } from "@/data/fixtures/recipes";

describe("apply bean starter", () => {
  it("sets temperature and ratio on the preparation without touching the dose", () => {
    const seed = preparationFromRecipe(recipeFixtures[0], null), dose = seed.snapshot.doseGrams.value;
    const next = applyBeanStarter(seed, { kind: "bean", temperature: 87, ratio: 17, message: "", reason: "" });
    expect(next.snapshot.temperatureCelsius).toMatchObject({ value: 87, source: "user_override" });
    expect(next.snapshot.doseGrams.value).toBe(dose);
    expect(next.snapshot.totalWaterGrams.value).toBe(Math.round(dose * 17));
    expect(next.plan.waterTemperature.value).toBe(87);
    expect(seed.snapshot.temperatureCelsius.value).not.toBe(87);
  });
});
