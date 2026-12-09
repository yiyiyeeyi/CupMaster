import { describe, expect, it } from "vitest";
import { buildUserRecipe, userRecipeDraft } from "@/domain/user-recipe";
import { LocalUserRecipeRepository } from "./local-user-recipe-repository";

function memory() { const map = new Map<string, string>(); return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } }; }
function recipe(id: string, title: string) { const built = buildUserRecipe({ ...userRecipeDraft(), title }, "2026-12-09T12:00:00.000Z", id); if (!built.ok) throw Error(built.message); return built.value; }

describe("LocalUserRecipeRepository", () => {
  it("saves, lists newest first, replaces by id and removes", () => {
    const repo = new LocalUserRecipeRepository(memory());
    repo.save(recipe("my-a", "A")); repo.save(recipe("my-b", "B")); repo.save(recipe("my-a", "A2"));
    const list = repo.list();
    expect(list.ok && list.value.map(item => item.currentVersion.title)).toEqual(["A2", "B"]);
    repo.remove("my-b");
    expect(repo.get("my-b")).toBeNull();
    expect(repo.get("my-a")?.currentVersion.title).toBe("A2");
  });

  it("reports unreadable storage instead of throwing", () => {
    const port = memory(); port.setItem("cupmaster:user-recipes", "{broken");
    expect(new LocalUserRecipeRepository(port).list().ok).toBe(false);
  });
});
