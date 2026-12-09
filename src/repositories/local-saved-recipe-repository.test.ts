import { describe, expect, it } from "vitest";
import { LocalSavedRecipeRepository, SAVED_RECIPES_KEY } from "./local-saved-recipe-repository";

function memory() { const data = new Map<string, string>(); return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, data }; }

describe("saved recipes", () => {
  it("saves, keeps one per recipe newest first, and removes", () => {
    const port = memory(), repo = new LocalSavedRecipeRepository(port, () => "2026-12-09T00:00:00.000Z");
    expect(repo.has("a")).toBe(false);
    repo.save({ recipeId: "a", title: "A", byline: "x" });
    repo.save({ recipeId: "b", title: "B", byline: "y" });
    repo.save({ recipeId: "a", title: "A", byline: "x" });
    const read = repo.list();
    expect(read.ok && read.value.map(item => item.recipeId)).toEqual(["a", "b"]);
    repo.remove("a");
    expect(repo.has("a")).toBe(false);
    expect(repo.has("b")).toBe(true);
  });
  it("reports broken storage instead of throwing", () => {
    const port = memory(); port.data.set(SAVED_RECIPES_KEY, "{bad");
    expect(new LocalSavedRecipeRepository(port).list().ok).toBe(false);
  });
});
