import { describe, expect, it } from "vitest";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { buildUserRecipe, isUserRecipeId, scalePours, userRecipeDraft } from "./user-recipe";

const now = "2026-12-09T12:00:00.000Z";

describe("user recipes", () => {
  it("starts a new recipe from an official one without its name", () => {
    const draft = userRecipeDraft(recipeFixtures[0]);
    expect(draft.title).toBe("");
    expect(draft.pours.at(-1)?.targetWaterGrams).toBe(recipeFixtures[0].currentVersion.totalWaterGrams);
  });

  it("builds a personal recipe that the prepare page can use", () => {
    const result = buildUserRecipe({ ...userRecipeDraft(), title: "週末的 V60" }, now, "my-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ id: "my-1", type: "personal", currentVersion: { title: "週末的 V60", author: "我", version: 1, expectedTimeSeconds: 160 } });
    expect(isUserRecipeId(result.value.id)).toBe(true);
  });

  it("bumps the version when editing and keeps the id", () => {
    const first = buildUserRecipe({ ...userRecipeDraft(), title: "A" }, now, "my-1");
    if (!first.ok) throw Error("first");
    const second = buildUserRecipe({ ...userRecipeDraft(first.value), totalWaterGrams: 300 }, now, "my-other", first.value);
    if (!second.ok) throw Error(second.message);
    expect(second.value.id).toBe("my-1");
    expect(second.value.currentVersion.version).toBe(2);
    expect(second.value.currentVersion.steps.at(-1)?.targetWaterGrams).toBe(300);
  });

  it("asks for a name, more water than coffee, and growing pours", () => {
    expect(buildUserRecipe(userRecipeDraft(), now, "my-1")).toEqual({ ok: false, message: "幫這個配方取個名字。" });
    expect(buildUserRecipe({ ...userRecipeDraft(), title: "A", totalWaterGrams: 10 }, now, "my-1").ok).toBe(false);
    const draft = { ...userRecipeDraft(), title: "A", pours: [{ id: "a", title: "x", targetWaterGrams: 200, durationSeconds: 30 }, { id: "b", title: "y", targetWaterGrams: 100, durationSeconds: 30 }] };
    expect(buildUserRecipe({ ...draft, totalWaterGrams: 100 }, now, "my-1").ok).toBe(false);
  });

  it("scales pours to the new total", () => {
    expect(scalePours([{ id: "a", title: "a", targetWaterGrams: 50, durationSeconds: 30 }, { id: "b", title: "b", targetWaterGrams: 250, durationSeconds: 90 }], 300).map(p => p.targetWaterGrams)).toEqual([60, 300]);
  });
});
